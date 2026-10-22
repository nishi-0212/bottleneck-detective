import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { err: null };
  static getDerivedStateFromError(err) {
    return { err };
  }
  componentDidCatch(err) {
    console.error(err);
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="center-screen">
        <div className="fail">
          <h2>Something broke on our side</h2>
          <p>The page hit an unexpected error. Reloading usually fixes it.</p>
          <div className="cta">
            <button className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
            <button className="btn" onClick={this.props.onReset}>Back to start</button>
          </div>
        </div>
      </div>
    );
  }
}
