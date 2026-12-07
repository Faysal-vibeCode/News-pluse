import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = 'An unexpected workspace error occurred. Please reload to continue.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        displayMessage = parsed.error.includes('permission')
          ? 'You do not have permission for this database action. Sign in with an authorized Google SSO account.'
          : parsed.error;
      }
    } catch {
      if (error.message && error.message.length < 180) {
        displayMessage = error.message;
      }
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Workspace ErrorBoundary caught an error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-light-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant shadow-lg p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-light-error-container text-light-on-error-container inline-flex items-center justify-center shrink-0">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  Workspace Recovery
                </h1>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  NewsPulse AI caught an error before it affected your session.
                </p>
              </div>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant bg-light-surface-container-low p-3 rounded-lg border border-light-outline-variant/60">
              {this.state.message}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
