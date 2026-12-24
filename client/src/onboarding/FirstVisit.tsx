import { Component, lazy, Suspense, useState, type ReactNode } from 'react';

const Onboarding = lazy(() => import('./Onboarding'));

const SEEN_KEY = 'lockedin-onboarding-seen';

const hasSeen = () => {
  // Any address ending in ?onboarding shows it again.
  if (new URLSearchParams(window.location.search).has('onboarding')) return false;
  try {
    return localStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return false;
  }
};

/** If the onboarding fails to load, the visitor still gets the page. */
class Fallback extends Component<{ page: ReactNode; children: ReactNode }, { hasFailed: boolean }> {
  state = { hasFailed: false };
  static getDerivedStateFromError = () => ({ hasFailed: true });
  render() {
    return this.state.hasFailed ? this.props.page : this.props.children;
  }
}

/** Shows the onboarding once on this browser, then the page inside it. */
export default function FirstVisit({ children }: { children: ReactNode }) {
  const [isDone, setIsDone] = useState(hasSeen);
  if (isDone) return children;

  const finish = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // Without storage the onboarding shows again next time.
    }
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
