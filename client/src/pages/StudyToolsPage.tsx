import { serverText } from "@/lib/serverText";
import { ArrowLeft, Brain, CheckCircle, Layers, Loader2, Play } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { CardsPanel, MindmapPanel, QuizPanel } from "@/components/study/StudyPanels";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { useLanguage, say } from "@/contexts/LanguageContext";

const TOOLS = [
  { id: "cards", label: () => say('Flash cards', 'كروت المراجعة'), icon: Layers, Panel: CardsPanel },
  { id: "mindmap", label: () => say('Mind map', 'خريطة ذهنية'), icon: Brain, Panel: MindmapPanel },
  { id: "quiz", label: () => say('Quiz', 'اختبار'), icon: CheckCircle, Panel: QuizPanel },
];

/** The study tools of one task, without starting a timed session. */
export default function StudyToolsPage() {
  const { say } = useLanguage();
  const [, params] = useRoute("/study-tools/:id/:tool");
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const sessionId = Number(params?.id) || 0;
  const { data: session, isLoading } = trpc.study.getSession.useQuery(
    { sessionId }, { enabled: isAuthenticated && sessionId > 0, retry: false }
  );
  const tool = TOOLS.find(t => t.id === params?.tool) ?? TOOLS[0];

  if (!isAuthenticated) return null;
  return (
    <div className="min-h-screen bg-background text-foreground pt-24 sm:pt-28 pb-16 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <Button variant="ghost" onClick={() => setLocation("/schedule")} className="-ms-3 rounded-xl">
          <ArrowLeft className="rtl:-scale-x-100 w-4 h-4" /> {say('Schedule', 'الجدول')}
        </Button>
        {isLoading ? (
          <Loader2 className="w-8 h-8 mx-auto animate-spin text-purple-500" />
        ) : !session ? (
          <p className="py-16 text-center text-foreground/75">{say('This task is not in your schedule now.', 'المهمة دي مابقتش في جدولك.')}</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 dir="auto" className="min-w-0 text-2xl sm:text-3xl font-extrabold wrap-anywhere">{serverText(session.subject)}</h1>
              <Button onClick={() => setLocation(`/study-session/${sessionId}`)} className="h-11 rounded-xl bg-purple-600 hover:bg-purple-700 text-white">
                <Play className="w-4 h-4 fill-current" /> {say('Start the session', 'ابدأ الجلسة')}
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-foreground/5 border border-border sm:max-w-lg">
              {TOOLS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-current={tool.id === id ? "page" : undefined}
                  onClick={() => setLocation(`/study-tools/${sessionId}/${id}`, { replace: true })}
                  className={cn("flex items-center justify-center gap-2 min-h-11 px-2 rounded-xl text-sm font-bold transition-colors", tool.id === id ? "bg-purple-600 text-white" : "text-foreground/75 hover:text-foreground")}
                >
                  <Icon className="w-4 h-4 max-sm:hidden" /> {label()}
                </button>
              ))}
            </div>
            <tool.Panel key={sessionId} sessionId={sessionId} subject={session.subject} />
          </>
        )}
      </div>
    </div>
  );
}
