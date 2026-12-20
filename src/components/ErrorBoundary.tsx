import React from 'react';
import { BottomGoldWave } from './BrandMark';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMsg = 'Something went wrong while syncing with the farm.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error && parsed.error.toLowerCase().includes('quota')) {
        displayMsg = 'Daily database limit reached. Please try again tomorrow after reset.';
      } else if (parsed.error && parsed.error.toLowerCase().includes('permission')) {
        displayMsg = 'Permission check blocked this request. Please sign in again.';
      }
    } catch {
      if (error.message) {
        displayMsg = error.message;
      }
    }
    return { hasError: true, message: displayMsg };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="farm-page-bg min-h-screen flex flex-col justify-between">
          <main className="w-full max-w-[460px] md:max-w-[560px] mx-auto px-4 py-12">
            <section className="gold-frame-soft rounded-[28px] p-6 text-center space-y-4">
              <h1 className="font-display font-extrabold text-2xl text-[#005953]">
                Connection Interrupted
              </h1>
              <p className="text-sm text-[#5c3d1e] leading-relaxed">{this.state.message}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="pill-btn-gold w-full cursor-pointer"
              >
                <span className="w-full rounded-full surface-green flex items-center justify-center py-3 text-white font-display font-extrabold text-base min-h-[48px]">
                  Reload Rich Poultry Farm
                </span>
              </button>
            </section>
          </main>
          <footer className="w-full">
            <BottomGoldWave />
          </footer>
        </div>
      );
    }
    return this.props.children;
  }
}
