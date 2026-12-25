import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { GUEST_LIMIT_MESSAGES, isGuest, type GuestLimit } from "@shared/guest";

/** The reminder shows after this many completed actions, then stops. */
const REMIND_AT = [3, 10, 25];

/** Not things the guest did on purpose. */
const IGNORED = ["auth", "notifications"];

const TEXT = {
  en: {
    badge: "Guest · Save my progress",
    title: "Keep what you've done",
    body: "You're using LockedIn as a guest. Sign up with Google or your email to keep your XP and plan, chat with other students and upload more files.",
    signUp: "Sign up free",
    later: "Later",
    social: "Chat is for members",
    socialBody: "Sign up for free to chat, post, add friends and join groups. Your XP and plan come with you.",
    upload: "One file as a guest",
    uploadBody: "Sign up for free to upload up to 3 files at a time, as often as you like. Your XP and plan come with you.",
    ai: "You've used your guest messages",
    aiBody: "Sign up for free to keep talking to the AI coach. Your chats, XP and plan come with you.",
  },
  ar: {
    badge: "ضيف · احفظ تقدمك",
    title: "ما تضيعش اللي عملته",
    body: "إنت داخل كضيف. سجّل بجوجل أو بالإيميل عشان تحتفظ بالـXP والخطة بتاعتك، وتتكلم مع باقي الطلبة، وترفع ملفات أكتر.",
    signUp: "سجّل ببلاش",
    later: "بعدين",
    social: "الشات للمسجلين بس",
    socialBody: "سجّل ببلاش عشان تتكلم وتنشر وتضيف صحابك وتدخل جروبات. الـXP والخطة بتاعتك هييجوا معاك.",
    upload: "ملف واحد بس للضيف",
    uploadBody: "سجّل ببلاش عشان ترفع لحد 3 ملفات في المرة، وفي أي وقت. الـXP والخطة بتاعتك هييجوا معاك.",
    ai: "رسايل الضيف خلصت",
    aiBody: "سجّل ببلاش عشان تكمل كلام مع الـAI. الشات والـXP والخطة بتاعتك هييجوا معاك.",
  },
};

const GUEST_LIMIT_EVENT = "guest-limit";

/** Opens the sign-up window for something only members can do. */
export const showGuestLimit = (limit: GuestLimit) =>
  window.dispatchEvent(new CustomEvent<GuestLimit>(GUEST_LIMIT_EVENT, { detail: limit }));

const limitFrom = (error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  return (Object.keys(GUEST_LIMIT_MESSAGES) as GuestLimit[]).find(key => GUEST_LIMIT_MESSAGES[key] === message);
};

/** Tells guests what signing up gives them: after a few actions, and when they reach something for members. */
export default function GuestGate() {
  const { user } = useAuth();
  const [path, setLocation] = useLocation();
  const { isAr } = useLanguage();
  const queryClient = useQueryClient();
  const [limit, setLimit] = useState<GuestLimit>();
  const [isReminderDue, setIsReminderDue] = useState(false);
  const [isReminderOpen, setIsReminderOpen] = useState(false);

  const guestId = isGuest(user) ? user!.id : undefined;
  const text = isAr ? TEXT.ar : TEXT.en;
  const isFocusing = path.startsWith("/study-session/");
  const isHidden = isFocusing || path === "/" || path === "/auth";

  const latest = useRef({ isFocusing, text });
  latest.current = { isFocusing, text };

  useEffect(() => {
    if (!guestId) return;
    const storageKey = `lockedin-guest-actions-${guestId}`;

    const reach = (reached: GuestLimit) => {
      // A window would break the focus lock, so a session only gets a short message.
      if (latest.current.isFocusing) toast.info(latest.current.text[`${reached}Body`]);
      else setLimit(reached);
    };
    const onLimit = (event: Event) => reach((event as CustomEvent<GuestLimit>).detail);
    window.addEventListener(GUEST_LIMIT_EVENT, onLimit);

    const unsubscribe = queryClient.getMutationCache().subscribe(event => {
      if (event.type !== "updated") return;
      if (event.action.type === "error") {
        const reached = limitFrom(event.action.error);
        if (reached) reach(reached);
      }
      if (event.action.type === "success") {
        const area = (event.mutation.options.mutationKey?.[0] as string[] | undefined)?.[0];
        if (!area || IGNORED.includes(area)) return;
        const count = Number(localStorage.getItem(storageKey) ?? 0) + 1;
        localStorage.setItem(storageKey, String(count));
        if (REMIND_AT.includes(count)) setIsReminderDue(true);
      }
    });
    return () => {
      window.removeEventListener(GUEST_LIMIT_EVENT, onLimit);
      unsubscribe();
    };
  }, [guestId, queryClient]);

  // Waits until the guest is out of a focus session and the site tour is closed.
  useEffect(() => {
    if (!isReminderDue || isHidden) return;
    const timer = setInterval(() => {
      if (document.body.dataset.tour) return;
      setIsReminderDue(false);
      setIsReminderOpen(true);
    }, 1000);
    return () => clearInterval(timer);
  }, [isReminderDue, isHidden]);

  if (!guestId) return null;

  const signUp = () => {
    setLimit(undefined);
    setIsReminderOpen(false);
    setLocation("/auth?signup");
  };

  return (
    <>
      {!isHidden && (
        <div dir={isAr ? "rtl" : "ltr"} className="fixed bottom-4 start-4 z-40 max-w-[calc(100vw-2rem)]">
          <AnimatePresence mode="wait" initial={false}>
            {isReminderOpen ? (
              <motion.div
                key="reminder"
                role="status"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                className="w-[340px] max-w-full rounded-2xl border border-purple-500/40 bg-[#0D0D18] p-5 text-white shadow-2xl shadow-purple-500/20"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-bold">{text.title}</h2>
                  <button type="button" aria-label={text.later} onClick={() => setIsReminderOpen(false)} className="p-1 text-gray-400 hover:text-white">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-gray-300">{text.body}</p>
                <div className="mt-4 flex gap-2">
                  <Button onClick={signUp} className="flex-1 bg-purple-600 text-white hover:bg-purple-500">{text.signUp}</Button>
                  <Button variant="ghost" onClick={() => setIsReminderOpen(false)} className="text-gray-300 hover:text-white">{text.later}</Button>
                </div>
              </motion.div>
            ) : (
              <motion.button
                key="badge"
                type="button"
                onClick={signUp}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 rounded-full border border-purple-500/40 bg-[#0D0D18] px-4 py-2 text-xs font-semibold text-white shadow-lg hover:border-purple-400"
              >
                <UserPlus className="h-4 w-4 text-purple-400" />
                {text.badge}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      )}

      <Dialog open={!!limit} onOpenChange={isOpen => !isOpen && setLimit(undefined)}>
        <DialogContent dir={isAr ? "rtl" : "ltr"} className="max-w-sm border-purple-500/40 bg-[#0D0D18] text-white">
          {limit && (
            <>
              <DialogTitle className="text-start text-xl font-bold rtl:pe-6">{text[limit]}</DialogTitle>
              <DialogDescription className="text-start text-sm leading-relaxed text-gray-300">{text[`${limit}Body`]}</DialogDescription>
              <div className="mt-2 flex gap-2">
                <Button onClick={signUp} className="flex-1 bg-purple-600 text-white hover:bg-purple-500">{text.signUp}</Button>
                <Button variant="ghost" onClick={() => setLimit(undefined)} className="text-gray-300 hover:text-white">{text.later}</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
