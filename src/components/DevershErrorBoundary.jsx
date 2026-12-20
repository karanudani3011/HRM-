import React from 'react';

export default class DevershErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('DevershPortal render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mat-page">
          <main className="mat-shell">
            <div className="mat-empty" role="alert">
              <h2>Something went wrong</h2>
              <p>{this.state.error?.message || 'An unexpected error occurred.'}</p>
              <p>
                <button
                  type="button"
                  className="mat-button mat-button-primary"
                  onClick={() => this.setState({ hasError: false, error: null })}
                >
                  Try again
                </button>
              </p>
            </div>
          </main>
        </div>
      );
    }
    return this.props.children;
  }
}
