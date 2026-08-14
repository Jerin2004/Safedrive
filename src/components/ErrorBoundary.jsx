import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("SafeDrive crashed:", error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="app-crash" role="alert">
          <h2>⚠ SafeDrive hit an unexpected error</h2>
          <div>Reload the page to restart the demo.</div>
          <pre>{String(this.state.error?.message || this.state.error)}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}
