import { Component } from 'react';

/**
 * Global Error Boundary — catches unhandled React errors
 * and shows a recovery UI instead of crashing.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error('🔥 React Error Boundary caught:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  handleReload = () => {
    window.location.href = '/dashboard';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: 'rgb(var(--bg-primary, 248 250 252))' }}>
          <div className="max-w-md w-full text-center">
            <div className="text-6xl mb-4">💥</div>
            <h1 className="text-2xl font-bold mb-2" style={{ color: 'rgb(var(--text-primary, 15 23 42))' }}>
              Something went wrong
            </h1>
            <p className="text-sm mb-6" style={{ color: 'rgb(var(--text-secondary, 100 116 139))' }}>
              An unexpected error occurred. Don't worry — your data is safe.
            </p>

            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details className="text-left mb-6 p-3 rounded-lg bg-red-50 dark:bg-red-500/10 text-sm overflow-auto max-h-48">
                <summary className="text-red-600 font-medium cursor-pointer">Error Details</summary>
                <pre className="mt-2 text-xs text-red-500 whitespace-pre-wrap">
                  {this.state.error.toString()}
                  {this.state.errorInfo?.componentStack}
                </pre>
              </details>
            )}

            <div className="flex items-center gap-3 justify-center">
              <button
                onClick={this.handleReset}
                className="px-5 py-2.5 rounded-xl text-sm font-medium text-white transition-colors"
                style={{ backgroundColor: '#7c3aed' }}
              >
                Try Again
              </button>
              <button
                onClick={this.handleReload}
                className="px-5 py-2.5 rounded-xl text-sm font-medium transition-colors"
                style={{
                  backgroundColor: 'rgb(var(--bg-secondary, 241 245 249))',
                  color: 'rgb(var(--text-primary, 15 23 42))',
                }}
              >
                Go to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
