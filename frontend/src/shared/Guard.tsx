import { Component, type ReactNode } from "react";
import { errorText } from "../api";

/** Keeps an error in one page from taking the others with it, least of all a game in progress. */
export class Guard extends Component<{ children: ReactNode }, { problem: string | null }> {
  state = { problem: null };
  static getDerivedStateFromError = (e: unknown) => ({ problem: errorText(e) });
  render() {
    if (this.state.problem === null) return this.props.children;
    return (
      <div className="panel guard" role="alert">
        <h2>This page stopped working</h2>
        <p className="muted">{this.state.problem}</p>
        <button className="primary" onClick={() => this.setState({ problem: null })}>Start the page again</button>
      </div>
    );
  }
}
