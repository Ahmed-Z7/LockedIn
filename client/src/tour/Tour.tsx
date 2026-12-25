import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useAuth } from '@/_core/hooks/useAuth';
import ErrorShield from './ErrorShield';

const TourOverlay = lazy(() => import('./TourOverlay'));

const HOME = '/dashboard';
const REPLAY = 'lockedin:tour';

/** Opens the tour again, whether or not it was seen before. */
export const replayTour = () => window.dispatchEvent(new Event(REPLAY));

const keyOf = (userId: number) => `lockedin-tour-seen:${userId}`;
const wasSeen = (userId: number) => {
  try {
    return localStorage.getItem(keyOf(userId)) !== null;
  } catch {
    // Without storage the tour would come back on every visit, so it stays closed.
    return true;
  }
};
const markSeen = (userId: number) => {
  try {
    localStorage.setItem(keyOf(userId), new Date().toISOString());
  } catch {
    // Nothing to remember it with.
  }
};

/** Shows a signed-in user around the site the first time they reach their dashboard. Guests are signed-in users too. */
export default function Tour() {
  const { user } = useAuth();
  const [location] = useLocation();
  const [openFor, setOpenFor] = useState<number | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (userId !== undefined && location === HOME && !wasSeen(userId)) setOpenFor(userId);
  }, [userId, location]);

  useEffect(() => {
    if (userId === undefined) return;
    const open = () => setOpenFor(userId);
    window.addEventListener(REPLAY, open);
    return () => window.removeEventListener(REPLAY, open);
  }, [userId]);

  const close = useCallback(() => {
    if (openFor !== null) markSeen(openFor);
    setOpenFor(null);
  }, [openFor]);

  if (openFor === null || openFor !== userId) return null;
  return (
    <ErrorShield onError={close}>
      <Suspense fallback={null}>
        <TourOverlay onClose={close} />
      </Suspense>
    </ErrorShield>
  );
}
