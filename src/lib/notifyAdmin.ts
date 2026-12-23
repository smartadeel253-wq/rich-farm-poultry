import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export interface AdminActivityNotificationPayload {
  activityType: string;
  actor?: 'user' | 'admin' | 'system';
  username: string;
  userContact?: string;
  amountOrQty?: string;
  reference?: string;
  summary: string;
  targetDb?: typeof db;
}

/**
 * Non-blocking helper that sends activity notifications to the owner Gmail via
 * POST /api/notify-admin AND logs them to Firestore /adminActivityLogs so every
 * event is retained even before SMTP/Resend secrets are configured.
 */
export async function notifyAdminActivity(payload: AdminActivityNotificationPayload): Promise<void> {
  const occurredAt = new Date().toISOString();
  const targetDb = payload.targetDb || db;
  let emailStatus: 'sent' | 'unconfigured' | 'failed' = 'unconfigured';

  try {
    const res = await fetch('/api/notify-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activityType: payload.activityType,
        actor: payload.actor || 'user',
        username: payload.username,
        userContact: payload.userContact || '',
        amountOrQty: payload.amountOrQty || '',
        reference: payload.reference || '',
        summary: payload.summary,
        occurredAt,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { delivered?: boolean; channel?: string };
      if (json.delivered) {
        emailStatus = 'sent';
      } else if (json.channel === 'error') {
        emailStatus = 'failed';
      } else {
        emailStatus = 'unconfigured';
      }
    } else {
      emailStatus = 'failed';
    }
  } catch {
    emailStatus = 'failed';
  }

  try {
    await addDoc(collection(targetDb, 'adminActivityLogs'), {
      activityType: payload.activityType.slice(0, 60),
      actor: payload.actor || 'user',
      username: (payload.username || 'Member').slice(0, 60),
      userContact: (payload.userContact || '').slice(0, 120),
      amountOrQty: (payload.amountOrQty || '').slice(0, 80),
      reference: (payload.reference || '').slice(0, 80),
      summary: payload.summary.slice(0, 360),
      emailStatus,
      timestampMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log write failure never disrupts user actions.
  }
}
