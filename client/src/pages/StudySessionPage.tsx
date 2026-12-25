import { serverText } from "@/lib/serverText";
import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Clock, Play, Pause, RotateCcw, SkipForward, 
  Brain, BookOpen, Lightbulb, MessageSquare, 
  CheckCircle, AlertCircle, Timer, Gamepad2, 
  Send, Loader2, X, Zap, Map, Sparkles, ArrowLeft, Layout,
  SlidersHorizontal, Lock, Coffee, ChevronUp, ChevronDown, ChevronLeft, ChevronRight
} from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { CardsPanel, ExplainPanel, MindmapPanel, NotesPanel, QuizPanel, SummaryPanel } from "@/components/study/StudyPanels";
import { QuizValidation } from "@/components/QuizValidation";
import { OctopusCelebration } from "@/components/OctopusCelebration";
import { useDMChat } from "@/components/DMChat";
import { coverScreen, uncoverScreen, useFocusLock } from "@/focus/useFocusLock";
import { EmergencyExit, LockHoldScreen } from "@/focus/LockScreens";
import { LOCK_KEY, clearLock, parseLock, readLock, saveLock } from "@/focus/savedLock";
import { useLanguage, say } from "@/contexts/LanguageContext";

type StudyMethod = "pomodoro" | "52/17" | "feynman" | "spaced" | "custom";

const STUDY_METHODS = [
  { id: "pomodoro", title: () => say('Pomodoro', 'بومودورو'), desc: () => say('Study for 25 minutes, then rest for 5. Good for a quick start.', 'ذاكر 25 دقيقة وريّح 5. حلوة لبداية سريعة.'), icon: Timer, work: 25, break: 5 },
  { id: "52/17", title: () => say('52/17', '52/17'), desc: () => say('Study for 52 minutes, then rest for 17. Good for long lessons.', 'ذاكر 52 دقيقة وريّح 17. حلوة للدروس الطويلة.'), icon: Brain, work: 52, break: 17 },
  { id: "feynman", title: () => say('Feynman', 'فاينمان'), desc: () => say('Study for 20 minutes, then explain it in simple words.', 'ذاكر 20 دقيقة وبعدين اشرح بكلام بسيط.'), icon: Lightbulb, work: 20, break: 5 },
  { id: "custom", title: () => say('Your own time', 'وقت على مزاجك'), desc: () => say('You choose the study time and the break.', 'إنت اللي تختار وقت المذاكرة والراحة.'), icon: Layout, work: 45, break: 10 },
];

export default function StudySessionPage() {
  const { say } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const [path, setLocation] = useLocation();
  const { closeChat } = useDMChat();
  const [, params] = useRoute("/study-session/:id");
  const groupId = Number(params?.id?.match(/^group-(\d+)$/)?.[1] ?? 0);
  const sessionId = groupId ? 0 : parseInt(params?.id || "0");

  // Data
  const { data: session, isLoading } = trpc.study.getSession.useQuery({ sessionId }, { enabled: !!sessionId && isAuthenticated });
  const { data: fullSchedule } = trpc.study.getSchedule.useQuery(undefined, { enabled: isAuthenticated });
  const utils = trpc.useUtils();
  const updateStatus = trpc.study.updateSession.useMutation({ onSuccess: () => utils.study.getSchedule.invalidate() });
  const completeGroupSession = trpc.study.completeGroupSession.useMutation();

  const [showCelebration, setShowCelebration] = useState(false);

  // Custom session config state
  const [showCustomConfig, setShowCustomConfig] = useState(false);
  const [customWork, setCustomWork] = useState(25);
  const [customBreak, setCustomBreak] = useState(5);
  const [customRounds, setCustomRounds] = useState(3);
  const [customFocusLock, setCustomFocusLock] = useState(true);

  // Rounds tracking
  const [totalRounds, setTotalRounds] = useState(1);
  const [currentRound, setCurrentRound] = useState(1);
  const [sessionWorkMins, setSessionWorkMins] = useState(25);
  const [sessionBreakMins, setSessionBreakMins] = useState(5);

  // Focus lock: chosen for this session, and whether the exam can be taken yet
  const [lockEnabled, setLockEnabled] = useState(true);
  const [examReady, setExamReady] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [tabId] = useState(() => Math.random().toString(36).slice(2));

  // State
  const [method, setMethod] = useState<StudyMethod | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  
  // Dual Timers
  const [totalSessionTime, setTotalSessionTime] = useState(0); // Total elapsed work time
  const [blockTimeLeft, setBlockTimeLeft] = useState(0); // Current phase (work/break)
  const [targetSessionTime, setTargetSessionTime] = useState(0); // Goal (e.g., 60 mins)

  const [currentTopicIdx, setCurrentTopicIdx] = useState(0);
  const [activeTool, setActiveTool] = useState<"content" | "mindmap" | "flashcards" | "quiz" | "notes" | "feynman" | "zed">("content");
  const [isCompleted, setIsCompleted] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<Array<{role: 'ai' | 'user', content: string}>>([]);
  const [memoryCards, setMemoryCards] = useState<any[]>([]);
  const [flippedCards, setFlippedCards] = useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<number[]>([]);
  const [isFocusKickingIn, setIsFocusKickingIn] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [distractions, setDistractions] = useState(0);
  const [isExceptionAsking, setIsExceptionAsking] = useState(false);
  const [exceptionTimeLeft, setExceptionTimeLeft] = useState(0);
  
  // Quiz & Validation State
  const [isQuizActive, setIsQuizActive] = useState(false);
  const [quizData, setQuizData] = useState<any[]>([]);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [showStartCelebration, setShowStartCelebration] = useState(false);
  const [isMinigameActive, setIsMinigameActive] = useState(false);
  
  // Dynamic Content & Expansion State
  const [topicExpandedContent, setTopicExpandedContent] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [isExpanding, setIsExpanding] = useState(false);

  // The student's explanation, kept while they look at another tool
  const [explanation, setExplanation] = useState("");

  const activeContent = session?.material?.content || topicExpandedContent;
  const wordCount = activeContent.split(/\s+/).filter(Boolean).length;
  const sessionTitle = session?.subject || (groupId ? say('Group session', 'جلسة جماعية') : say('Study session', 'جلسة مذاكرة'));
  const tool = { sessionId, subject: serverText(sessionTitle), content: topicExpandedContent || undefined };

  // Game & Sound State
  const [activeBreakGame, setActiveBreakGame] = useState<'memory' | 'clicker' | 'rhythm' | 'snake' | 'dodge3d'>('memory');
  const [clickerScore, setClickerScore] = useState(0);
  const [clickerTargetPos, setClickerTargetPos] = useState({ top: '50%', left: '50%' });
  const [rhythmScale, setRhythmScale] = useState(1);
  const [rhythmTiming, setRhythmTiming] = useState(0);

  const nextBreakGame = () => {
    const games: ('memory' | 'clicker' | 'rhythm' | 'snake' | 'dodge3d')[] = ['memory', 'clicker', 'rhythm', 'snake', 'dodge3d'];
    const currentIdx = games.indexOf(activeBreakGame);
    const nextIdx = (currentIdx + 1) % games.length;
    setActiveBreakGame(games[nextIdx]);
    if (games[nextIdx] === 'clicker') {
        moveClickerTarget();
    }
  };

  const moveClickerTarget = () => {
    setClickerTargetPos({
      top: `${Math.random() * 70 + 15}%`,
      left: `${Math.random() * 70 + 15}%`
    });
  };

  const handleClickerHit = () => {
    setClickerScore(prev => prev + 1);
    moveClickerTarget();
    toast.success(say('+1', '‎+1'), { duration: 500 });
  };

  const chatMutation = trpc.aiCoach.chat.useMutation();
  const generateQuizMutation = trpc.studyTools.makeQuiz.useMutation();
  const expandTopicMutation = trpc.studyTools.expandTopic.useMutation();

  const handleExpandTopic = async () => {
    if (!searchKeyword.trim()) return;
    setIsExpanding(true);
    try {
      const res = await expandTopicMutation.mutateAsync({ topic: searchKeyword });
      setTopicExpandedContent(res.content);
    } catch (err) {
      toast.error(say('The AI is busy now. Wait a little and try again.', 'الـAI مشغول دلوقتي. استنى شوية وجرب تاني.'));
    } finally {
      setIsExpanding(false);
    }
  };

  // The lock holds during focus time and the exam, and lifts for breaks and temporary access
  const lockRunning = lockEnabled && isLocked && !isCompleted;
  const lockEngaged = lockRunning && !isBreak && exceptionTimeLeft === 0;
  const { hold, armAlarm, stopAlarm, lockBackIn } = useFocusLock(lockEngaged, () =>
    setDistractions(prev => prev + 1)
  );

  // Timer logic
  useEffect(() => {
    if (hold || (!isActive && exceptionTimeLeft === 0)) return;
    const startedAt = Date.now();
    const interval = setInterval(() => {
      // Browsers slow timers down in hidden tabs, so free time follows the clock
      const passed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

      // Temporary access freezes the session
      if (exceptionTimeLeft > 0) {
        setExceptionTimeLeft(prev => Math.max(0, prev - passed));
        return;
      }

      if (blockTimeLeft > 0) {
        setBlockTimeLeft(prev => Math.max(0, prev - (isBreak ? passed : 1)));
      } else {
        handlePhaseComplete();
      }
      if (!isBreak) setTotalSessionTime(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive, blockTimeLeft, isBreak, exceptionTimeLeft, hold]);

  // Direct messages would sit on top of the lock
  useEffect(() => {
    if (lockEngaged) closeChat();
  }, [lockEngaged]);

  // Keep the running lock, so that closing or reloading the tab does not end it
  useEffect(() => {
    if (!lockRunning || !method || !user) return;
    saveLock({
      owner: tabId, userId: user.id, path, method,
      rounds: totalRounds, round: currentRound,
      workMins: sessionWorkMins, breakMins: sessionBreakMins,
      left: blockTimeLeft, worked: totalSessionTime, access: exceptionTimeLeft,
      distractions, onBreak: isBreak, examReady,
      content: topicExpandedContent, savedAt: Date.now(),
    });
  }, [lockRunning, method, user?.id, path, currentRound, blockTimeLeft, exceptionTimeLeft, distractions, isBreak, examReady, topicExpandedContent]);

  // Pick a kept lock up again
  useEffect(() => {
    const saved = readLock(user?.id);
    if (!saved || saved.path !== path || method) return;
    const away = Math.round((Date.now() - saved.savedAt) / 1000);
    const wasFree = saved.onBreak || saved.access > 0;
    setMethod(saved.method as StudyMethod);
    setTotalRounds(saved.rounds);
    setCurrentRound(saved.round);
    setSessionWorkMins(saved.workMins);
    setSessionBreakMins(saved.breakMins);
    setBlockTimeLeft(saved.onBreak ? Math.max(0, saved.left - away) : saved.left);
    setTotalSessionTime(saved.worked);
    setExceptionTimeLeft(Math.max(0, saved.access - away));
    setDistractions(saved.distractions + (wasFree ? 0 : 1));
    setIsBreak(saved.onBreak);
    if (saved.onBreak) initializeMemoryGame();
    setExamReady(saved.examReady);
    setTopicExpandedContent(saved.content);
    setLockEnabled(true);
    setIsLocked(true);
    setIsActive(!saved.examReady);
  }, [user?.id, path]);

  const resetSession = () => {
    setIsLocked(false);
    setIsActive(false);
    setIsBreak(false);
    setIsQuizActive(false);
    setIsExceptionAsking(false);
    setExceptionTimeLeft(0);
    setIsLeaving(false);
    setMethod(null);
    uncoverScreen();
  };

  // Another tab took the session over or ended it
  useEffect(() => {
    if (!lockRunning) return;
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOCK_KEY && parseLock(e.newValue)?.owner !== tabId) resetSession();
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [lockRunning]);

  const openExit = () => {
    stopAlarm();
    setIsLeaving(true);
  };

  const leaveSession = () => {
    clearLock();
    resetSession();
    setLocation('/schedule');
  };

  const handlePhaseComplete = () => {
    setIsActive(false);
    if (!isBreak) {
      // Work block done
      if (currentRound < totalRounds) {
        // More rounds remain — start break
        toast.success(say(`Round ${currentRound} of ${totalRounds} is done! Take a break.`, `الجولة ${currentRound} من ${totalRounds} خلصت! خد راحة.`));
        setIsBreak(true);
        setBlockTimeLeft(sessionBreakMins * 60);
        initializeMemoryGame();
        setIsActive(true); // Ensured that the timer keeps running during break
        if (method === 'feynman') setActiveTool('feynman');
      } else {
        // ALL ROUNDS DONE — trigger final exam
        setExamReady(true);
        toast.success(say('All rounds are done! Now take the quiz.', 'كل الجولات خلصت! يلا على الاختبار.'), { duration: 3000 });
        setTimeout(() => initiateQuiz(), 1200);
      }
    } else {
      // Break done — next round
      const next = currentRound + 1;
      setCurrentRound(next);
      toast(say(`Round ${next} of ${totalRounds}. Lock in!`, `الجولة ${next} من ${totalRounds}. يلا نركز!`), { icon: '⚡', duration: 2000 });
      setIsBreak(false);
      setBlockTimeLeft(sessionWorkMins * 60);
      setIsActive(true);
    }
  };

  const startSession = async (m: any, rounds: number = 1, withLock: boolean = true) => {
    setMethod(m.id as StudyMethod);
    setBlockTimeLeft(m.work * 60);
    setTargetSessionTime(session?.duration || m.work * rounds);
    setTotalRounds(rounds);
    setCurrentRound(1);
    setSessionWorkMins(m.work);
    setSessionBreakMins(m.break);
    setTotalSessionTime(0);
    setDistractions(0);
    setExamReady(false);
    setLockEnabled(withLock);
    
    // Trigger "Focus Kicking In" Animation
    setIsFocusKickingIn(true);
    
    if (withLock) {
      armAlarm();
      await coverScreen();
      // Chrome can tell that there is a second screen, which full screen can't cover
      if ((window.screen as any).isExtended) {
        toast.warning(say('You have two screens. The lock works on this one only, so turn the other one off.', 'عندك شاشتين. القفل شغال على دي بس، فاقفل التانية.'), { duration: 9000 });
      }
    }

    window.scrollTo(0, 0);
    // Sequence the high-impact intro
    setTimeout(() => {
        setIsFocusKickingIn(false);
        setShowStartCelebration(true);
        setTimeout(() => {
            setShowStartCelebration(false);
            setIsActive(true);
            setIsLocked(true);
            setChatMessages([{ role: 'ai', content: say(`Let's start! ${rounds} round${rounds > 1 ? 's' : ''} of ${m.work} minutes. ${withLock ? "You are locked in. The timer stops when you leave." : 'The focus lock is off for this session.'}`, `يلا نبدأ! عدد الجولات ${rounds}، وكل جولة ${m.work} دقيقة. ${withLock ? "إنت جوه القفل، والوقت بيقف لو خرجت." : 'قفل التركيز مش شغال في الجلسة دي.'}`) }]);
        }, 4000);
    }, 5500);
  };

  const handleExceptionSubmit = async (reason: string) => {
    if (!reason.trim()) return;
    try {
        const res = await chatMutation.mutateAsync({ 
            message: `URGENT FOCUS EXCEPTION REQUEST: "${reason}". Evaluate if this is a valid emergency. Reply ONLY with "APPROVED" or "REJECTED: [reason]". Write the reason in ${say("simple English", "Egyptian Arabic")}.` 
        });
        if (res.response.includes("APPROVED") && !res.response.includes("REJECTED")) {
            setIsExceptionAsking(false);
            setExceptionTimeLeft(7 * 60);
            toast.success(say('OK, you have 7 minutes.', 'ماشي، معاك 7 دقايق.'));
        } else {
            toast.error(res.response.replace("REJECTED:", say("Not approved:", "مش موافق:")));
        }
    } catch (e) {
        toast.error(say("We can't connect, so the lock stays on.", 'مش عارفين نوصل، فالقفل هيفضل شغال.'));
    }
  };

  const initiateQuiz = async () => {
    setIsGeneratingQuiz(true);
    setIsQuizActive(true);
    try {
      const res = await generateQuizMutation.mutateAsync({
        sessionId,
        content: topicExpandedContent || undefined
      });
      if (res.quiz && res.quiz.length > 0) {
        setQuizData(res.quiz);
      } else {
        throw new Error("Empty quiz response");
      }
    } catch (err) {
      console.error("The quiz couldn't be made, so a general one is used.", err);
      // High-quality Fallback Quiz (General Study Science)
      setQuizData([
        { 
            question: say('What is the best way to remember what you study?', 'إيه أحسن طريقة تفتكر بيها اللي ذاكرته؟'), 
            options: [say('Testing yourself', 'تختبر نفسك'), say('Only reading', 'تقرا وبس'), say('Coloring every line', 'تلوّن كل السطور'), say('Doing many things at once', 'تعمل كذا حاجة مع بعض')], 
            answer: say('Testing yourself', 'تختبر نفسك'), 
            type: "MULTIPLE CHOICE", 
            weakness: say('You remember more when you test yourself than when you only read.', 'لما تختبر نفسك بتفتكر أكتر من القراية بس.') 
        },
        { 
            question: say('How long is a normal Pomodoro break?', 'راحة البومودورو العادية قد إيه؟'), 
            options: [say('5 minutes', '5 دقايق'), say('30 minutes', '30 دقيقة'), say('1 hour', 'ساعة'), say('No break', 'من غير راحة')], 
            answer: say('5 minutes', '5 دقايق'), 
            type: "MULTIPLE CHOICE", 
            weakness: say('After a long break it is hard to start again. With no break you get tired.', 'لو الراحة طولت صعب ترجع، ولو مفيش راحة هتتعب.') 
        },
        { 
            question: say('What shows that you are really focused?', 'إيه اللي يبيّن إنك مركز بجد؟'), 
            options: [say("You don't feel the time", 'مابتحسش بالوقت'), say('You look at your phone', 'بتبص في الموبايل'), say('You feel bored', 'زهقان'), say('You listen to the TV', 'بتسمع التليفزيون')], 
            answer: say("You don't feel the time", 'مابتحسش بالوقت'), 
            type: "MULTIPLE CHOICE", 
            weakness: say('When you are really focused, time goes fast.', 'لما بتركز بجد، الوقت بيجري.') 
        },
        { 
            question: say('Something takes your attention in a session. What do you do?', 'حاجة شدت انتباهك في الجلسة. تعمل إيه؟'), 
            options: [say('Leave it and go on studying', 'تسيبها وتكمل مذاكرة'), say('Look at it quickly', 'تبص عليها بسرعة'), say('Stop the session', 'توقف الجلسة'), say('Call a friend', 'تكلم صاحبك')], 
            answer: say('Leave it and go on studying', 'تسيبها وتكمل مذاكرة'), 
            type: "MULTIPLE CHOICE", 
            weakness: say('Every time you stop, you lose time and focus.', 'كل مرة بتقف بتخسر وقت وتركيز.') 
        },
        { 
            question: say('With the Feynman method, how do you know that you understand something?', 'في طريقة فاينمان، تعرف منين إنك فاهم؟'), 
            options: [say('You explain it in simple words', 'تشرحها بكلام بسيط'), say('You read the book again', 'تقرا الكتاب تاني'), say('You learn the words by heart', 'تحفظ الكلام'), say('You copy your notes', 'تنقل الملاحظات')], 
            answer: say('You explain it in simple words', 'تشرحها بكلام بسيط'), 
            type: "MULTIPLE CHOICE", 
            weakness: say("If you can't explain it in simple words, study it again.", 'لو مش عارف تشرحها ببساطة، راجعها تاني.') 
        }
      ]);
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const completeSession = (finalScore: number) => {
    setIsQuizActive(false);
    setIsLocked(false);
    clearLock();
    uncoverScreen();
    
    // Check for level completion
    if (fullSchedule && session) {
        const perLevel = Math.ceil(fullSchedule.length / 10);
        const idx = fullSchedule.findIndex((s: any) => s.id === sessionId);
        const levelIdx = Math.floor(idx / perLevel);
        const levelSessions = fullSchedule.slice(levelIdx * perLevel, Math.min((levelIdx + 1) * perLevel, fullSchedule.length));
        
        const otherSessionsDone = levelSessions.filter((s: any) => s.id !== sessionId).every((s: any) => s.completed === 1);
        if (otherSessionsDone) {
            setShowCelebration(true);
        }
    }

    if (groupId) {
      const minutes = Math.min(240, Math.max(1, Math.round(totalSessionTime / 60)));
      completeGroupSession.mutate({ groupId, minutes });
    } else {
      updateStatus.mutate({ 
        sessionId, 
        completed: 1,
        distractions: distractions,
        isLocked: lockEnabled 
      });
    }
    setIsCompleted(true);
    toast.success(say('Your session is saved.', 'جلستك اتحفظت.'));
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatInput("");
    setChatMessages(prev => [...prev, { role: 'user', content: msg }]);
    try {
        const res = await chatMutation.mutateAsync({ message: msg, documentContext: activeContent || undefined });
        setChatMessages(prev => [...prev, { role: 'ai', content: res.response }]);
    } catch (e) {
        toast.error(say("We can't connect. Try again.", 'مش عارفين نوصل. جرب تاني.'));
    }
  };

  const initializeMemoryGame = () => {
      const concepts = [say('Read', 'اقرا'), say('Think', 'فكّر'), say('Focus', 'تركيز'), say('Remember', 'افتكر')];
      const cards = [...concepts, ...concepts]
        .sort(() => Math.random() - 0.5)
        .map((content, id) => ({ id, content }));
      setMemoryCards(cards);
      setFlippedCards([]);
      setMatchedPairs([]);
  };

  const handleCardClick = (id: number) => {
      if (flippedCards.length === 2 || flippedCards.includes(id) || matchedPairs.includes(id)) return;
      
      const newFlipped = [...flippedCards, id];
      setFlippedCards(newFlipped);

      if (newFlipped.length === 2) {
          const [c1, c2] = newFlipped;
          if (memoryCards[c1].content === memoryCards[c2].content) {
              setMatchedPairs([...matchedPairs, c1, c2]);
              setFlippedCards([]);
              if (matchedPairs.length + 2 === memoryCards.length) {
                  toast.success(say('You found them all!', 'لقيتهم كلهم!'));
              }
          } else {
              setTimeout(() => setFlippedCards([]), 1000);
          }
      }
  };

  if (!isAuthenticated) return null;
  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="w-8 h-8 animate-spin text-purple-500" /></div>;

  // Render Method Selection
  if (!method) {
    return (
      <div className="min-h-screen bg-background pt-32 px-6 flex flex-col items-center">
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center max-w-2xl mb-12"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-bold mb-6">
            <Sparkles className="w-3 h-3" /> {say('New session', 'جلسة جديدة')}
          </div>
          <h1 className="text-5xl font-extrabold mb-4 ">{say('Choose your', 'اختار')} <span className="bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">{say('study method', 'طريقة المذاكرة')}</span></h1>
          <p className="text-foreground/70 text-lg">{say('How do you want to study today?', 'عايز تذاكر إزاي النهارده؟')}</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl w-full">
          {STUDY_METHODS.map((m, idx) => (
            <motion.button
              key={m.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.1 }}
              onClick={() => {
                if (m.id === 'custom') {
                  setShowCustomConfig(true);
                } else {
                  startSession(m);
                }
              }}
              className={cn(
                "group relative bg-card/30 backdrop-blur-xl border border-border/50 p-6 sm:p-8 rounded-[2rem] text-start transition-all duration-500 hover:scale-[1.02]",
                m.id === 'custom'
                  ? "hover:border-cyan-500/40 ring-2 ring-cyan-500/10"
                  : "hover:border-purple-500/40"
              )}
            >
              <div className={cn(
                "absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity rounded-[2rem]",
                m.id === 'custom'
                  ? "bg-gradient-to-br from-cyan-500/5 to-indigo-500/5"
                  : "bg-gradient-to-br from-purple-500/5 to-indigo-500/5"
              )} />
              <div className={cn(
                "w-16 h-16 rounded-2xl border border-border/50 flex items-center justify-center mb-6 transition-all",
                m.id === 'custom'
                  ? "bg-cyan-500/10 border-cyan-500/20 group-hover:bg-cyan-500/20"
                  : "bg-white/5 group-hover:bg-purple-500/10 group-hover:border-purple-500/20"
              )}>
                {m.id === 'custom'
                  ? <SlidersHorizontal className="w-8 h-8 text-cyan-400" />
                  : <m.icon className="w-8 h-8 text-foreground/60 group-hover:text-purple-400 transition-colors" />
                }
              </div>
              {m.id === 'custom' && (
                <div className="absolute top-4 end-4 px-2 py-0.5 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-xs font-extrabold text-cyan-400 ">
                  {say('You choose', 'إنت تختار')}
                </div>
              )}
              <h3 className={cn(
                "text-xl font-bold mb-2 transition-colors ",
                m.id === 'custom' ? "text-cyan-400" : "group-hover:text-purple-400"
              )}>{m.title()}</h3>
              <p className="text-foreground/70 text-sm leading-relaxed mb-6">{m.desc()}</p>
              {m.id === 'custom' ? (
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-400/60 ">
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{say('You choose it all', 'كله على مزاجك')}</span>
                </div>
              ) : (
                <div className="flex items-center gap-3 text-xs font-bold text-foreground/60 ">
                  <span>{m.work}{say(' min focus', ' دقيقة تركيز')}</span>
                  <span className="w-1 h-1 rounded-full bg-foreground/10" />
                  <span>{m.break}{say(' min break', ' دقيقة راحة')}</span>
                </div>
              )}
            </motion.button>
          ))}
        </div>

        {/* Custom Session Config Modal */}
        <AnimatePresence>
          {showCustomConfig && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[500] bg-background/80 backdrop-blur-2xl flex items-center justify-center p-4"
              onClick={(e) => { if (e.target === e.currentTarget) setShowCustomConfig(false); }}
            >
              <motion.div
                initial={{ scale: 0.9, y: 30 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 30 }}
                className="bg-card border border-cyan-500/20 rounded-[2rem] sm:rounded-[3rem] p-5 sm:p-8 max-w-lg w-full shadow-[0_0_60px_rgba(6,182,212,0.15)] space-y-6 max-h-[90dvh] overflow-y-auto"
              >
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                      <SlidersHorizontal className="w-6 h-6 text-cyan-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-extrabold ">{say('Your own time', 'وقت على مزاجك')}</h2>
                      <p className="text-xs text-foreground/65 font-bold ">{say('Choose your times', 'اختار أوقاتك')}</p>
                    </div>
                  </div>
                  <Button variant="ghost" className="rounded-full w-9 h-9 p-0" onClick={() => setShowCustomConfig(false)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>

                {/* Work Duration — 1 to 60 min */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-cyan-400" />
                      <span className="font-bold text-sm">{say('Study time in each round', 'وقت المذاكرة في الجولة')}</span>
                    </div>
                    <span className="text-2xl font-extrabold text-cyan-400">{customWork}<span className="text-sm font-bold text-foreground/65 ms-1">{say('min', 'دقيقة')}</span></span>
                  </div>
                  <input
                    type="range" min={1} max={60} step={1} value={customWork}
                    onChange={(e) => setCustomWork(Number(e.target.value))}
                    className="w-full h-2 rounded-full appearance-none cursor-pointer bg-white/10 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(6,182,212,0.5)]"
                  />
                  <div className="flex justify-between text-xs text-foreground/60 font-bold">
                    <span>{say('1m', '1 د')}</span><span>{say('15m', '15 د')}</span><span>{say('30m', '30 د')}</span><span>{say('45m', '45 د')}</span><span>{say('60m', '60 د')}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[10, 20, 25, 45, 60].map(v => (
                      <button key={v} onClick={() => setCustomWork(v)}
                        className={cn("py-2 rounded-xl text-xs font-extrabold transition-all",
                          customWork === v ? "bg-cyan-500 text-white" : "bg-white/5 text-foreground/70 hover:bg-white/10"
                        )}>{v}{say('m', ' د')}</button>
                    ))}
                  </div>
                </div>

                {/* Break Duration — 1 to 30 min */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Coffee className="w-4 h-4 text-blue-400" />
                      <span className="font-bold text-sm">{say('Break time', 'وقت الراحة')}</span>
                    </div>
                    <span className="text-2xl font-extrabold text-blue-400">{customBreak}<span className="text-sm font-bold text-foreground/65 ms-1">{say('min', 'دقيقة')}</span></span>
                  </div>
                  <input
                    type="range" min={1} max={30} step={1} value={customBreak}
                    onChange={(e) => setCustomBreak(Number(e.target.value))}
                    className="w-full h-2 rounded-full appearance-none cursor-pointer bg-white/10 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(96,165,250,0.5)]"
                  />
                  <div className="flex justify-between text-xs text-foreground/60 font-bold">
                    <span>{say('1m', '1 د')}</span><span>{say('10m', '10 د')}</span><span>{say('20m', '20 د')}</span><span>{say('30m', '30 د')}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[5, 10, 15, 20].map(v => (
                      <button key={v} onClick={() => setCustomBreak(v)}
                        className={cn("py-2 rounded-xl text-xs font-extrabold transition-all",
                          customBreak === v ? "bg-blue-500 text-white" : "bg-white/5 text-foreground/70 hover:bg-white/10"
                        )}>{v}{say('m', ' د')}</button>
                    ))}
                  </div>
                </div>

                {/* Rounds Selector */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RotateCcw className="w-4 h-4 text-emerald-400" />
                      <span className="font-bold text-sm">{say('Number of rounds', 'عدد الجولات')}</span>
                    </div>
                    <span className="text-2xl font-extrabold text-emerald-400">{customRounds}<span className="text-sm font-bold text-foreground/65 ms-1">{say(customRounds > 1 ? 'rounds' : 'round', customRounds > 2 ? 'جولات' : 'جولة')}</span></span>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3">
                    <button
                      onClick={() => setCustomRounds(r => Math.max(1, r - 1))}
                      className="w-12 h-12 rounded-2xl bg-white/5 hover:bg-white/10 border border-border/50 flex items-center justify-center text-xl font-extrabold transition-all active:scale-95"
                    >−</button>
                    <div className="flex-1 grid grid-cols-5 gap-2">
                      {[1,2,3,4,5].map(v => (
                        <button key={v} onClick={() => setCustomRounds(v)}
                          className={cn("py-3 rounded-xl text-sm font-extrabold transition-all",
                            customRounds === v ? "bg-emerald-500 text-white" : "bg-white/5 text-foreground/70 hover:bg-white/10"
                          )}>{v}</button>
                      ))}
                    </div>
                    <button
                      onClick={() => setCustomRounds(r => Math.min(10, r + 1))}
                      className="w-12 h-12 rounded-2xl bg-white/5 hover:bg-white/10 border border-border/50 flex items-center justify-center text-xl font-extrabold transition-all active:scale-95"
                    >+</button>
                  </div>
                  <div className="flex justify-center gap-1 mt-1">
                    {Array.from({ length: customRounds }).map((_, i) => (
                      <div key={i} className="w-2 h-2 rounded-full bg-emerald-500" />
                    ))}
                    {Array.from({ length: Math.max(0, 10 - customRounds) }).map((_, i) => (
                      <div key={i} className="w-2 h-2 rounded-full bg-white/10" />
                    ))}
                  </div>
                </div>

                {/* Focus Lock Toggle */}
                <button
                  onClick={() => setCustomFocusLock(!customFocusLock)}
                  className={cn(
                    "w-full p-4 rounded-2xl border transition-all flex items-center justify-between",
                    customFocusLock ? "bg-red-500/10 border-red-500/30" : "bg-white/5 border-border/50 hover:border-white/10"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Lock className={cn("w-5 h-5 shrink-0", customFocusLock ? "text-red-400" : "text-foreground/60")} />
                    <div className="text-start">
                      <div className={cn("font-bold text-sm", customFocusLock ? "text-red-400" : "text-foreground/70")}>
                        {customFocusLock ? say('Focus lock is on', 'قفل التركيز شغال') : say('Focus lock is off', 'قفل التركيز مش شغال')}
                      </div>
                      <div className="text-xs text-foreground/65">{say('Full screen, and the timer stops if you leave.', 'شاشة كاملة، والوقت بيقف لو خرجت.')}</div>
                    </div>
                  </div>
                  <div className={cn("w-12 h-6 shrink-0 rounded-full transition-all relative", customFocusLock ? "bg-red-500" : "bg-white/10")}>
                    <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-white shadow-md transition-all", customFocusLock ? "start-7" : "start-1")} />
                  </div>
                </button>

                {/* Summary */}
                <div className="p-4 bg-white/5 rounded-2xl border border-border/50 grid grid-cols-4 gap-2 text-center">
                  <div>
                    <div className="text-xl font-extrabold text-cyan-400">{customWork}{say('m', ' د')}</div>
                    <div className="text-xs text-foreground/60 font-extrabold ">{say('Focus', 'تركيز')}</div>
                  </div>
                  <div>
                    <div className="text-xl font-extrabold text-blue-400">{customBreak}{say('m', ' د')}</div>
                    <div className="text-xs text-foreground/60 font-extrabold ">{say('Break', 'راحة')}</div>
                  </div>
                  <div>
                    <div className="text-xl font-extrabold text-emerald-400">{customRounds}x</div>
                    <div className="text-xs text-foreground/60 font-extrabold ">{say('Rounds', 'جولات')}</div>
                  </div>
                  <div>
                    <div className="text-xl font-extrabold text-purple-400">{customWork * customRounds}{say('m', ' د')}</div>
                    <div className="text-xs text-foreground/60 font-extrabold ">{say('Total', 'الكل')}</div>
                  </div>
                </div>

                {/* Launch */}
                <Button
                  onClick={() => {
                    setShowCustomConfig(false);
                    startSession({ id: 'custom', title: say(`Custom ${customWork}m×${customRounds}`, `على مزاجك ${customWork}د×${customRounds}`), desc: '', icon: SlidersHorizontal, work: customWork, break: customBreak }, customRounds, customFocusLock);
                  }}
                  className="w-full h-16 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white font-extrabold text-lg shadow-xl shadow-cyan-500/20 transition-all"
                >
                  <Zap className="w-5 h-5 me-2" />
                  {say('Lock in:', 'ابدأ:')} {say(customRounds > 1 ? `${customRounds} rounds` : '1 round', customRounds < 3 ? (customRounds === 1 ? 'جولة واحدة' : 'جولتين') : `${customRounds} جولات`)} × {customWork}{say('m', ' د')}
                </Button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Session UI (To be expanded in next steps)
  // Session UI
  return (
    <div inert={hold !== null || isLeaving} className="min-h-screen bg-background text-foreground overflow-x-clip xl:overflow-hidden flex flex-col">
        <LockHoldScreen hold={hold} distractions={distractions} onLockBackIn={lockBackIn} onExit={openExit} />
        {isLeaving && <EmergencyExit onStay={() => setIsLeaving(false)} onLeave={leaveSession} />}

        {/* Top Bar */}
        <header className="xl:h-20 border-b border-border/50 px-4 xl:px-8 max-xl:py-3 flex max-xl:flex-wrap items-center justify-between gap-x-3 gap-y-2 max-xl:bg-background/90 backdrop-blur-md sticky top-0 z-50">
            <div className="flex items-center gap-2 xl:gap-4 max-xl:flex-1">
                <Button variant="ghost" className="shrink-0 rounded-full w-10 h-10 p-0" aria-label={say('Leave the session', 'اخرج من الجلسة')} onClick={lockRunning ? openExit : resetSession}>
                    <ArrowLeft className="rtl:-scale-x-100 w-5 h-5 text-foreground/70" />
                </Button>
                <div className="max-xl:min-w-0">
                    <h2 className="font-bold xl:text-lg max-xl:truncate">{serverText(sessionTitle)}</h2>
                    <div className="flex items-center gap-2 text-xs text-foreground/65 font-extrabold">
                        <div className={cn("w-2 h-2 shrink-0 rounded-full", isBreak ? "bg-blue-400 animate-pulse" : "bg-purple-500 animate-[pulse_1.5s_infinite]")} />
                        <span className="max-sm:hidden">{isBreak ? say('Break time', 'وقت الراحة') : say('Study time', 'وقت المذاكرة')}</span>
                        <span className="sm:hidden">{isBreak ? say('Break', 'راحة') : say('Focus', 'تركيز')}</span>
                        {totalRounds > 1 && (
                          <span className="xl:ms-2 px-2 py-0.5 whitespace-nowrap rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                            {say('Round', 'جولة')} {currentRound}/{totalRounds}
                          </span>
                        )}
                    </div>
                </div>
                {!lockEngaged && <Button 
                    variant="ghost" 
                    size="sm"
                    className="ms-4 max-md:hidden bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 rounded-xl px-4 gap-2 h-9"
                    onClick={() => window.open('/gamification-levels', '_blank')}
                >
                    <Map className="w-4 h-4" />
                    <span className="text-xs font-bold">{say('Progress', 'تقدمك')}</span>
                </Button>}
            </div>

            {/* Dual Timer Display */}
            <div className="max-xl:order-3 max-xl:w-full xl:absolute xl:left-1/2 xl:-translate-x-1/2 flex flex-col items-center gap-1">
                <div className="flex items-center gap-6">
                    {/* Phase Timer (Focus/Break) */}
                    <div className="flex flex-col items-center">
                        <div className={cn("text-3xl font-extrabold font-mono transition-colors", isBreak ? "text-blue-400" : "text-purple-400")}>
                            {formatTime(blockTimeLeft)}
                        </div>
                        <div className="text-xs font-extrabold text-foreground/60">{say('Time left', 'فاضل')}</div>
                    </div>

                    <div className="w-px h-8 bg-white/5" />

                    {/* Total Session Timer */}
                    <div className="flex flex-col items-center">
                        <div className="text-xl font-extrabold font-mono text-foreground/70">
                            {formatTime(totalSessionTime)}
                        </div>
                        <div className="text-xs font-extrabold text-foreground/60">{say('You studied', 'ذاكرت')}</div>
                    </div>

                    {!lockRunning && <Button 
                        size="icon" 
                        variant="ghost" 
                        className="w-10 h-10 bg-white/5 border border-border rounded-xl ms-2"
                        onClick={() => setIsActive(!isActive)}
                    >
                        {isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </Button>}
                </div>
                {isActive && !isBreak && (
                    <div className="max-xl:hidden flex items-center gap-1.5 text-xs font-extrabold text-emerald-400 animate-pulse">
                        <Zap className="w-2.5 h-2.5 fill-emerald-400" /> {say('Focus lock is on', 'قفل التركيز شغال')}
                    </div>
                )}
            </div>

            <div className="max-xl:contents xl:flex items-center gap-3">
                <div className="max-xl:order-4 max-xl:w-full flex bg-white/5 p-1 rounded-2xl border border-border/50 xl:me-4">
                    {[
                        { id: 'content', icon: BookOpen, label: say('Lesson', 'الدرس') },
                        { id: 'mindmap', icon: Brain, label: say('Mind map', 'خريطة ذهنية') },
                        { id: 'flashcards', icon: Layout, label: say('Flash cards', 'كروت المراجعة') },
                        { id: 'quiz', icon: CheckCircle, label: say('Quiz', 'اختبار') },
                        { id: 'feynman', icon: Lightbulb, label: say('Explain it', 'اشرحها') },
                        { id: 'notes', icon: MessageSquare, label: say('Notes', 'ملاحظات') },
                        // ZED sits beside the material on a wide screen, and has its own tab on a small one
                        { id: 'zed', icon: Sparkles, label: say('Ask ZED', 'اسأل زِد') }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => { setActiveTool(tab.id as any); window.scrollTo(0, 0); }}
                            aria-label={tab.label}
                            className={cn(
                                "p-2 max-xl:py-3 max-xl:flex-1 max-xl:grid max-xl:place-items-center rounded-xl transition-all",
                                tab.id === "zed" && "xl:hidden",
                                activeTool === tab.id ? "bg-purple-600 text-white shadow-lg" : "text-foreground/65 hover:text-foreground/75"
                            )}
                        >
                            <tab.icon className="w-4 h-4" />
                        </button>
                    ))}
                </div>
                <Button 
                    variant="outline" 
                    className="border-border/50 bg-white/5 hover:bg-white/10 rounded-xl px-4 xl:px-6 text-xs font-bold"
                    onClick={lockRunning && !examReady ? openExit : initiateQuiz}
                >
                    {examReady ? say('Take the quiz', 'ادخل الاختبار') : say('End session', 'خلّص الجلسة')}
                </Button>
            </div>
        </header>

        {/* Quiz & Validation Overlay */}
        <AnimatePresence>
            {isQuizActive && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[200] bg-background/95 backdrop-blur-3xl overflow-y-auto pt-20"
                >
                    {lockEngaged && (
                        <button onClick={openExit} className="absolute top-6 end-6 p-2 text-sm font-bold text-foreground/75 hover:text-foreground underline underline-offset-4">
                            {say('Emergency exit', 'خروج طوارئ')}
                        </button>
                    )}
                    {isGeneratingQuiz ? (
                        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
                            <div className="w-24 h-24 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-8" />
                            <h2 className="text-3xl font-extrabold text-white mb-2 ">{say('Making your quiz', 'بنعمل الاختبار')}</h2>
                            <p className="text-zinc-400 max-w-sm font-medium">
                                {say('ZED is reading your lesson and writing the questions...', 'زِد بيقرا الدرس وبيكتب الأسئلة...')}
                            </p>
                        </div>
                    ) : (
                        <QuizValidation 
                            quiz={quizData}
                            subject={session?.subject || say('Lesson', 'الدرس')}
                            onComplete={(score: number) => completeSession(score)}
                            onRetry={() => {
                                setIsQuizActive(false);
                                toast.info(say('Back to the lesson. Read it well.', 'رجعنا للدرس. اقراه كويس.'));
                            }}
                        />
                    )}
                </motion.div>
            )}
        </AnimatePresence>

        {/* Start Celebration */}
        <OctopusCelebration 
            show={showStartCelebration} 
            title={say("Let's start!", 'يلا نبدأ!')}
            subtitle={say('The octopus is ready to study with you.', 'الأخطبوط جاهز يذاكر معاك.')}
        />

        {/* Level Completion Celebration Overlay */}
        <OctopusCelebration 
            show={showCelebration}
            onClose={() => setShowCelebration(false)}
            title={say('Level done!', 'المستوى خلص!')}
            subtitle={say('The octopus is proud. You know this lesson well!', 'الأخطبوط فخور بيك. إنت فاهم الدرس ده كويس!')}
            buttonText={say('Continue', 'كمّل')}
        />

        {/* Focus Mode Indicator */}
        {lockEngaged && (
            <motion.div 
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="fixed bottom-3 xl:bottom-auto xl:top-24 left-1/2 -translate-x-1/2 z-[100] w-max max-w-[95vw] px-4 py-2 bg-purple-600/90 backdrop-blur-md rounded-3xl border border-purple-500/50 shadow-[0_0_20px_rgba(168,85,247,0.4)] flex flex-wrap items-center justify-center gap-x-3 gap-y-2"
            >
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    <span className="text-xs font-extrabold text-white">{say('Locked in', 'مقفول')}</span>
                </div>
                <div className="w-px h-3 bg-white/20" />
                <div className="flex items-center gap-2 text-xs text-white/70 font-bold">
                    <AlertCircle className="w-3 h-3" /> {say('Times you left:', 'خرجت:')} {distractions}
                </div>
                <button 
                    onClick={() => setIsExceptionAsking(true)}
                    className="xl:ms-2 text-xs font-extrabold text-white bg-white/10 hover:bg-white/20 px-2 py-1 max-xl:px-3 max-xl:py-2.5 rounded-lg transition-colors border border-border"
                >
                    {say('Ask for 7 minutes', 'اطلب 7 دقايق')}
                </button>
                <button 
                    onClick={openExit}
                    className="text-xs font-extrabold text-white bg-white/10 hover:bg-white/20 px-2 py-1 max-xl:px-3 max-xl:py-2.5 rounded-lg transition-colors border border-border"
                >
                    {say('Emergency exit', 'خروج طوارئ')}
                </button>
            </motion.div>
        )}

        {/* Temporary Access Overlay */}
        {exceptionTimeLeft > 0 && (
            <div className="fixed bottom-3 xl:bottom-auto xl:top-24 left-1/2 -translate-x-1/2 z-[100] max-xl:w-max max-w-[95vw] px-6 py-3 bg-amber-500 rounded-full shadow-xl flex items-center gap-4">
                <Clock className="w-4 h-4 text-white animate-spin-slow" />
                <span className="text-sm font-extrabold text-white ">{say('Time you have:', 'معاك:')} {formatTime(exceptionTimeLeft)}</span>
            </div>
        )}

        <main className={cn("flex-1 flex flex-col xl:flex-row overflow-hidden", (lockEngaged || exceptionTimeLeft > 0) && "max-xl:pb-28")}>
            {/* Left: Content Area */}
            <div className={cn("flex-1 overflow-y-auto px-4 py-8 sm:p-8 xl:p-12 scrollbar-hide", lockEngaged && "xl:pt-20", activeTool === "zed" && "max-xl:hidden")}>
                <AnimatePresence mode="wait">
                    {(activeTool === 'content' || activeTool === 'zed') && (
                        <motion.div 
                            key="content"
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="max-w-4xl mx-auto space-y-8"
                        >
                            <div className="space-y-4">
                                <h1 className="text-3xl xl:text-4xl font-extrabold wrap-anywhere">{serverText(sessionTitle)}</h1>
                                <div className="flex items-center gap-4 text-sm text-foreground/70 pb-8 border-b border-border/50">
                                    {wordCount > 0 && <span className="bg-purple-500/10 text-purple-400 px-3 py-1 rounded-full font-bold">{wordCount.toLocaleString("en-US")} {say('words', 'كلمة')}</span>}
                                    {wordCount > 0 && <span>{say('About', 'حوالي')} {Math.max(1, Math.round(wordCount / 200))} {say('min to read', 'دقيقة قراية')}</span>}
                                </div>
                            </div>

                            <div className="space-y-12">
                                <section className="space-y-6">
                                    {session?.material?.content ? (
                                        <SummaryPanel sessionId={sessionId} original={session.material.content} />
                                    ) : topicExpandedContent ? (
                                        <p className="text-base xl:text-lg leading-relaxed text-foreground/70 font-medium whitespace-pre-wrap wrap-anywhere">
                                            {topicExpandedContent}
                                        </p>
                                    ) : (
                                        <div className="bg-white/5 border border-border/50 rounded-2xl px-4 py-8 sm:p-8 text-center space-y-6 mt-4">
                                            <div className="w-16 h-16 bg-purple-500/10 text-purple-400 rounded-2xl flex items-center justify-center mx-auto">
                                                <Brain className="w-8 h-8" />
                                            </div>
                                            <h3 className="text-2xl font-extrabold">{say('No lesson here yet', 'مفيش درس هنا لسه')}</h3>
                                            <p className="text-foreground/70 font-medium max-w-sm mx-auto">
                                                {say('Write a topic, and ZED will write a short lesson about it.', 'اكتب موضوع وزِد هيكتبلك درس قصير عنه.')}
                                            </p>
                                            <div className="flex items-center gap-4 max-w-md mx-auto relative group mt-4">
                                                <input
                                                    value={searchKeyword}
                                                    onChange={(e) => setSearchKeyword(e.target.value)}
                                                    onKeyDown={(e) => e.key === 'Enter' && handleExpandTopic()}
                                                    placeholder={say('For example: World War II', 'مثلًا: الحرب العالمية التانية')}
                                                    className="w-full bg-background border border-border rounded-xl py-4 ps-6 pe-32 focus:outline-none focus:border-purple-500/50 transition-all font-medium"
                                                />
                                                <Button 
                                                    onClick={handleExpandTopic} 
                                                    disabled={isExpanding}
                                                    className="absolute end-2 top-1/2 -translate-y-1/2 h-10 rounded-lg bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-500/20"
                                                >
                                                    {isExpanding ? <Loader2 className="w-4 h-4 animate-spin me-2" /> : <Sparkles className="w-4 h-4 me-2" />}
                                                    {say('Make lesson', 'اعمل الدرس')}
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </section>
                            </div>
                        </motion.div>
                    )}

                    {activeTool === 'mindmap' && <MindmapPanel key="mindmap" {...tool} />}
                    {activeTool === 'flashcards' && <CardsPanel key="flashcards" {...tool} />}
                    {activeTool === 'quiz' && <QuizPanel key="quiz" {...tool} />}
                    {activeTool === 'feynman' && <ExplainPanel key="feynman" {...tool} text={explanation} setText={setExplanation} />}
                    {activeTool === 'notes' && <NotesPanel key="notes" {...tool} />}
                </AnimatePresence>
            </div>

            {/* Right: AI Panel */}
            <aside className={cn("xl:w-[400px] xl:border-s border-border/50 bg-background/50 backdrop-blur-xl flex flex-col max-xl:flex-1", activeTool !== "zed" && "max-xl:hidden")}>
                <div className="p-4 xl:p-6 border-b border-border/50 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-purple-500 flex items-center justify-center text-white">
                        <Sparkles className="w-4 h-4" />
                    </div>
                    <h3 className="font-bold text-sm">{say('Ask ZED', 'اسأل زِد')}</h3>
                </div>
                
                <div className="flex-1 p-4 xl:p-6 overflow-y-auto space-y-4">
                    {chatMessages.map((m, i) => (
                        <div key={i} className={cn(
                            "p-4 rounded-2xl text-xs leading-relaxed",
                            m.role === 'ai' ? "bg-white/5 border border-border/50 text-foreground/70" : "bg-purple-600 ms-auto max-w-[80%] text-white"
                        )}>
                            <span dir="auto" className="block">{m.content}</span>
                        </div>
                    ))}
                </div>

                <div className="p-4 xl:p-6 border-t border-border/50">
                    <div className="relative group">
                        <input 
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                            placeholder={say('Ask about the lesson...', 'اسأل عن الدرس...')}
                            className="w-full bg-white/5 border border-border rounded-xl py-4 ps-6 pe-12 text-xs focus:outline-none focus:border-purple-500/50 transition-all font-medium"
                        />
                        <button 
                            onClick={handleSendMessage}
                            disabled={chatMutation.isPending}
                            className="absolute end-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-purple-500/20 active:scale-95 transition-transform disabled:opacity-50"
                        >
                            {chatMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        </button>
                    </div>
                </div>
            </aside>
        </main>

        {/* Break Mode Overlay */}
        <AnimatePresence>
            {isBreak && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="dark text-foreground fixed inset-0 z-[100] bg-[#09090b] flex flex-col items-center md:justify-center p-4 md:p-6 max-md:overflow-y-auto text-center select-none"
                    style={{ backgroundImage: 'radial-gradient(circle at center, rgba(168, 85, 247, 0.1) 0%, transparent 70%)' }}
                >
                    <div className="max-md:w-full max-md:py-4 md:absolute top-10 start-10 end-10 flex max-md:flex-col items-center justify-between gap-2 text-indigo-400 font-extrabold text-xs md:text-sm ">
                        <span>{say('Break time', 'وقت الراحة')}</span>
                        <div className="flex items-center gap-2">
                           <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
                           <span className="text-emerald-400">{say('The lock is open. Do what you like.', 'القفل مفتوح. اعمل اللي يعجبك.')}</span>
                        </div>
                    </div>

                    <div className="relative z-10 w-full max-w-4xl flex flex-col items-center max-md:my-auto">
                        {!isMinigameActive ? (
                            <>
                                <motion.img 
                                    initial={{ scale: 0.8, y: 30 }}
                                    animate={{ scale: 1, y: [0, -10, 0] }}
                                    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                                    src="/images/octopus/octopus_main.png" 
                                    alt={say('A sleeping octopus', 'أخطبوط نايم')} 
                                    className="w-44 h-44 md:w-64 md:h-64 object-contain mb-4 md:mb-8 filter drop-shadow-[0_0_30px_rgba(168,85,247,0.4)]"
                                    onError={(e) => {
                                        (e.target as any).src = "https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Zzz.png";
                                    }}
                                />

                                <h2 className="text-3xl md:text-5xl font-extrabold mb-4 text-white">{say('Take a rest', 'ريّح شوية')}</h2>
                                <p className="text-foreground/70 md:text-lg mb-6 md:mb-8 font-bold ">
                                    {say('You worked hard. Now give your mind a rest.', 'إنت تعبت. ريّح دماغك شوية.')}
                                </p>

                                <div className="text-[80px] md:text-[120px] leading-tight font-extrabold font-mono text-transparent bg-clip-text bg-gradient-to-b from-indigo-400 to-purple-600 mb-8 md:mb-12 drop-shadow-[0_0_50px_rgba(99,102,241,0.5)]">
                                    {formatTime(blockTimeLeft)}
                                </div>
                                
                                <div className="flex flex-wrap justify-center gap-3 md:gap-6 z-20">
                                    <Button 
                                        onClick={() => setIsMinigameActive(true)}
                                        className="h-16 px-8 rounded-[2rem] bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-lg transition-all hover:scale-105 shadow-[0_0_40px_rgba(79,70,229,0.3)]"
                                    >
                                        <Gamepad2 className="w-6 h-6 me-3" />
                                        {say('Play a small game', 'العب لعبة صغيرة')}
                                    </Button>
                                    <Button 
                                        onClick={() => setBlockTimeLeft(0)} 
                                        variant="outline" 
                                        className="h-16 px-8 rounded-[2rem] border-white/10 bg-white/5 text-white/75 hover:text-white hover:bg-white/10 font-bold transition-all"
                                    >
                                        {say('Skip the break', 'عدّي الراحة')}
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <div className="w-full">
                                <div className="flex max-md:flex-col items-center justify-between gap-4 mb-6 md:mb-12">
                                    <div className="text-center md:text-start">
                                        <h3 className="max-md:justify-center text-2xl md:text-3xl font-extrabold flex items-center gap-3 text-indigo-400 ">
                                            <Gamepad2 className="w-8 h-8" /> 
                                            {activeBreakGame === 'memory' && say('Find the pairs', 'لاقي الزوجين')}
                                            {activeBreakGame === 'clicker' && say('Catch the octopus', 'امسك الأخطبوط')}
                                            {activeBreakGame === 'rhythm' && say('Follow the beat', 'امشي على الإيقاع')}
                                        </h3>
                                        <p className="text-foreground/70 md:text-lg font-bold">
                                            {activeBreakGame === 'memory' && say(`Pairs: ${matchedPairs.length / 2} / 4`, `أزواج: ${matchedPairs.length / 2} / 4`)}
                                            {activeBreakGame === 'clicker' && say(`Score: ${clickerScore}`, `النقط: ${clickerScore}`)}
                                            {activeBreakGame === 'rhythm' && say('Tap when the rings meet!', 'دوس لما الدواير تتقابل!')}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <Button 
                                            onClick={nextBreakGame}
                                            className="h-12 px-6 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-extrabold gap-2"
                                        >
                                            <RotateCcw className="w-4 h-4" /> {say('Next game', 'اللعبة اللي بعدها')}
                                        </Button>
                                        <div className="text-4xl md:text-6xl font-extrabold font-mono text-white/75 drop-shadow-xl">
                                            {formatTime(blockTimeLeft)}
                                        </div>
                                    </div>
                                </div>
                                
                                <div className="relative min-h-[400px] flex items-center justify-center">
                                    {activeBreakGame === 'memory' && (
                                        <div className="grid grid-cols-4 gap-2 md:gap-4 max-w-2xl mx-auto w-full">
                                            {memoryCards.map((card) => (
                                                <button
                                                    key={card.id}
                                                    onClick={() => handleCardClick(card.id)}
                                                    className={cn(
                                                        "aspect-square rounded-3xl border-2 transition-all duration-500 flex items-center justify-center font-extrabold text-sm p-4 break-words",
                                                        flippedCards.includes(card.id) || matchedPairs.includes(card.id)
                                                            ? "bg-indigo-500/20 border-indigo-500 text-indigo-300 [transform:rotateY(0deg)] shadow-[0_0_30px_rgba(99,102,241,0.3)]"
                                                            : "bg-white/5 border-white/10 text-transparent [transform:rotateY(180deg)] hover:border-white/30"
                                                    )}
                                                >
                                                    {(flippedCards.includes(card.id) || matchedPairs.includes(card.id)) ? card.content : "?"}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {activeBreakGame === 'clicker' && (
                                        <div className="relative w-full h-[400px] bg-white/5 rounded-[3rem] border border-white/10 overflow-hidden cursor-crosshair">
                                            <motion.button
                                                initial={false}
                                                animate={{ top: clickerTargetPos.top, left: clickerTargetPos.left }}
                                                onClick={handleClickerHit}
                                                className="absolute w-20 h-20 bg-indigo-500 rounded-full shadow-[0_0_40px_rgba(99,102,241,0.6)] flex items-center justify-center text-white -translate-x-1/2 -translate-y-1/2 group"
                                            >
                                                <Zap className="w-10 h-10 group-active:scale-125 transition-transform" />
                                            </motion.button>
                                            <div className="absolute inset-0 pointer-events-none opacity-20 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]" />
                                        </div>
                                    )}

                                    {activeBreakGame === 'rhythm' && (
                                        <div className="relative w-72 h-72 md:w-80 md:h-80 flex items-center justify-center">
                                            <motion.div 
                                                animate={{ scale: [1.5, 0.5, 1.5] }}
                                                transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
                                                className="absolute w-full h-full border-4 border-indigo-500/30 rounded-full"
                                            />
                                            <div className="w-16 h-16 bg-indigo-500 rounded-full shadow-xl shadow-indigo-500/40 relative z-10 flex items-center justify-center">
                                                <Button 
                                                    onClick={() => {
                                                        toast.success(say('Good', 'تمام'), { duration: 500 });
                                                    }}
                                                    className="w-full h-full rounded-full bg-indigo-500 hover:bg-indigo-400 p-0"
                                                >
                                                    <Sparkles className="w-6 h-6 text-white" />
                                                </Button>
                                            </div>
                                            <div className="absolute w-24 h-24 border-2 border-white/20 rounded-full" />
                                        </div>
                                    )}

                                    {activeBreakGame === 'snake' && (
                                      <div className="bg-zinc-900 p-4 rounded-3xl border border-white/10 shadow-2xl">
                                        <SnakeGame onScore={(s: number) => setClickerScore(prev => prev + s)} />
                                      </div>
                                    )}

                                    {activeBreakGame === 'dodge3d' && (
                                      <div className="w-full max-w-2xl aspect-square sm:aspect-video bg-zinc-950 rounded-[2rem] sm:rounded-[3rem] border border-white/10 overflow-hidden relative perspective-1000">
                                        <Dodge3DGame onScore={(s: number) => setClickerScore(prev => prev + s)} />
                                      </div>
                                    )}
                                </div>
                                
                                <div className="mt-6 md:mt-12">
                                    <Button 
                                        onClick={() => setIsMinigameActive(false)} 
                                        variant="ghost" 
                                        className="text-foreground/70 hover:text-white hover:bg-white/10 rounded-xl"
                                    >
                                        {say('Back to the break', 'ارجع للراحة')}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                    
                    {/* Background floating zzz */}
                    {[...Array(5)].map((_, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, y: 100, x: Math.random() * 400 - 200 }}
                            animate={{ opacity: [0, 1, 0], y: -200, scale: [0.5, 1.5, 1] }}
                            transition={{ duration: 4, repeat: Infinity, delay: i * 0.8 }}
                            className="absolute text-5xl font-extrabold text-purple-500/20 z-0 select-none pointer-events-none"
                            style={{ left: '50%', bottom: '30%' }}
                        >
                            z
                        </motion.div>
                    ))}
                </motion.div>
            )}
        </AnimatePresence>

        {/* Completion Modal */}
        <AnimatePresence>
            {isCompleted && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="fixed inset-0 z-[200] bg-background/80 backdrop-blur-2xl flex flex-col items-center justify-center p-6"
                >
                    <motion.div 
                        initial={{ scale: 0.9, y: 20 }}
                        animate={{ scale: 1, y: 0 }}
                        className="bg-card border border-border rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-12 max-w-lg w-full text-center shadow-[0_0_50px_rgba(168,85,247,0.2)]"
                    >
                        <div className="w-24 h-24 bg-gradient-to-br from-green-400 to-emerald-600 rounded-3xl mx-auto mb-8 flex items-center justify-center text-white shadow-xl shadow-green-500/20">
                            <CheckCircle className="w-12 h-12" />
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-extrabold mb-2 ">{say('Session done!', 'الجلسة خلصت!')}</h2>
                        <p className="text-foreground/70 mb-10 font-medium">{say('Good work. You finished your study time.', 'شغل حلو. خلصت وقت مذاكرتك.')}</p>
                        
                        <div className="grid grid-cols-2 gap-4 mb-8">
                            <div className="p-4 sm:p-6 bg-white/5 rounded-2xl border border-border/50">
                                <div className="text-3xl font-extrabold text-purple-400">
                                    +{Math.max(0, (Math.round(totalSessionTime / 60) * 10) - (distractions * 15))}
                                </div>
                                <div className="text-xs font-extrabold text-foreground/60">{say('XP you got', 'كسبت XP')}</div>
                            </div>
                            <div className="p-4 sm:p-6 bg-white/5 rounded-2xl border border-border/50">
                                <div className={cn("text-3xl font-extrabold", distractions > 0 ? "text-red-400" : "text-emerald-400")}>
                                    {distractions}
                                </div>
                                <div className="text-xs font-extrabold text-foreground/60">{say('Times you left', 'خرجت كام مرة')}</div>
                            </div>
                        </div>

                        {distractions > 0 && (
                            <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl">
                                <p className="text-xs text-red-400 font-bold">{say('You get less XP when you leave the session.', 'بتاخد XP أقل لما بتخرج من الجلسة.')}</p>
                            </div>
                        )}

                        <Button 
                            onClick={() => window.location.href = '/dashboard'}
                            className="w-full h-16 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-lg shadow-xl shadow-purple-500/20"
                        >
                            {say('Back to my schedule', 'ارجع للجدول')}
                        </Button>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* Focus Kicks In Overlay */}
        <AnimatePresence>
            {isFocusKickingIn && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[1000] bg-background flex flex-col items-center justify-center overflow-hidden"
                >
                    {/* Glowing Particles/Blobs */}
                    <div className="absolute inset-0">
                        <motion.div 
                            animate={{ 
                                scale: [1, 1.2, 1],
                                opacity: [0.3, 0.6, 0.3],
                                rotate: [0, 90, 0]
                            }}
                            transition={{ duration: 4, repeat: Infinity }}
                            className="absolute top-1/4 left-1/4 w-[60vw] h-[60vw] bg-purple-600/20 rounded-full blur-[120px]" 
                        />
                        <motion.div 
                            animate={{ 
                                scale: [1, 1.3, 1],
                                opacity: [0.2, 0.5, 0.2],
                                rotate: [0, -90, 0]
                            }}
                            transition={{ duration: 5, repeat: Infinity }}
                            className="absolute bottom-1/4 right-1/4 w-[50vw] h-[50vw] bg-indigo-600/20 rounded-full blur-[120px]" 
                        />
                    </div>

                    <div className="relative z-10 text-center space-y-8">
                        <motion.div
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: 0.5, type: "spring" }}
                            className="w-32 h-32 rounded-[2.5rem] bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center mx-auto shadow-[0_0_80px_rgba(168,85,247,0.4)]"
                        >
                            <Brain className="w-16 h-16 text-white" />
                        </motion.div>
                        
                        <div className="space-y-2">
                            <motion.p 
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 1.2 }}
                                className="text-purple-400 font-extrabold text-xs"
                             >
                                {say('Ready', 'جاهز')}
                            </motion.p>
                            <motion.h2 
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 1.8 }}
                                className="text-4xl sm:text-5xl px-4 font-extrabold max-w-lg leading-tight"
                            >
                                {say('Focus kicks in', 'تركيزك بيبدأ')} <br/>
                                <span className="text-indigo-400">{say('the moment you are', 'أول ما تبقى')}</span> <br/>
                                <span className="bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">{say('LockedIn', 'LockedIn')}</span>
                            </motion.h2>
                        </div>
                    </div>

                    {/* Scanner Effect */}
                    <motion.div 
                        initial={{ top: "-10%" }}
                        animate={{ top: "110%" }}
                        transition={{ duration: 2.0, ease: "easeInOut", repeat: 2 }}
                        className="absolute start-0 w-full h-2 bg-gradient-to-r from-transparent via-purple-500 to-transparent shadow-[0_0_30px_rgba(168,85,247,0.8)] z-20"
                    />

                    {/* Glitch Overlay */}
                    <motion.div 
                        animate={{ opacity: [0, 0.2, 0, 0.1, 0] }}
                        transition={{ duration: 0.5, repeat: Infinity }}
                        className="absolute inset-0 bg-purple-500/5 mix-blend-overlay pointer-events-none"
                    />
                </motion.div>
            )}
        </AnimatePresence>

        {/* Exception Request Modal */}
        <AnimatePresence>
            {isExceptionAsking && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[500] bg-background/90 backdrop-blur-xl flex items-center justify-center p-6"
                >
                    <motion.div 
                        initial={{ scale: 0.9, y: 20 }}
                        animate={{ scale: 1, y: 0 }}
                        className="bg-card border border-border rounded-[2.5rem] p-6 sm:p-10 max-w-md w-full shadow-2xl space-y-8"
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-amber-500/10 rounded-xl">
                                    <AlertCircle className="w-5 h-5 text-amber-500" />
                                </div>
                                <h3 className="text-xl font-bold">{say('Ask for 7 minutes', 'اطلب 7 دقايق')}</h3>
                            </div>
                            <Button variant="ghost" className="rounded-full w-8 h-8 p-0" onClick={() => setIsExceptionAsking(false)}>
                                <X className="w-4 h-4" />
                            </Button>
                        </div>
                        
                        <p className="text-sm text-foreground/70 leading-relaxed">
                            {say('The timers will stop, and the lock will open for', 'الوقت هيقف والقفل هيتفتح لمدة')} <strong className="text-amber-500">{say('7 minutes', '7 دقايق')}</strong>{say('. ZED reads your reason first. In a real emergency, close this and use Emergency exit. It always works.', '. زِد هيقرا سببك الأول. لو طوارئ بجد، اقفل دي ودوس على خروج طوارئ، ده شغال دايمًا.')}
                        </p>

                        <div className="space-y-4">
                            <textarea 
                                id="exception-reason"
                                className="w-full h-32 bg-white/5 border border-border rounded-2xl p-4 text-xs focus:outline-none focus:border-amber-500/50 transition-all"
                                placeholder={say('Why do you need to stop?', 'محتاج توقف ليه؟')}
                            />
                            <Button 
                                disabled={chatMutation.isPending}
                                className="w-full h-14 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-lg shadow-amber-500/20"
                                onClick={() => {
                                    const val = (document.getElementById('exception-reason') as HTMLTextAreaElement).value;
                                    handleExceptionSubmit(val);
                                }}
                            >
                                {chatMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : say('Send', 'ابعت')}
                            </Button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════
// MINIGAMES: SNAKE (2D) & DODGE (3D)
// ═══════════════════════════════════════════

/** Arrow buttons for screens without a keyboard. */
function TouchArrows({ keys, onPress }: { keys: ArrowKey[]; onPress: (key: ArrowKey) => void }) {
  const icons = { ArrowLeft: ChevronLeft, ArrowUp: ChevronUp, ArrowDown: ChevronDown, ArrowRight: ChevronRight };
  return (
    <div dir="ltr" className="hidden [@media(hover:none)]:flex justify-center gap-3">
      {keys.map((key) => {
        const Icon = icons[key];
        return (
          <button
            key={key}
            type="button"
            aria-label={key.replace("Arrow", "")}
            onPointerDown={() => onPress(key)}
            className="w-14 h-14 rounded-2xl bg-white/10 active:bg-purple-600 border border-white/10 grid place-items-center text-white touch-manipulation"
          >
            <Icon className="w-7 h-7" />
          </button>
        );
      })}
    </div>
  );
}

type ArrowKey = "ArrowLeft" | "ArrowUp" | "ArrowDown" | "ArrowRight";

function SnakeGame({ onScore }: { onScore: (s: number) => void }) {
  const { say } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const steer = useRef<(key: string) => void>(() => {});
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gridSize = 20;
    const tileCount = canvas.width / gridSize;
    let snake = [{ x: 10, y: 10 }];
    let food = { x: 15, y: 15 };
    let dx = 0;
    let dy = 0;
    let nextDx = 1;
    let nextDy = 0;

    steer.current = (key) => {
      if (key === 'ArrowUp' && dy === 0) { nextDx = 0; nextDy = -1; }
      if (key === 'ArrowDown' && dy === 0) { nextDx = 0; nextDy = 1; }
      if (key === 'ArrowLeft' && dx === 0) { nextDx = -1; nextDy = 0; }
      if (key === 'ArrowRight' && dx === 0) { nextDx = 1; nextDy = 0; }
    };
    const handleKeyDown = (e: KeyboardEvent) => steer.current(e.key);
    window.addEventListener('keydown', handleKeyDown);

    const gameLoop = setInterval(() => {
      dx = nextDx;
      dy = nextDy;
      const head = { x: snake[0].x + dx, y: snake[0].y + dy };

      if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount || 
          snake.some(segment => segment.x === head.x && segment.y === head.y)) {
        setGameOver(true);
        clearInterval(gameLoop);
        return;
      }

      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        setScore(s => s + 1);
        onScore(10);
        food = {
          x: Math.floor(Math.random() * tileCount),
          y: Math.floor(Math.random() * tileCount)
        };
      } else {
        snake.pop();
      }

      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw Grid
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      for(let i=0; i<tileCount; i++) {
        ctx.beginPath(); ctx.moveTo(i*gridSize, 0); ctx.lineTo(i*gridSize, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i*gridSize); ctx.lineTo(canvas.width, i*gridSize); ctx.stroke();
      }

      ctx.fillStyle = '#a855f7';
      snake.forEach((s, i) => {
        ctx.globalAlpha = 1 - (i / snake.length) * 0.5;
        ctx.fillRect(s.x * gridSize + 2, s.y * gridSize + 2, gridSize - 4, gridSize - 4);
      });
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(food.x * gridSize + gridSize/2, food.y * gridSize + gridSize/2, gridSize/2 - 4, 0, Math.PI * 2);
      ctx.fill();
    }, 100);

    return () => {
      clearInterval(gameLoop);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [gameOver]);

  return (
    <div className="flex flex-col items-center gap-4">
      <canvas ref={canvasRef} width={400} height={400} className="rounded-xl max-w-full h-auto" />
      <TouchArrows keys={["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"]} onPress={(key) => steer.current(key)} />
      {gameOver && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 rounded-3xl">
          <h2 className="text-3xl font-extrabold text-red-500 mb-4">{say('Game over', 'خسرت')}</h2>
          <Button onClick={() => setGameOver(false)} className="bg-purple-600">{say('Play again', 'العب تاني')}</Button>
        </div>
      )}
      <div className="text-xl font-extrabold text-purple-400">{say('Score:', 'النتيجة:')} {score}</div>
    </div>
  );
}

function Dodge3DGame({ onScore }: { onScore: (s: number) => void }) {
  const { say } = useLanguage();
  const [playerPos, setPlayerPos] = useState(0); // -1, 0, 1
  const [obstacles, setObstacles] = useState<{id: number, z: number, lane: number}[]>([]);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);

  useEffect(() => {
    if (gameOver) return;
    const interval = setInterval(() => {
      setObstacles(prev => {
        const next = prev.map(o => ({ ...o, z: o.z - 5 })).filter(o => o.z > -100);
        if (Math.random() > 0.95) {
          next.push({ id: Math.random(), z: 1000, lane: Math.floor(Math.random() * 3) - 1 });
        }
        
        // Collision detection
        const colliding = next.find(o => o.z < 20 && o.z > 0 && o.lane === playerPos);
        if (colliding) {
          setGameOver(true);
        }
        
        return next;
      });
      setScore(s => s + 1);
      if (score % 100 === 0) onScore(5);
    }, 20);
    return () => clearInterval(interval);
  }, [playerPos, gameOver, score]);

  const steer = (key: string) => {
    if (key === 'ArrowLeft') setPlayerPos(p => Math.max(-1, p - 1));
    if (key === 'ArrowRight') setPlayerPos(p => Math.min(1, p + 1));
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => steer(e.key);
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="dark text-foreground w-full h-full relative overflow-hidden flex items-center justify-center bg-[#050505]">
      {/* 3D Road */}
      <div className="absolute inset-0 [transform:rotateX(60deg)] origin-bottom">
        <div className="absolute inset-0 bg-gradient-to-t from-purple-900/20 to-transparent" />
        {/* Lanes */}
        <div className="absolute left-1/3 w-px h-full bg-white/10" />
        <div className="absolute left-2/3 w-px h-full bg-white/10" />
        
        {/* Obstacles */}
        {obstacles.map(o => (
          <motion.div
            key={o.id}
            initial={false}
            animate={{ bottom: `${o.z / 10}%`, left: `${(o.lane + 1) * 33 + 16}%` }}
            className="absolute w-12 h-12 bg-red-500/50 border-2 border-red-500 rounded-lg shadow-[0_0_20px_rgba(239,68,68,0.5)]"
          />
        ))}
      </div>

      {/* Player Ship */}
      <motion.div
        animate={{ x: `${playerPos * 180}%` }}
        className="absolute bottom-24 sm:bottom-12 w-12 h-12 sm:w-16 sm:h-16 bg-purple-500 rounded-2xl shadow-[0_0_40px_rgba(168,85,247,0.6)] flex items-center justify-center z-50 border-2 border-white/20"
      >
        <div className="w-8 h-8 bg-white/20 rounded-full animate-pulse" />
      </motion.div>

      {/* HUD */}
      <div className="absolute top-5 start-5 sm:top-8 sm:start-8 text-lg sm:text-2xl font-extrabold text-white/75 ">
        {say('Speed:', 'السرعة:')} {score}{say('m', ' د')}
      </div>

      <div className="absolute bottom-4 z-[60]">
        <TouchArrows keys={["ArrowLeft", "ArrowRight"]} onPress={steer} />
      </div>

      {gameOver && (
        <div className="absolute inset-0 z-[100] flex flex-col items-center justify-center bg-black/90 backdrop-blur-sm">
          <h2 className="text-3xl sm:text-6xl font-extrabold text-red-500 mb-8 ">{say('Game over', 'خسرت')}</h2>
          <Button 
            onClick={() => {
              setGameOver(false);
              setObstacles([]);
              setScore(0);
            }} 
            className="h-14 sm:h-16 px-6 sm:px-12 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold sm:text-xl"
          >
            {say('Play again', 'العب تاني')}
          </Button>
        </div>
      )}
    </div>
  );
}

