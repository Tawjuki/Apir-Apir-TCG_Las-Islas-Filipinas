import React from 'react';
import { IconBackdropButton } from './IconBackdropButton';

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
        <main className="min-h-screen w-full crayon-backdrop text-[#382115] flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-md w-full overflow-hidden storybook-overlay-panel">
            <header className="storybook-overlay-header px-5 py-3">
              <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-[#382115]">
                Session Recovery Required
              </h1>
            </header>
            <div className="storybook-lined-paper p-5 sm:p-6 space-y-4">
              <p className="text-sm text-[#5C3A28] break-words leading-relaxed">
                {this.state.message}
              </p>
              <IconBackdropButton
                tone="gold"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-6 py-2.5 min-h-[40px]"
                contentClassName="text-sm font-bold"
              >
                Continue
              </IconBackdropButton>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
