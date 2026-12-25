import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { DoorOpen, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LockHold } from "./useFocusLock";

const EXIT_WAIT_SECONDS = 10;

/** Covers the whole session until the student locks back in. */
export function LockHoldScreen({ hold, distractions, onLockBackIn, onExit }: {
  hold: LockHold;
  distractions: number;
  onLockBackIn: () => void;
  onExit: () => void;
}) {
  if (!hold) return null;
  const breach = hold === "breach";

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="lock-hold-title"
      className="fixed inset-0 z-[10000] bg-[#09090E] text-white flex flex-col items-center justify-center p-6 text-center select-none overflow-y-auto"
      style={{ backgroundImage: "radial-gradient(circle at center, rgba(139, 92, 246, 0.35) 0%, transparent 65%)" }}
    >
      <div className="w-24 h-24 rounded-3xl bg-violet-500/15 border-2 border-violet-400/50 flex items-center justify-center mb-8 shadow-[0_0_60px_rgba(139,92,246,0.5)]">
        <Lock className="w-12 h-12 text-violet-300" />
      </div>
      <h2 id="lock-hold-title" className="text-4xl md:text-6xl font-black tracking-tighter">
        {breach ? "You left your focus session" : "Time to lock back in"}
      </h2>
      <p className="mt-5 max-w-md text-lg text-white/70">
        {breach
          ? "The timer is stopped. It only counts while you are locked in."
          : "Your session is waiting for you, and the timer starts when you do."}
      </p>
      {distractions > 0 && (
        <p className="mt-5 font-bold text-violet-300">Distractions so far: {distractions}</p>
      )}
      <Button
        autoFocus
        onClick={onLockBackIn}
        className="mt-10 h-16 px-12 rounded-2xl bg-violet-600 hover:bg-violet-500 text-white font-black text-xl shadow-[0_0_40px_rgba(139,92,246,0.5)]"
      >
        <Lock className="w-5 h-5 mr-2" /> Lock back in
      </Button>
      <button onClick={onExit} className="mt-6 p-2 text-sm font-bold text-white/60 hover:text-white underline underline-offset-4">
        Emergency exit
      </button>
    </div>,
    document.body,
  );
}

/** The way out that always works, with no internet and no approval needed. */
export function EmergencyExit({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const [wait, setWait] = useState(EXIT_WAIT_SECONDS);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="exit-title"
      className="fixed inset-0 z-[10001] bg-[#09090E]/95 text-white flex items-center justify-center p-6"
    >
      <div className="w-full max-w-md rounded-3xl border border-violet-500/30 bg-[#12121B] p-8 text-center">
        <DoorOpen className="w-12 h-12 mx-auto mb-5 text-violet-300" />
        <h2 id="exit-title" className="text-3xl font-black tracking-tight">Leave this session?</h2>
        <p className="mt-3 text-white/70">
          You can always leave. The session won't count as finished and you won't earn XP for it.
        </p>
        <Button autoFocus onClick={onStay} className="mt-8 w-full h-14 rounded-2xl bg-violet-600 hover:bg-violet-500 text-white font-black text-lg">
          Keep studying
        </Button>
        <Button
          variant="ghost"
          disabled={wait > 0}
          onClick={onLeave}
          className="mt-3 w-full h-12 rounded-2xl font-bold text-white/80 hover:text-white hover:bg-white/10"
        >
          {wait > 0 ? `Leave in ${wait}s` : "Leave without XP"}
        </Button>
      </div>
    </div>,
    document.body,
  );
}
