import { Component, type ReactNode } from 'react';

/** The tour is an extra, so if it fails it disappears and the page stays usable. */
export default class ErrorShield extends Component<{ onError: () => void; children: ReactNode }, { hasFailed: boolean }> {
  state = { hasFailed: false };
  static getDerivedStateFromError = () => ({ hasFailed: true });
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.hasFailed ? null : this.props.children;
  }
}
