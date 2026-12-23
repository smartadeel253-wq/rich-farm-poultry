import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const ADMIN_EMAIL = process.env.ADMIN_NOTIFY_EMAIL || 'richpoultryfarm33@gmail.com';
const APK_PATH = path.resolve(__dirname, 'public', 'rich-poultry-farm.apk');

// Simple in-memory rate limiter for /api/notify-admin (per IP, sliding 1-minute window).
const notifyWindowMs = 60_000;
const notifyMaxPerWindow = 40;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < notifyWindowMs);
  if (hits.length >= notifyMaxPerWindow) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  if (ipHits.size > 500) {
    for (const [key, list] of ipHits.entries()) {
      const fresh = list.filter((t) => now - t < notifyWindowMs);
      if (fresh.length === 0) ipHits.delete(key);
      else ipHits.set(key, fresh);
    }
  }
  return false;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

async function sendViaSmtp(subject: string, text: string, html: string): Promise<boolean> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) return false;

  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;
  const from = process.env.SMTP_FROM?.trim() || `Rich Poultry Farm <${user}>`;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: ADMIN_EMAIL,
    subject,
    text,
    html,
  });
  return true;
}

async function sendViaResend(subject: string, text: string, html: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;

  const from = process.env.SMTP_FROM?.trim() || 'Rich Poultry Farm <onboarding@resend.dev>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [ADMIN_EMAIL],
      subject,
      text,
      html,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => 'unknown');
    throw new Error(`Resend HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  return true;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, emailConfigured: Boolean((process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY) });
  });

  app.get('/api/apk-status', (_req: Request, res: Response) => {
    const available = fs.existsSync(APK_PATH);
    let sizeBytes = 0;
    if (available) {
      try {
        sizeBytes = fs.statSync(APK_PATH).size;
      } catch {
        sizeBytes = 0;
      }
    }
    res.json({ available, filename: 'rich-poultry-farm.apk', sizeBytes });
  });

  app.get('/api/download-apk', (_req: Request, res: Response) => {
    if (!fs.existsSync(APK_PATH)) {
      res.status(404).json({
        available: false,
        message: 'APK file is not uploaded yet. Place your signed rich-poultry-farm.apk in public/ or use Install App (Add to Home Screen).',
      });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="rich-poultry-farm.apk"');
    res.sendFile(APK_PATH);
  });

  app.post('/api/notify-admin', async (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({ ok: false, error: 'Too many notifications sent recently.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const activityType = cleanText(body.activityType, 60);
    const username = cleanText(body.username, 60) || 'Member';
    const userContact = cleanText(body.userContact, 120);
    const amountOrQty = cleanText(body.amountOrQty, 80);
    const reference = cleanText(body.reference, 80);
    const summary = cleanText(body.summary, 400);
    const actor = cleanText(body.actor, 40) || 'user';
    const occurredAt = cleanText(body.occurredAt, 40) || new Date().toISOString();

    if (!activityType || !summary) {
      res.status(400).json({ ok: false, error: 'Missing required activityType or summary.' });
      return;
    }

    const subject = `[Rich Poultry Farm] ${activityType} — ${username}`;
    const textLines = [
      `Rich Poultry Farm — Activity Notification`,
      `-----------------------------------------`,
      `Activity: ${activityType}`,
      `Actor: ${actor}`,
      `User: ${username}${userContact ? ` (${userContact})` : ''}`,
      amountOrQty ? `Amount / Qty: ${amountOrQty}` : null,
      reference ? `Reference: ${reference}` : null,
      `Details: ${summary}`,
      `Time: ${occurredAt}`,
    ].filter(Boolean) as string[];
    const text = textLines.join('\n');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:2px solid #005953;border-radius:12px;overflow:hidden;background:#fffaf0;">
        <div style="background:#005953;color:#fff5db;padding:16px 20px;">
          <h2 style="margin:0;font-size:18px;">Rich Poultry Farm — Admin Alert</h2>
          <p style="margin:4px 0 0;font-size:12px;color:#ffe69b;">${escapeHtml(activityType)}</p>
        </div>
        <div style="padding:18px 20px;color:#1f2937;font-size:14px;line-height:1.5;">
          <table style="width:100%;border-collapse:collapse;">
            <tr><td style="padding:6px 0;font-weight:bold;width:130px;color:#005953;">User:</td><td style="padding:6px 0;">${escapeHtml(username)}${userContact ? ` (${escapeHtml(userContact)})` : ''}</td></tr>
            <tr><td style="padding:6px 0;font-weight:bold;color:#005953;">Actor:</td><td style="padding:6px 0;">${escapeHtml(actor)}</td></tr>
            ${amountOrQty ? `<tr><td style="padding:6px 0;font-weight:bold;color:#005953;">Amount / Qty:</td><td style="padding:6px 0;">${escapeHtml(amountOrQty)}</td></tr>` : ''}
            ${reference ? `<tr><td style="padding:6px 0;font-weight:bold;color:#005953;">Reference:</td><td style="padding:6px 0;font-family:monospace;">${escapeHtml(reference)}</td></tr>` : ''}
            <tr><td style="padding:6px 0;font-weight:bold;color:#005953;">Time:</td><td style="padding:6px 0;">${escapeHtml(occurredAt)}</td></tr>
          </table>
          <div style="margin-top:12px;padding:12px;background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;">
            <strong style="color:#78350f;">Details:</strong><br/>
            ${escapeHtml(summary)}
          </div>
        </div>
      </div>
    `;

    try {
      let delivered = await sendViaSmtp(subject, text, html);
      let channel = delivered ? 'smtp' : 'none';
      if (!delivered) {
        delivered = await sendViaResend(subject, text, html);
        channel = delivered ? 'resend' : 'none';
      }
      if (!delivered) {
        res.status(200).json({ ok: true, delivered: false, channel: 'unconfigured' });
        return;
      }
      res.status(200).json({ ok: true, delivered: true, channel });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Email delivery failed';
      console.error('[notify-admin] failed:', msg);
      res.status(200).json({ ok: true, delivered: false, channel: 'error', error: 'delivery_failed' });
    }
  });

  // Canonical 301 alias redirects (preserving query parameters like ?ref=...)
  const aliasRedirects: Record<string, string> = {
    '/home': '/',
    '/index.html': '/',
    '/login': '/user/login',
    '/signin': '/user/login',
    '/user': '/user/login',
    '/register': '/user/register',
    '/signup': '/user/register',
    '/dashboard': '/user/dashboard',
  };
  app.use((req: Request, res: Response, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      const normalizedPath = req.path.length > 1 ? req.path.replace(/\/+$/, '').toLowerCase() : req.path;
      const target = aliasRedirects[normalizedPath];
      if (target) {
        const qIdx = req.originalUrl.indexOf('?');
        const query = qIdx >= 0 ? req.originalUrl.slice(qIdx) : '';
        res.redirect(301, `${target}${query}`);
        return;
      }
    }
    next();
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rich Poultry Farm server running on http://localhost:${PORT}`);
  });
}

void startServer();
