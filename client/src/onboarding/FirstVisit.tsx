import { Component, lazy, Suspense, useState, type ReactNode } from 'react';

const Onboarding = lazy(() => import('./Onboarding'));

/** Whether the site was opened on another page, such as /auth on the way back from Google, or reached with the back button. */
const startedInside = () => {
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return window.location.pathname !== '/' || visit?.type === 'back_forward';
};

/** Lasts until the page is loaded again, so moving around the site never brings the onboarding back. */
let isOver = startedInside();

/** If the onboarding fails to load, the visitor still gets the page. */
class Fallback extends Component<{ page: ReactNode; children: ReactNode }, { hasFailed: boolean }> {
  state = { hasFailed: false };
  static getDerivedStateFromError = () => ({ hasFailed: true });
  render() {
    return this.state.hasFailed ? this.props.page : this.props.children;
  }
}

/** Shows the onboarding every time the site is opened, then the page inside it. */
export default function FirstVisit({ children }: { children: ReactNode }) {
  const [isDone, setIsDone] = useState(isOver);
  if (isDone) return children;

  const finish = () => {
    isOver = true;
    window.history.replaceState(null, '', window.location.pathname);
    window.scrollTo(0, 0);
    setIsDone(true);
  };

  return (
    <Fallback page={children}>
      <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#0a0b22' }} />}>
        <Onboarding onDone={finish} />
      </Suspense>
    </Fallback>
  );
}
