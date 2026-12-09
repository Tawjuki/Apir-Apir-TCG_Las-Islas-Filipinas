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
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen w-full bg-[#0B0E13] text-[#F5EFE6] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-[#C94A4A]/50 bg-[#131820] p-6 space-y-4">
            <h1 className="font-display text-xl font-bold text-[#F5EFE6]">
              Session Recovery Required
            </h1>
            <p className="text-sm text-[#A9B3C1] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-lg bg-[#D4A853] text-[#0B0E13] text-sm font-semibold hover:bg-[#E7BD67] transition-colors cursor-pointer"
            >
              Continue
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
