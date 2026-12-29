import { Component, ErrorInfo, ReactNode } from 'react';
import { AiMascot } from './AiMascots';
import { BubblyButton } from './BubblyButton';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Something paused for a moment. Please try again.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error) {
        message = parsed.error;
      }
    } catch {
      message = error.message || message;
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bubbly-bg text-slate-900 flex items-center justify-center p-6">
          <div className="glass-bubble max-w-md w-full rounded-[38px] p-8 sm:p-10 text-center">
            <div className="flex justify-center mb-3">
              <AiMascot pose="watching" className="w-28 h-28" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">
              DeepGenaAi Helper
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
              Oops, a Tiny Hiccup
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {this.state.message}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <BubblyButton
                variant="primary"
                size="md"
                onClick={() => this.setState({ hasError: false, message: '' })}
              >
                <span>Try Again</span>
              </BubblyButton>
              <BubblyButton
                variant="white"
                size="md"
                onClick={() => {
                  window.location.href = '/';
                }}
              >
                <span>Return Home</span>
              </BubblyButton>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
