import { Component, type ReactNode } from 'react';
import { site } from '../site.ts';

/** Last resort: if rendering fails, the visitor still gets one working link. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="message" role="alert">
        <h1>This page stopped working</h1>
        <p>
          Reload it, or go straight to <a href={site.home}>{new URL(site.home).hostname}</a>.
        </p>
        <button type="button" className="button" onClick={() => location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}
