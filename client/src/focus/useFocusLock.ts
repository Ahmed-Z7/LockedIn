import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Why the session is on hold:
 * - "breach": the student left the lock, which counts as a distraction
 * - "return": a break, temporary access or a reload ended and the page needs a
 *   click before it can go full screen again, which does not count
 */
export type LockHold = "breach" | "return" | null;

const canFullscreen = () =>
  Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);

const isCovering = () =>
  !document.hidden && document.hasFocus() && (!canFullscreen() || Boolean(document.fullscreenElement));

// Only Chromium browsers have these, so TypeScript may not know them.
const keyboard = () => (navigator as any).keyboard;

/** Goes full screen and takes over the keyboard. Must be called from a click. */
export async function coverScreen() {
  if (canFullscreen() && !document.fullscreenElement) {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  }
  // No key list: this captures every key the system allows, such as Alt+Tab,
  // the Windows key and Ctrl+W. Holding Esc always leaves, by browser design.
  // Not awaited, because Chrome may show a permission prompt first.
  if (document.fullscreenElement) keyboard()?.lock?.().catch(() => {});
}

export function uncoverScreen() {
  keyboard()?.unlock?.();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

function isEscapeRoute(e: KeyboardEvent) {
  if (e.key === "Escape" || /^F\d+$/.test(e.key)) return true;
  if (e.altKey && ["F4", "Tab", "ArrowLeft", "ArrowRight"].includes(e.key)) return true;
  if (!e.ctrlKey && !e.metaKey) return false;
  const key = e.key.toLowerCase();
  if (e.shiftKey && ["i", "j", "c"].includes(key)) return true;
  return ["w", "t", "n", "r", "l", "tab"].includes(key);
}

export function useFocusLock(engaged: boolean, onBreach: () => void) {
  const [hold, setHoldState] = useState<LockHold>(null);
  const holdRef = useRef<LockHold>(null);
  const onBreachRef = useRef(onBreach);
  onBreachRef.current = onBreach;

  const audio = useRef<AudioContext | null>(null);
  const alarm = useRef<OscillatorNode | null>(null);

  const setHold = useCallback((next: LockHold) => {
    holdRef.current = next;
    setHoldState(next);
  }, []);

  /** Browsers only allow sound that a click unlocked, so call this from one. */
  const armAlarm = useCallback(() => {
    try {
      audio.current ??= new AudioContext();
      audio.current.resume().catch(() => {});
    } catch {
      // No sound on this device: the lock works without it.
    }
  }, []);

  const stopAlarm = useCallback(() => {
    alarm.current?.stop();
    alarm.current?.disconnect();
    alarm.current = null;
  }, []);

  const startAlarm = useCallback(() => {
    const ctx = audio.current;
    if (!ctx || alarm.current) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = 800;
    osc.connect(gain);
    gain.connect(ctx.destination);
    // One minute of beeps, scheduled ahead because hidden tabs slow timers down.
    for (let i = 0; i < 200; i++) {
      gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.3);
      gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.3 + 0.15);
    }
    osc.start();
    alarm.current = osc;
  }, []);

  /** Closes the hold and puts the lock back. Must be called from a click. */
  const lockBackIn = useCallback(async () => {
    armAlarm();
    stopAlarm();
    await coverScreen();
    if (isCovering()) setHold(null);
  }, [armAlarm, stopAlarm, setHold]);

  useEffect(() => {
    if (!engaged) return;

    const breach = () => {
      if (holdRef.current) return;
      setHold("breach");
      startAlarm();
      onBreachRef.current();
    };

    if (!isCovering()) {
      setHold("return");
      if (document.hidden || !document.hasFocus()) startAlarm();
    }

    let wakeLock: WakeLockSentinel | null = null;
    let disposed = false;
    const keepAwake = async () => {
      if (document.hidden) return;
      const sentinel = await navigator.wakeLock?.request("screen").catch(() => null);
      if (disposed) sentinel?.release();
      else wakeLock = sentinel ?? null;
    };
    keepAwake();

    // The browser's Back button lands on a copy of this page instead of leaving it.
    const trapBack = () => {
      if (!history.state?.focusLock) history.pushState({ focusLock: true }, "", location.href);
    };
    trapBack();

    let blurTimer = 0;
    const onBlur = () => {
      // Going full screen can blur the window for a moment, so check again.
      blurTimer = window.setTimeout(() => {
        if (!document.hasFocus()) breach();
      }, 300);
    };
    const onVisibility = () => (document.hidden ? breach() : keepAwake());
    const onFullscreen = () => {
      if (!document.fullscreenElement) breach();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isEscapeRoute(e)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const block = (e: Event) => e.preventDefault();

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("contextmenu", block, true);
    document.addEventListener("dragstart", block, true);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("blur", onBlur);
    window.addEventListener("beforeunload", block);
    window.addEventListener("popstate", trapBack);

    return () => {
      disposed = true;
      wakeLock?.release();
      window.clearTimeout(blurTimer);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("contextmenu", block, true);
      document.removeEventListener("dragstart", block, true);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("beforeunload", block);
      window.removeEventListener("popstate", trapBack);
      stopAlarm();
      setHold(null);
    };
  }, [engaged, setHold, startAlarm, stopAlarm]);

  return { hold, armAlarm, stopAlarm, lockBackIn };
}
