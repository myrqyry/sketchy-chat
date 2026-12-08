import React, { Component, ErrorInfo, ReactNode } from 'react';
import { OverlaySurface, OverlayText } from './OverlayPrimitives';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    // @ts-ignore - React 19 class component typing issue
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('SketchyChat Error:', error, errorInfo);
  }

  handleReset = () => {
    // @ts-ignore - React 19 class component typing issue
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    // @ts-ignore - React 19 class component typing issue
    if (this.state.hasError) {
      // @ts-ignore - React 19 class component typing issue
      return this.props.fallback || (
        <div className="flex min-h-dvh items-center justify-center p-8 text-center text-white">
          <OverlaySurface className="max-w-md p-8">
            <div className="mb-4 text-5xl">⚠️</div>
            <h2 className="mb-2 text-2xl font-bold text-red-300">Overlay Error</h2>
            <OverlayText className="mx-auto mb-6 max-w-sm text-white/60">
            {/* @ts-ignore - React 19 class component typing issue */}
            {this.state.error?.message || 'Something went wrong with the chat overlay.'}
            </OverlayText>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 rounded-lg bg-red-400 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-red-300"
            >
              🔄 Reset Overlay
            </button>
          </OverlaySurface>
        </div>
      );
    }

    // @ts-ignore - React 19 class component typing issue
    return this.props.children;
  }
}
