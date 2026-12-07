import React from 'react';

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
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `${parsed.operationType ? `[${parsed.operationType}] ` : ''}${parsed.error}`;
        }
      } catch {
        // Plain error message
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] p-6 text-[#241E1A]">
          <div className="w-full max-w-lg rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9] p-8">
            <p className="text-xs uppercase tracking-widest text-[#6B6259]">
              Recovery Notice
            </p>
            <h1 className="mt-2 font-editorial text-3xl font-semibold">
              Something interrupted this view
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#6B6259]">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-lg bg-[#4A5D46] px-4 py-2 text-sm font-medium text-[#FAF8F4] hover:bg-[#3c4d39]"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
