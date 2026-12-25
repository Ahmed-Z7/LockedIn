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
import { QuizValidation } from "@/components/QuizValidation";
import { OctopusCelebration } from "@/components/OctopusCelebration";
import { useDMChat } from "@/components/DMChat";
import { coverScreen, uncoverScreen, useFocusLock } from "@/focus/useFocusLock";
import { EmergencyExit, LockHoldScreen } from "@/focus/LockScreens";
import { LOCK_KEY, clearLock, parseLock, readLock, saveLock } from "@/focus/savedLock";

type StudyMethod = "pomodoro" | "52/17" | "feynman" | "spaced" | "custom";

const STUDY_METHODS = [
  { id: "pomodoro", title: "Pomodoro Technique", desc: "25 min focus + 5 min break. Perfect for intense sprints.", icon: Timer, work: 25, break: 5 },
  { id: "52/17", title: "52/17 Rule", desc: "52 min work + 17 min break. The ultimate productivity ratio.", icon: Brain, work: 52, break: 17 },
  { id: "feynman", title: "Feynman Technique", desc: "Study for 20 mins, then explain clearly.", icon: Lightbulb, work: 20, break: 5 },
  { id: "custom", title: "Custom Session", desc: "Set your own pace and rhythm.", icon: Layout, work: 45, break: 10 },
];

export default function StudySessionPage() {
  const { isAuthenticated, user } = useAuth();
  const [path, setLocation] = useLocation();
  const { closeChat } = useDMChat();
  const [, params] = useRoute("/study-session/:id");
  const groupId = Number(params?.id?.match(/^group-(\d+)$/)?.[1] ?? 0);
  const sessionId = groupId ? 0 : parseInt(params?.id || "0");

  // Data
  const { data: session, isLoading } = trpc.study.getSession.useQuery({ sessionId }, { enabled: !!sessionId && isAuthenticated });
  const { data: fullSchedule } = trpc.study.getSchedule.useQuery(undefined, { enabled: isAuthenticated });
  const updateStatus = trpc.study.updateSession.useMutation();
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

  // Dynamic Tools State
  const [mindmapNodes, setMindmapNodes] = useState<any[]>([]);
  const [isGeneratingMindmap, setIsGeneratingMindmap] = useState(false);
  
  const [flashcardsItems, setFlashcardsItems] = useState<any[]>([]);
  const [currentFlashcardIdx, setCurrentFlashcardIdx] = useState(0);
  // Touch screens have no hover, so a tap turns the card over
  const [turnedFlashcardIdx, setTurnedFlashcardIdx] = useState<number | null>(null);
  const [isGeneratingFlashcards, setIsGeneratingFlashcards] = useState(false);

  const activeContent = session?.material?.content || topicExpandedContent;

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
    toast.success("+1 OCTO-CHARGE", { duration: 500 });
  };

  const chatMutation = trpc.aiCoach.chat.useMutation();
  const generateQuizMutation = trpc.aiCoach.generateQuiz.useMutation();
  const expandTopicMutation = trpc.aiCoach.expandTopic.useMutation();
  const generateMindmapMutation = trpc.aiCoach.generateMindmap.useMutation();
  const generateFlashcardsMutation = trpc.aiCoach.generateFlashcards.useMutation();

  const handleExpandTopic = async () => {
    if (!searchKeyword.trim()) return;
    setIsExpanding(true);
    try {
      const res = await expandTopicMutation.mutateAsync({ topic: searchKeyword });
      setTopicExpandedContent(res.content);
      toast.success("Knowledge retrieval complete.");
    } catch (err) {
      toast.error("Failed to retrieve knowledge.");
    } finally {
      setIsExpanding(false);
    }
  };

  const loadMindmap = async () => {
    if (mindmapNodes.length > 0) return;
    setIsGeneratingMindmap(true);
    try {
      const res = await generateMindmapMutation.mutateAsync({ content: activeContent || session?.subject || "General concepts" });
      if (res.nodes && res.nodes.length > 0) setMindmapNodes(res.nodes);
    } catch {
      toast.error("Failed to generate concept map.");
    } finally {
      setIsGeneratingMindmap(false);
    }
  };

  const loadFlashcards = async () => {
    if (flashcardsItems.length > 0) return;
    setIsGeneratingFlashcards(true);
    try {
      const res = await generateFlashcardsMutation.mutateAsync({ content: activeContent || session?.subject || "General concepts" });
      if (res.cards && res.cards.length > 0) setFlashcardsItems(res.cards);
    } catch {
      toast.error("Failed to generate flashcards.");
    } finally {
      setIsGeneratingFlashcards(false);
    }
  };

  useEffect(() => {
    if (activeTool === 'mindmap' && isActive && !isBreak) {
      loadMindmap();
    } else if (activeTool === 'flashcards' && isActive && !isBreak) {
      loadFlashcards();
    }
  }, [activeTool, isActive, isBreak]);
  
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
        toast.success(`Round ${currentRound}/${totalRounds} complete! Recharging neural network.`);
        setIsBreak(true);
        setBlockTimeLeft(sessionBreakMins * 60);
        initializeMemoryGame();
        setIsActive(true); // Ensured that the timer keeps running during break
        if (method === 'feynman') setActiveTool('feynman');
      } else {
        // ALL ROUNDS DONE — trigger final exam
        setExamReady(true);
        toast.success('All rounds complete! Time for the final validation.', { duration: 3000 });
        setTimeout(() => initiateQuiz(), 1200);
      }
    } else {
      // Break done — next round
      const next = currentRound + 1;
      setCurrentRound(next);
      toast(`Round ${next}/${totalRounds} — Lock In!`, { icon: '⚡', duration: 2000 });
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
        toast.warning("Second screen detected. The lock only covers this one, so turn the other one off.", { duration: 9000 });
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
            setChatMessages([{ role: 'ai', content: `Neural link established. ${rounds} round${rounds > 1 ? 's' : ''} of ${m.work}min focus. ${withLock ? "You're locked in: the timer stops whenever you leave." : 'Focus Lock is off for this session.'}` }]);
        }, 4000);
    }, 5500);
  };

  const handleExceptionSubmit = async (reason: string) => {
    if (!reason.trim()) return;
    try {
        const res = await chatMutation.mutateAsync({ 
            message: `URGENT FOCUS EXCEPTION REQUEST: "${reason}". Evaluate if this is a valid emergency. Reply ONLY with "APPROVED" or "REJECTED: [reason]".` 
        });
        if (res.response.includes("APPROVED") && !res.response.includes("REJECTED")) {
            setIsExceptionAsking(false);
            setExceptionTimeLeft(7 * 60);
            toast.success("AI EVALUATION: REASON ACCEPTED. 7 MINUTES REMAINING.");
        } else {
            toast.error(res.response.replace("REJECTED:", "SYSTEM DENIAL:"));
        }
    } catch (e) {
        toast.error("Telemetry link unstable. Reverting to lock.");
    }
  };

  const initiateQuiz = async () => {
    setIsGeneratingQuiz(true);
    setIsQuizActive(true);
    try {
      const res = await generateQuizMutation.mutateAsync({
        sessionId,
        content: activeContent || session?.subject || "General study productivity and focus techniques."
      });
      if (res.quiz && res.quiz.length > 0) {
        setQuizData(res.quiz);
      } else {
        throw new Error("Empty quiz response");
      }
    } catch (err) {
      console.error("Neural link error during quiz synthesis, using fallback protocols.", err);
      // High-quality Fallback Quiz (General Study Science)
      setQuizData([
        { 
            question: "What is the most effective way to retain information during a high-intensity study session?", 
            options: ["Active Recall", "Passive Reading", "Highlighting everything", "Multi-tasking"], 
            answer: "Active Recall", 
            type: "MULTIPLE CHOICE", 
            weakness: "Passive reading is less effective than actively testing yourself." 
        },
        { 
            question: "How long should a standard Pomodoro break typically last for optimal neural recovery?", 
            options: ["5 minutes", "30 minutes", "1 hour", "No break needed"], 
            answer: "5 minutes", 
            type: "MULTIPLE CHOICE", 
            weakness: "Longer breaks can break the flow state, while no breaks lead to fatigue." 
        },
        { 
            question: "Which of these is a major sign of 'Flow State' during deep work?", 
            options: ["Time distortion", "Checking phone", "Feeling bored", "Listening to TV"], 
            answer: "Time distortion", 
            type: "MULTIPLE CHOICE", 
            weakness: "Flow state is characterized by total absorption and loss of time sense." 
        },
        { 
            question: "What should you do if you encounter a distraction while your 'Neural Lock' is active?", 
            options: ["Ignore and refocus", "Check it briefly", "Stop the session", "Call a friend"], 
            answer: "Ignore and refocus", 
            type: "MULTIPLE CHOICE", 
            weakness: "Every distraction costs time and focus; refocusing is the key to mastery." 
        },
        { 
            question: "According to the Feynman Technique, how do you verify you truly understand a topic?", 
            options: ["Explain it simply", "Read the book again", "Memorize the terms", "Copy notes"], 
            answer: "Explain it simply", 
            type: "MULTIPLE CHOICE", 
            weakness: "If you can't explain it simply, you don't understand it well enough." 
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
    toast.success("Session synchronized with network.");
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
        const res = await chatMutation.mutateAsync({ message: msg });
        setChatMessages(prev => [...prev, { role: 'ai', content: res.response }]);
    } catch (e) {
        toast.error("Telemetry link unstable.");
    }
  };

  const initializeMemoryGame = () => {
      const concepts = ["Neural", "Nexus", "Focus", "Sync"];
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
                  toast.success("Cognitive harmony achieved!");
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-bold uppercase tracking-widest mb-6">
            <Sparkles className="w-3 h-3" /> System Initialization
          </div>
          <h1 className="text-5xl font-black mb-4 tracking-tighter">Choose Your <span className="bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">Study Catalyst</span></h1>
          <p className="text-foreground/40 text-lg">Select a neural-optimized methodology to begin your session.</p>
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
                "group relative bg-card/30 backdrop-blur-xl border border-border/50 p-6 sm:p-8 rounded-[2rem] text-left transition-all duration-500 hover:scale-[1.02]",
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
                  : <m.icon className="w-8 h-8 text-foreground/20 group-hover:text-purple-400 transition-colors" />
                }
              </div>
              {m.id === 'custom' && (
                <div className="absolute top-4 right-4 px-2 py-0.5 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-[10px] font-black text-cyan-400 uppercase tracking-widest">
                  YOU CHOOSE
                </div>
              )}
              <h3 className={cn(
                "text-xl font-bold mb-2 transition-colors tracking-tight",
                m.id === 'custom' ? "text-cyan-400" : "group-hover:text-purple-400"
              )}>{m.title}</h3>
              <p className="text-foreground/40 text-sm leading-relaxed mb-6">{m.desc}</p>
              {m.id === 'custom' ? (
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-400/60 uppercase tracking-widest">
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Fully configurable</span>
                </div>
              ) : (
                <div className="flex items-center gap-3 text-xs font-bold text-foreground/20 uppercase tracking-widest">
                  <span>{m.work}m Focus</span>
                  <span className="w-1 h-1 rounded-full bg-foreground/10" />
                  <span>{m.break}m Recovery</span>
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
                      <h2 className="text-2xl font-black tracking-tight">Custom Session</h2>
                      <p className="text-xs text-foreground/30 font-bold uppercase tracking-widest">Design your rhythm</p>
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
                      <span className="font-bold text-sm">Focus Duration / Round</span>
                    </div>
                    <span className="text-2xl font-black text-cyan-400">{customWork}<span className="text-sm font-bold text-foreground/30 ml-1">min</span></span>
                  </div>
                  <input
                    type="range" min={1} max={60} step={1} value={customWork}
                    onChange={(e) => setCustomWork(Number(e.target.value))}
                    className="w-full h-2 rounded-full appearance-none cursor-pointer bg-white/10 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(6,182,212,0.5)]"
                  />
                  <div className="flex justify-between text-[10px] text-foreground/20 font-bold">
                    <span>1m</span><span>15m</span><span>30m</span><span>45m</span><span>60m</span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[10, 20, 25, 45, 60].map(v => (
                      <button key={v} onClick={() => setCustomWork(v)}
                        className={cn("py-2 rounded-xl text-xs font-black transition-all",
                          customWork === v ? "bg-cyan-500 text-white" : "bg-white/5 text-foreground/40 hover:bg-white/10"
                        )}>{v}m</button>
                    ))}
                  </div>
                </div>

                {/* Break Duration — 1 to 30 min */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Coffee className="w-4 h-4 text-blue-400" />
                      <span className="font-bold text-sm">Break Duration</span>
                    </div>
                    <span className="text-2xl font-black text-blue-400">{customBreak}<span className="text-sm font-bold text-foreground/30 ml-1">min</span></span>
                  </div>
                  <input
                    type="range" min={1} max={30} step={1} value={customBreak}
                    onChange={(e) => setCustomBreak(Number(e.target.value))}
                    className="w-full h-2 rounded-full appearance-none cursor-pointer bg-white/10 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(96,165,250,0.5)]"
                  />
                  <div className="flex justify-between text-[10px] text-foreground/20 font-bold">
                    <span>1m</span><span>10m</span><span>20m</span><span>30m</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[5, 10, 15, 20].map(v => (
                      <button key={v} onClick={() => setCustomBreak(v)}
                        className={cn("py-2 rounded-xl text-xs font-black transition-all",
                          customBreak === v ? "bg-blue-500 text-white" : "bg-white/5 text-foreground/40 hover:bg-white/10"
                        )}>{v}m</button>
                    ))}
                  </div>
                </div>

                {/* Rounds Selector */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RotateCcw className="w-4 h-4 text-emerald-400" />
                      <span className="font-bold text-sm">Number of Rounds</span>
                    </div>
                    <span className="text-2xl font-black text-emerald-400">{customRounds}<span className="text-sm font-bold text-foreground/30 ml-1">rounds</span></span>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3">
                    <button
                      onClick={() => setCustomRounds(r => Math.max(1, r - 1))}
                      className="w-12 h-12 rounded-2xl bg-white/5 hover:bg-white/10 border border-border/50 flex items-center justify-center text-xl font-black transition-all active:scale-95"
                    >−</button>
                    <div className="flex-1 grid grid-cols-5 gap-2">
                      {[1,2,3,4,5].map(v => (
                        <button key={v} onClick={() => setCustomRounds(v)}
                          className={cn("py-3 rounded-xl text-sm font-black transition-all",
                            customRounds === v ? "bg-emerald-500 text-white" : "bg-white/5 text-foreground/40 hover:bg-white/10"
                          )}>{v}</button>
                      ))}
                    </div>
                    <button
                      onClick={() => setCustomRounds(r => Math.min(10, r + 1))}
                      className="w-12 h-12 rounded-2xl bg-white/5 hover:bg-white/10 border border-border/50 flex items-center justify-center text-xl font-black transition-all active:scale-95"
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
                    <Lock className={cn("w-5 h-5 shrink-0", customFocusLock ? "text-red-400" : "text-foreground/20")} />
                    <div className="text-left">
                      <div className={cn("font-bold text-sm", customFocusLock ? "text-red-400" : "text-foreground/40")}>
                        {customFocusLock ? "HARDCORE LOCK-IN ACTIVE" : "Focus Lock Disabled"}
                      </div>
                      <div className="text-xs text-foreground/30">Full screen, keyboard locked, and the timer stops if you leave.</div>
                    </div>
                  </div>
                  <div className={cn("w-12 h-6 shrink-0 rounded-full transition-all relative", customFocusLock ? "bg-red-500" : "bg-white/10")}>
                    <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-white shadow-md transition-all", customFocusLock ? "left-7" : "left-1")} />
                  </div>
                </button>

                {/* Summary */}
                <div className="p-4 bg-white/5 rounded-2xl border border-border/50 grid grid-cols-4 gap-2 text-center">
                  <div>
                    <div className="text-xl font-black text-cyan-400">{customWork}m</div>
                    <div className="text-[10px] text-foreground/20 font-black uppercase">Focus</div>
                  </div>
                  <div>
                    <div className="text-xl font-black text-blue-400">{customBreak}m</div>
                    <div className="text-[10px] text-foreground/20 font-black uppercase">Break</div>
                  </div>
                  <div>
                    <div className="text-xl font-black text-emerald-400">{customRounds}x</div>
                    <div className="text-[10px] text-foreground/20 font-black uppercase">Rounds</div>
                  </div>
                  <div>
                    <div className="text-xl font-black text-purple-400">{customWork * customRounds}m</div>
                    <div className="text-[10px] text-foreground/20 font-black uppercase">Total</div>
                  </div>
                </div>

                {/* Launch */}
                <Button
                  onClick={() => {
                    setShowCustomConfig(false);
                    startSession({ id: 'custom', title: `Custom ${customWork}m×${customRounds}`, desc: '', icon: SlidersHorizontal, work: customWork, break: customBreak }, customRounds, customFocusLock);
                  }}
                  className="w-full h-16 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white font-black text-lg shadow-xl shadow-cyan-500/20 transition-all"
                >
                  <Zap className="w-5 h-5 mr-2" />
                  Lock In — {customRounds} Round{customRounds > 1 ? 's' : ''} × {customWork}m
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
                <Button variant="ghost" className="shrink-0 rounded-full w-10 h-10 p-0" aria-label="Leave session" onClick={lockRunning ? openExit : resetSession}>
                    <ArrowLeft className="w-5 h-5 text-foreground/40" />
                </Button>
                <div className="max-xl:min-w-0">
                    <h2 className="font-bold tracking-tight xl:text-lg max-xl:truncate">{session?.subject}</h2>
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide xl:tracking-widest text-foreground/30 font-black">
                        <div className={cn("w-2 h-2 shrink-0 rounded-full", isBreak ? "bg-blue-400 animate-pulse" : "bg-purple-500 animate-[pulse_1.5s_infinite]")} />
                        <span className="max-sm:hidden">{isBreak ? "Refueling Circuit" : "Neural Focus Active"}</span>
                        <span className="sm:hidden">{isBreak ? "Break" : "Focus"}</span>
                        {totalRounds > 1 && (
                          <span className="xl:ml-2 px-2 py-0.5 whitespace-nowrap rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                            Round {currentRound}/{totalRounds}
                          </span>
                        )}
                    </div>
                </div>
                {!lockEngaged && <Button 
                    variant="ghost" 
                    size="sm"
                    className="ml-4 max-md:hidden bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 rounded-xl px-4 gap-2 h-9"
                    onClick={() => window.open('/gamification-levels', '_blank')}
                >
                    <Map className="w-4 h-4" />
                    <span className="text-xs font-bold">Neural Map</span>
                </Button>}
            </div>

            {/* Dual Timer Display */}
            <div className="max-xl:order-3 max-xl:w-full xl:absolute xl:left-1/2 xl:-translate-x-1/2 flex flex-col items-center gap-1">
                <div className="flex items-center gap-6">
                    {/* Phase Timer (Focus/Break) */}
                    <div className="flex flex-col items-center">
                        <div className={cn("text-3xl font-black font-mono tracking-tighter transition-colors", isBreak ? "text-blue-400" : "text-purple-400")}>
                            {formatTime(blockTimeLeft)}
                        </div>
                        <div className="text-[8px] uppercase tracking-[0.2em] font-black text-foreground/20">Phase Time</div>
                    </div>

                    <div className="w-px h-8 bg-white/5" />

                    {/* Total Session Timer */}
                    <div className="flex flex-col items-center">
                        <div className="text-xl font-black font-mono tracking-tighter text-foreground/40">
                            {formatTime(totalSessionTime)}
                        </div>
                        <div className="text-[8px] uppercase tracking-[0.2em] font-black text-foreground/20">Total Work</div>
                    </div>

                    {!lockRunning && <Button 
                        size="icon" 
                        variant="ghost" 
                        className="w-10 h-10 bg-white/5 border border-border rounded-xl ml-2"
                        onClick={() => setIsActive(!isActive)}
                    >
                        {isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </Button>}
                </div>
                {isActive && !isBreak && (
                    <div className="max-xl:hidden flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-emerald-400 animate-pulse">
                        <Zap className="w-2.5 h-2.5 fill-emerald-400" /> Neural Lock Engaged
                    </div>
                )}
            </div>

            <div className="max-xl:contents xl:flex items-center gap-3">
                <div className="max-xl:order-4 max-xl:w-full flex bg-white/5 p-1 rounded-2xl border border-border/50 xl:mr-4">
                    {[
                        { id: 'content', icon: BookOpen, label: 'Material' },
                        { id: 'mindmap', icon: Brain, label: 'Mind map' },
                        { id: 'flashcards', icon: Layout, label: 'Flash cards' },
                        { id: 'quiz', icon: CheckCircle, label: 'Quiz' },
                        { id: 'feynman', icon: Lightbulb, label: 'Explain it' },
                        { id: 'notes', icon: MessageSquare, label: 'Notes' },
                        // ZED sits beside the material on a wide screen, and has its own tab on a small one
                        { id: 'zed', icon: Sparkles, label: 'ZED Focus Assist' }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => { setActiveTool(tab.id as any); window.scrollTo(0, 0); }}
                            aria-label={tab.label}
                            className={cn(
                                "p-2 max-xl:py-3 max-xl:flex-1 max-xl:grid max-xl:place-items-center rounded-xl transition-all",
                                tab.id === "zed" && "xl:hidden",
                                activeTool === tab.id ? "bg-purple-600 text-white shadow-lg" : "text-foreground/30 hover:text-foreground/60"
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
                    {examReady ? "Take the exam" : "End Session"}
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
                        <button onClick={openExit} className="absolute top-6 right-6 p-2 text-sm font-bold text-foreground/60 hover:text-foreground underline underline-offset-4">
                            Emergency exit
                        </button>
                    )}
                    {isGeneratingQuiz ? (
                        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
                            <div className="w-24 h-24 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-8" />
                            <h2 className="text-3xl font-black text-white mb-2 tracking-tighter italic uppercase">Analyzing Concepts</h2>
                            <p className="text-zinc-500 max-w-sm font-medium">
                                ZED is scanning your study material to generate critical validation questions...
                            </p>
                        </div>
                    ) : (
                        <QuizValidation 
                            quiz={quizData}
                            subject={session?.subject || "Subject"}
                            onComplete={(score: number) => completeSession(score)}
                            onRetry={() => {
                                setIsQuizActive(false);
                                toast.info("Locking session back in. Review material well.");
                            }}
                        />
                    )}
                </motion.div>
            )}
        </AnimatePresence>

        {/* Start Celebration */}
        <OctopusCelebration 
            show={showStartCelebration} 
            title="SESSION INITIATED!"
            subtitle="The Octopus is ready. Synchronizing neural pathways for maximum focus."
        />

        {/* Level Completion Celebration Overlay */}
        <OctopusCelebration 
            show={showCelebration}
            onClose={() => setShowCelebration(false)}
            title="LEVEL COMPLETE!"
            subtitle="The Octopus is impressed. Your mastery over this concept is complete."
            buttonText="CONTINUE ASCENSION"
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
                    <span className="text-[10px] font-black uppercase tracking-widest text-white">Focus Locked</span>
                </div>
                <div className="w-px h-3 bg-white/20" />
                <div className="flex items-center gap-2 text-[10px] text-white/70 font-bold">
                    <AlertCircle className="w-3 h-3" /> Distractions: {distractions}
                </div>
                <button 
                    onClick={() => setIsExceptionAsking(true)}
                    className="xl:ml-2 text-[9px] font-black text-white bg-white/10 hover:bg-white/20 px-2 py-1 max-xl:px-3 max-xl:py-2.5 rounded-lg transition-colors border border-border"
                >
                    REQUEST ACCESS
                </button>
                <button 
                    onClick={openExit}
                    className="text-[9px] font-black text-white bg-white/10 hover:bg-white/20 px-2 py-1 max-xl:px-3 max-xl:py-2.5 rounded-lg transition-colors border border-border"
                >
                    EMERGENCY EXIT
                </button>
            </motion.div>
        )}

        {/* Temporary Access Overlay */}
        {exceptionTimeLeft > 0 && (
            <div className="fixed bottom-3 xl:bottom-auto xl:top-24 left-1/2 -translate-x-1/2 z-[100] max-xl:w-max max-w-[95vw] px-6 py-3 bg-amber-500 rounded-full shadow-xl flex items-center gap-4">
                <Clock className="w-4 h-4 text-white animate-spin-slow" />
                <span className="text-sm font-black text-white italic tracking-tight">TEMPORARY ACCESS GRANTED: {formatTime(exceptionTimeLeft)}</span>
            </div>
        )}

        <main className={cn("flex-1 flex flex-col xl:flex-row overflow-hidden", (lockEngaged || exceptionTimeLeft > 0) && "max-xl:pb-28")}>
            {/* Left: Content Area */}
            <div className={cn("flex-1 overflow-y-auto px-4 py-8 sm:p-8 xl:p-12 scrollbar-hide", activeTool === "zed" && "max-xl:hidden")}>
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
                                <h1 className="text-3xl xl:text-4xl font-black tracking-tight wrap-anywhere">{session?.subject}</h1>
                                <div className="flex items-center gap-4 text-sm text-foreground/40 pb-8 border-b border-border/50">
                                    <span className="bg-purple-500/10 text-purple-400 px-3 py-1 rounded-full font-bold">12 Topics</span>
                                    <span>2.4k Words Analyzed</span>
                                </div>
                            </div>

                            <div className="space-y-12">
                                <section className="space-y-6">
                                    <h2 className="text-2xl font-bold flex items-center gap-3">
                                        <div className="w-1.5 h-6 bg-purple-500 rounded-full" />
                                        Fundamentals
                                    </h2>
                                    {session?.material?.content ? (
                                        <p className="text-base xl:text-lg leading-relaxed text-foreground/70 font-medium whitespace-pre-wrap wrap-anywhere">
                                            {session.material.content}
                                        </p>
                                    ) : topicExpandedContent ? (
                                        <p className="text-base xl:text-lg leading-relaxed text-foreground/70 font-medium whitespace-pre-wrap wrap-anywhere">
                                            {topicExpandedContent}
                                        </p>
                                    ) : (
                                        <div className="bg-white/5 border border-border/50 rounded-2xl px-4 py-8 sm:p-8 text-center space-y-6 mt-4">
                                            <div className="w-16 h-16 bg-purple-500/10 text-purple-400 rounded-2xl flex items-center justify-center mx-auto">
                                                <Brain className="w-8 h-8" />
                                            </div>
                                            <h3 className="text-2xl font-black">No Material Uploaded</h3>
                                            <p className="text-foreground/40 font-medium max-w-sm mx-auto">
                                                Enter keywords or a concept to search our knowledge base. ZED AI will retrieve and build focus material for you.
                                            </p>
                                            <div className="flex items-center gap-4 max-w-md mx-auto relative group mt-4">
                                                <input
                                                    value={searchKeyword}
                                                    onChange={(e) => setSearchKeyword(e.target.value)}
                                                    onKeyDown={(e) => e.key === 'Enter' && handleExpandTopic()}
                                                    placeholder="e.g. Action Potential, World War II..."
                                                    className="w-full bg-background border border-border rounded-xl py-4 pl-6 pr-32 focus:outline-none focus:border-purple-500/50 transition-all font-medium"
                                                />
                                                <Button 
                                                    onClick={handleExpandTopic} 
                                                    disabled={isExpanding}
                                                    className="absolute right-2 top-1/2 -translate-y-1/2 h-10 rounded-lg bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-500/20"
                                                >
                                                    {isExpanding ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
                                                    Search
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </section>
                            </div>
                        </motion.div>
                    )}

                    {activeTool === 'mindmap' && (
                        <motion.div 
                            key="mindmap"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="h-full flex flex-col items-center justify-center relative"
                        >
                            <div className="text-center mb-6 xl:mb-12">
                                <h2 className="text-2xl xl:text-3xl font-black mb-2 flex items-center justify-center gap-3">
                                    <Brain className="w-8 h-8 text-purple-400" /> Neural Concept Map
                                </h2>
                                <p className="text-foreground/40 font-medium">Visualizing relationships in: {session?.subject}</p>
                            </div>
                            
                            <div className="relative w-full max-w-3xl md:aspect-[16/9] max-md:min-h-60 bg-card/20 backdrop-blur-md border border-border rounded-[2rem] md:rounded-[3rem] p-4 md:p-8 flex max-md:flex-col max-md:gap-3 items-center justify-center overflow-hidden">
                                {isGeneratingMindmap ? (
                                    <div className="flex flex-col items-center justify-center text-center">
                                       <Loader2 className="w-12 h-12 animate-spin text-purple-500 mb-4" />
                                       <span className="text-purple-400 font-bold animate-pulse">Mapping concepts...</span>
                                    </div>
                                ) : (
                                  <>
                                    <svg className="max-md:hidden absolute inset-0 w-full h-full pointer-events-none opacity-20">
                                        {mindmapNodes.map((_, i) => (
                                           <path key={i} d={`M 50% 50% L ${i % 2 === 0 ? '20%' : '80%'} ${i < 2 ? '20%' : '80%'}`} stroke="currentColor" strokeWidth="2" fill="none" />
                                        ))}
                                    </svg>
                                    
                                    <div className="md:absolute z-10 p-4 md:p-6 bg-purple-600 rounded-3xl text-white font-black text-lg md:text-xl shadow-[0_0_30px_rgba(168,85,247,0.4)] text-center md:max-w-[200px] border border-white/20">
                                        {session?.subject || "Core Topic"}
                                    </div>
                                    
                                    {mindmapNodes.map((node, i) => (
                                        <motion.div 
                                            key={i}
                                            initial={{ opacity: 0, scale: 0 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            transition={{ delay: i * 0.1, type: 'spring' }}
                                            style={{ 
                                              top: i < 2 ? '15%' : 'auto', 
                                              bottom: i >= 2 ? '15%' : 'auto', 
                                              left: i % 2 === 0 ? '15%' : 'auto', 
                                              right: i % 2 !== 0 ? '15%' : 'auto'
                                            }}
                                            className="md:absolute max-md:w-full p-4 bg-white/5 hover:bg-white/10 border border-border hover:border-purple-400/50 rounded-2xl text-sm transition-all shadow-xl group md:max-w-[180px] text-center"
                                        >
                                            <div className="font-bold mb-1 text-purple-400">{node.title}</div>
                                            <div className="text-xs md:text-[10px] text-foreground/50 leading-relaxed font-medium md:line-clamp-3">{node.description}</div>
                                        </motion.div>
                                    ))}
                                  </>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {activeTool === 'flashcards' && (
                        <motion.div 
                            key="flashcards"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="h-full flex flex-col items-center justify-center gap-8"
                        >
                            <div
                                onClick={() => setTurnedFlashcardIdx(turnedFlashcardIdx === currentFlashcardIdx ? null : currentFlashcardIdx)}
                                className="w-full max-w-lg aspect-square sm:aspect-[4/3] relative perspective-1000 group cursor-pointer"
                            >
                               {isGeneratingFlashcards ? (
                                    <div className="w-full h-full p-12 bg-card/40 backdrop-blur-xl border border-border rounded-[3rem] shadow-2xl flex flex-col items-center justify-center text-center">
                                       <Loader2 className="w-12 h-12 animate-spin text-purple-500 mb-4" />
                                       <span className="text-purple-400 font-bold animate-pulse">Forging memory links...</span>
                                    </div>
                               ) : flashcardsItems.length > 0 ? (
                                <div className={cn(
                                    // No backdrop blur here: it flattens the card, and the back never shows
                                    "w-full h-full p-12 bg-card/40 border border-border rounded-[3rem] shadow-2xl flex flex-col items-center justify-center text-center transition-all duration-700 group-hover:[transform:rotateY(180deg)] [transform-style:preserve-3d]",
                                    turnedFlashcardIdx === currentFlashcardIdx && "[@media(hover:none)]:[transform:rotateY(180deg)]"
                                )}>
                                    {/* Front */}
                                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 sm:p-12 [backface-visibility:hidden]">
                                        <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center text-purple-400 mb-6">
                                            <Sparkles className="w-5 h-5" />
                                        </div>
                                        <h3 className="text-xl sm:text-2xl font-bold leading-tight">{flashcardsItems[currentFlashcardIdx]?.front || "Question"}</h3>
                                        <p className="mt-8 text-xs font-bold uppercase tracking-widest text-foreground/20">
                                            <span className="[@media(hover:none)]:hidden">Hover to Reveal</span>
                                            <span className="hidden [@media(hover:none)]:inline">Tap to Reveal</span>
                                        </p>
                                    </div>
                                    {/* Back */}
                                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 sm:p-12 [backface-visibility:hidden] [transform:rotateY(180deg)] bg-purple-600/5 rounded-[3rem]">
                                        <p className="text-lg sm:text-xl font-medium leading-relaxed text-purple-400">
                                            {flashcardsItems[currentFlashcardIdx]?.back || "Answer"}
                                        </p>
                                    </div>
                                </div>
                               ) : (
                                  <div className="w-full h-full p-12 bg-card/40 backdrop-blur-xl border border-border rounded-[3rem] shadow-2xl flex flex-col items-center justify-center text-center">
                                       <span className="text-foreground/40 font-bold">No flashcards available</span>
                                  </div>
                               )}
                            </div>
                            <div className="flex items-center gap-4">
                                <Button 
                                   onClick={() => setCurrentFlashcardIdx(prev => Math.max(0, prev - 1))}
                                   disabled={currentFlashcardIdx === 0 || isGeneratingFlashcards || flashcardsItems.length === 0}
                                   variant="outline" 
                                   className="h-14 w-14 rounded-full border-border/50 bg-white/5">
                                   <RotateCcw className="w-5 h-5 -scale-x-100" />
                                </Button>
                                
                                <div className="text-xs font-bold text-foreground/40 px-4">
                                  {flashcardsItems.length > 0 ? `${currentFlashcardIdx + 1} / ${flashcardsItems.length}` : '0 / 0'}
                                </div>

                                <Button 
                                   onClick={() => setCurrentFlashcardIdx(prev => Math.min(flashcardsItems.length - 1, prev + 1))}
                                   disabled={currentFlashcardIdx === flashcardsItems.length - 1 || isGeneratingFlashcards || flashcardsItems.length === 0}
                                   className="h-14 px-8 rounded-full bg-purple-600 hover:bg-purple-700 shadow-xl shadow-purple-500/20">
                                   Next Card
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {activeTool === 'feynman' && (
                        <motion.div 
                            key="feynman"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="max-w-3xl mx-auto h-full flex flex-col justify-center gap-8"
                        >
                            <div className="text-center space-y-4">
                                <div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl mx-auto flex items-center justify-center text-white shadow-xl shadow-amber-500/20">
                                    <Lightbulb className="w-8 h-8" />
                                </div>
                                <h1 className="text-3xl xl:text-4xl font-black">Explain to a Child</h1>
                                <p className="text-foreground/40 text-lg">Type a simple explanation of what you just learned. ZED AI will grade your clarity.</p>
                            </div>
                            <textarea 
                                className="w-full h-64 bg-white/5 border border-border rounded-[2rem] p-5 sm:p-8 text-lg focus:outline-none focus:border-purple-500/50 transition-all placeholder:text-foreground/10"
                                placeholder="Once upon a time, there was this concept called..."
                            />
                            <Button className="h-16 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-lg shadow-xl shadow-amber-500/10">Analyze Clarity</Button>
                        </motion.div>
                    )}

                    {activeTool === 'notes' && (
                        <motion.div 
                            key="notes"
                            className="max-w-4xl mx-auto h-full"
                        >
                            <div className="flex items-center justify-between mb-8">
                                <h2 className="text-2xl font-bold">Personal Insights</h2>
                                <Button variant="ghost" className="text-foreground/30 hover:text-foreground">Save as PDF</Button>
                            </div>
                            <textarea 
                                className="w-full h-[50dvh] xl:h-[600px] bg-transparent border-none text-lg xl:text-xl leading-relaxed focus:outline-none resize-none scrollbar-hide"
                                placeholder="Begin typing your mental uplink..."
                            />
                        </motion.div>
                    )}

                    {activeTool === 'quiz' && (
                        <motion.div 
                            key="quiz"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="max-w-2xl mx-auto space-y-8"
                        >
                            <div className="space-y-4 text-center">
                                <h2 className="text-3xl font-black">Knowledge Check</h2>
                                <p className="text-foreground/40 font-medium">Topic: Core Fundamentals - {session?.subject}</p>
                            </div>

                            <div className="bg-card/40 backdrop-blur-xl border border-border rounded-[2rem] overflow-hidden shadow-2xl">
                                <div className="p-5 sm:p-10 border-b border-border/50 bg-white/5">
                                    <h3 className="text-xl font-bold leading-tight">Which of the following best describes the 'Spaced Repetition' technique?</h3>
                                </div>
                                <div className="p-4 sm:p-8 space-y-3">
                                    {[
                                        "Studying for 10 hours straight before an exam.",
                                        "Reviewing content at increasing intervals over time.",
                                        "Explaining a topic to a child using simple terms.",
                                        "Drawing a visual map of all related concepts."
                                    ].map((opt, i) => (
                                        <button 
                                            key={i}
                                            className="w-full text-left p-4 sm:p-5 rounded-2xl bg-white/5 border border-border/50 hover:border-purple-500/40 hover:bg-purple-500/10 transition-all font-medium text-foreground/70 group"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className="w-8 h-8 shrink-0 rounded-lg bg-white/5 flex items-center justify-center text-xs font-black group-hover:bg-purple-500 group-hover:text-white">{String.fromCharCode(65 + i)}</div>
                                                {opt}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="flex justify-between items-center text-xs font-bold uppercase tracking-widest text-foreground/20 px-4">
                                <span>Question 1 of 10</span>
                                <span className="text-purple-400">Current Score: 0/100</span>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Right: AI Panel */}
            <aside className={cn("xl:w-[400px] xl:border-l border-border/50 bg-background/50 backdrop-blur-xl flex flex-col max-xl:flex-1", activeTool !== "zed" && "max-xl:hidden")}>
                <div className="p-4 xl:p-6 border-b border-border/50 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-purple-500 flex items-center justify-center text-white">
                        <Sparkles className="w-4 h-4" />
                    </div>
                    <h3 className="font-bold text-sm">ZED Focus Assist</h3>
                </div>
                
                <div className="flex-1 p-4 xl:p-6 overflow-y-auto space-y-4">
                    {chatMessages.map((m, i) => (
                        <div key={i} className={cn(
                            "p-4 rounded-2xl text-xs leading-relaxed",
                            m.role === 'ai' ? "bg-white/5 border border-border/50 text-foreground/70" : "bg-purple-600 ml-auto max-w-[80%] text-white"
                        )}>
                            {m.content}
                        </div>
                    ))}
                </div>

                <div className="p-4 xl:p-6 border-t border-border/50">
                    <div className="relative group">
                        <input 
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                            placeholder="Request context..."
                            className="w-full bg-white/5 border border-border rounded-xl py-4 pl-6 pr-12 text-xs focus:outline-none focus:border-purple-500/50 transition-all font-medium"
                        />
                        <button 
                            onClick={handleSendMessage}
                            disabled={chatMutation.isPending}
                            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-purple-500/20 active:scale-95 transition-transform disabled:opacity-50"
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
                    className="fixed inset-0 z-[100] bg-[#09090b] flex flex-col items-center md:justify-center p-4 md:p-6 max-md:overflow-y-auto text-center select-none"
                    style={{ backgroundImage: 'radial-gradient(circle at center, rgba(168, 85, 247, 0.1) 0%, transparent 70%)' }}
                >
                    <div className="max-md:w-full max-md:py-4 md:absolute top-10 left-10 right-10 flex max-md:flex-col items-center justify-between gap-2 text-indigo-400 font-black tracking-wide md:tracking-widest text-xs md:text-sm uppercase">
                        <span>BREAK MODE ACTIVE</span>
                        <div className="flex items-center gap-2">
                           <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
                           <span className="text-emerald-400">DISTRACTION LOCK SUSPENDED - BROWSE FREELY</span>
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
                                    alt="Sleeping Octopus" 
                                    className="w-44 h-44 md:w-64 md:h-64 object-contain mb-4 md:mb-8 filter drop-shadow-[0_0_30px_rgba(168,85,247,0.4)]"
                                    onError={(e) => {
                                        (e.target as any).src = "https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Zzz.png";
                                    }}
                                />

                                <h2 className="text-3xl md:text-5xl font-black mb-4 tracking-tighter text-white">Neural Rest Phase</h2>
                                <p className="text-foreground/40 md:text-lg mb-6 md:mb-8 font-bold tracking-wide md:tracking-widest">
                                    Your cognitive load is high. The Octopus commands you to rest.
                                </p>

                                <div className="text-[80px] md:text-[120px] leading-none font-black font-mono tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-indigo-400 to-purple-600 mb-8 md:mb-12 drop-shadow-[0_0_50px_rgba(99,102,241,0.5)]">
                                    {formatTime(blockTimeLeft)}
                                </div>
                                
                                <div className="flex flex-wrap justify-center gap-3 md:gap-6 z-20">
                                    <Button 
                                        onClick={() => setIsMinigameActive(true)}
                                        className="h-16 px-8 rounded-[2rem] bg-indigo-600 hover:bg-indigo-500 text-white font-black text-lg transition-all hover:scale-105 shadow-[0_0_40px_rgba(79,70,229,0.3)]"
                                    >
                                        <Gamepad2 className="w-6 h-6 mr-3" />
                                        PLAY BREAK MINIGAME
                                    </Button>
                                    <Button 
                                        onClick={() => setBlockTimeLeft(0)} 
                                        variant="outline" 
                                        className="h-16 px-8 rounded-[2rem] border-white/10 bg-white/5 text-white/50 hover:text-white hover:bg-white/10 font-bold transition-all"
                                    >
                                        Skip Break
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <div className="w-full">
                                <div className="flex max-md:flex-col items-center justify-between gap-4 mb-6 md:mb-12">
                                    <div className="text-center md:text-left">
                                        <h3 className="max-md:justify-center text-2xl md:text-3xl font-black flex items-center gap-3 text-indigo-400 uppercase tracking-tighter">
                                            <Gamepad2 className="w-8 h-8" /> 
                                            {activeBreakGame === 'memory' && "Cognitive Memory Match"}
                                            {activeBreakGame === 'clicker' && "Dopamine Octo-Clicker"}
                                            {activeBreakGame === 'rhythm' && "Neural Rhythm Sync"}
                                        </h3>
                                        <p className="text-foreground/40 md:text-lg font-bold">
                                            {activeBreakGame === 'memory' && `Pairs Matched: ${matchedPairs.length / 2} / 4`}
                                            {activeBreakGame === 'clicker' && `Target Hits: ${clickerScore}`}
                                            {activeBreakGame === 'rhythm' && "Tap when rings align!"}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <Button 
                                            onClick={nextBreakGame}
                                            className="h-12 px-6 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-black uppercase tracking-widest gap-2"
                                        >
                                            <RotateCcw className="w-4 h-4" /> Next Game
                                        </Button>
                                        <div className="text-4xl md:text-6xl font-black font-mono tracking-tighter text-white/50 drop-shadow-xl">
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
                                                        "aspect-square rounded-3xl border-2 transition-all duration-500 flex items-center justify-center font-black text-sm uppercase tracking-tighter p-4 break-words",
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
                                                        toast.success("SYNC OK", { duration: 500 });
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
                                        className="text-foreground/40 hover:text-white hover:bg-white/10 rounded-xl"
                                    >
                                        Back to Resting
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
                            className="absolute text-5xl font-black text-purple-500/20 z-0 select-none pointer-events-none"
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
                        <h2 className="text-3xl sm:text-4xl font-black mb-2 tracking-tight uppercase">Session Locked</h2>
                        <p className="text-foreground/40 mb-10 font-medium">Neural pathways reinforced successfully.</p>
                        
                        <div className="grid grid-cols-2 gap-4 mb-8">
                            <div className="p-4 sm:p-6 bg-white/5 rounded-2xl border border-border/50">
                                <div className="text-3xl font-black text-purple-400">
                                    +{Math.max(0, (Math.round(totalSessionTime / 60) * 10) - (distractions * 15))}
                                </div>
                                <div className="text-[10px] uppercase tracking-widest font-black text-foreground/20">XP Gained</div>
                            </div>
                            <div className="p-4 sm:p-6 bg-white/5 rounded-2xl border border-border/50">
                                <div className={cn("text-3xl font-black", distractions > 0 ? "text-red-400" : "text-emerald-400")}>
                                    {distractions}
                                </div>
                                <div className="text-[10px] uppercase tracking-widest font-black text-foreground/20">Distractions</div>
                            </div>
                        </div>

                        {distractions > 0 && (
                            <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl">
                                <p className="text-xs text-red-400 font-bold">Neural instability detected. XP penalized for focus violations.</p>
                            </div>
                        )}

                        <Button 
                            onClick={() => window.location.href = '/dashboard'}
                            className="w-full h-16 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-lg shadow-xl shadow-purple-500/20"
                        >
                            Return to Command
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
                                className="text-purple-400 font-black tracking-[0.25em] sm:tracking-[0.5em] uppercase text-xs"
                             >
                                Neural Link Synchronized
                            </motion.p>
                            <motion.h2 
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 1.8 }}
                                className="text-4xl sm:text-5xl px-4 font-black tracking-tighter max-w-lg leading-[0.9]"
                            >
                                Focus Kicks In... <br/>
                                <span className="text-indigo-400">the Moment You're</span> <br/>
                                <span className="bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">LOCKEDIN</span>
                            </motion.h2>
                        </div>
                    </div>

                    {/* Scanner Effect */}
                    <motion.div 
                        initial={{ top: "-10%" }}
                        animate={{ top: "110%" }}
                        transition={{ duration: 2.0, ease: "easeInOut", repeat: 2 }}
                        className="absolute left-0 w-full h-2 bg-gradient-to-r from-transparent via-purple-500 to-transparent shadow-[0_0_30px_rgba(168,85,247,0.8)] z-20"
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
                                <h3 className="text-xl font-bold">Emergency Access</h3>
                            </div>
                            <Button variant="ghost" className="rounded-full w-8 h-8 p-0" onClick={() => setIsExceptionAsking(false)}>
                                <X className="w-4 h-4" />
                            </Button>
                        </div>
                        
                        <p className="text-sm text-foreground/40 leading-relaxed">
                            Requesting temporary access will freeze your study timers and unlock the browser for <strong className="text-amber-500">7 minutes</strong>. ZED AI will evaluate your reason. In a real emergency, close this and use Emergency exit, which needs no approval.
                        </p>

                        <div className="space-y-4">
                            <textarea 
                                id="exception-reason"
                                className="w-full h-32 bg-white/5 border border-border rounded-2xl p-4 text-xs focus:outline-none focus:border-amber-500/50 transition-all"
                                placeholder="Why do you need to break focus?"
                            />
                            <Button 
                                disabled={chatMutation.isPending}
                                className="w-full h-14 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-lg shadow-amber-500/20"
                                onClick={() => {
                                    const val = (document.getElementById('exception-reason') as HTMLTextAreaElement).value;
                                    handleExceptionSubmit(val);
                                }}
                            >
                                {chatMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit Request"}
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
          <h2 className="text-3xl font-black text-red-500 mb-4">CRASHED</h2>
          <Button onClick={() => setGameOver(false)} className="bg-purple-600">Restart</Button>
        </div>
      )}
      <div className="text-xl font-black text-purple-400">SCORE: {score}</div>
    </div>
  );
}

function Dodge3DGame({ onScore }: { onScore: (s: number) => void }) {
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
    <div className="w-full h-full relative overflow-hidden flex items-center justify-center bg-[#050505]">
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
      <div className="absolute top-5 left-5 sm:top-8 sm:left-8 text-lg sm:text-2xl font-black text-white/50 tracking-tighter">
        NEURAL SPEED: {score}m
      </div>

      <div className="absolute bottom-4 z-[60]">
        <TouchArrows keys={["ArrowLeft", "ArrowRight"]} onPress={steer} />
      </div>

      {gameOver && (
        <div className="absolute inset-0 z-[100] flex flex-col items-center justify-center bg-black/90 backdrop-blur-sm">
          <h2 className="text-3xl sm:text-6xl font-black text-red-500 mb-8 italic tracking-tighter">CONNECTION LOST</h2>
          <Button 
            onClick={() => {
              setGameOver(false);
              setObstacles([]);
              setScore(0);
            }} 
            className="h-14 sm:h-16 px-6 sm:px-12 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-black sm:text-xl"
          >
            RE-ESTABLISH LINK
          </Button>
        </div>
      )}
    </div>
  );
}

