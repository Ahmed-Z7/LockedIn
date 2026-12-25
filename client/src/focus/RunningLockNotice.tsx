import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { LockHoldScreen, EmergencyExit } from "./LockScreens";
import { clearLock, readLock, type SavedLock } from "./savedLock";

/** Sends a student who closed the session tab back to the session they locked. */
export function RunningLockNotice() {
  const { user } = useAuth();
  const [path, setLocation] = useLocation();
  const [lock, setLock] = useState<SavedLock | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // The front page always opens with the onboarding, so it stays clear.
    const skip = path === "/" || path === "/auth" || path.startsWith("/study-session/");
    setLock(skip ? null : readLock(user?.id));
  }, [path, user?.id]);

  if (!lock || lock.onBreak || lock.access > 0) return null;

  if (leaving) {
    return (
      <EmergencyExit
        onStay={() => setLeaving(false)}
        onLeave={() => {
          clearLock();
          setLock(null);
          setLeaving(false);
        }}
      />
    );
  }
  return (
    <LockHoldScreen
      hold="return"
      distractions={lock.distractions}
      onLockBackIn={() => setLocation(lock.path)}
      onExit={() => setLeaving(true)}
    />
  );
}
