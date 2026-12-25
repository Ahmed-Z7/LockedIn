import { useEffect, useRef, useState, type ReactNode } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { Download, Lightbulb, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { QuizValidation } from "@/components/QuizValidation";
import { trpc } from "@/lib/trpc";
import { FlashCardStudy } from "./FlashCardStudy";
import { MindmapView } from "./MindmapView";

/** A session in the student's schedule, or id 0 with the text they are reading in a group session. */
type Props = { sessionId: number; subject: string; content?: string };

const errorText = (error: { message: string } | null) =>
  error && (/JSON|fetch/i.test(error.message) ? "Couldn't reach the server. Check your internet and try again." : error.message);

const useSaved = (sessionId: number) =>
  trpc.studyTools.getSaved.useQuery({ sessionId }, { staleTime: Infinity });

function Waiting({ text }: { text: string }) {
  return (
    <div className="py-20 flex flex-col items-center gap-4 text-center" role="status">
      <Loader2 className="w-10 h-10 animate-spin text-purple-500" />
      <p className="font-bold text-foreground/70">{text}</p>
      <p className="text-sm text-foreground/50">This usually takes a few seconds.</p>
    </div>
  );
}

function Failed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="py-16 flex flex-col items-center gap-5 text-center" role="alert">
      <p className="max-w-sm text-foreground/70">{message}</p>
      <Button onClick={onRetry} className="h-12 px-6 rounded-xl bg-purple-600 hover:bg-purple-700 text-white">
        <RefreshCw className="w-4 h-4" /> Try again
      </Button>
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="w-full max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-black">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const Again = ({ onClick }: { onClick: () => void }) => (
  <Button variant="outline" onClick={onClick} className="rounded-xl"><RefreshCw className="w-4 h-4" /> Make new ones</Button>
);

/** Starts making something the first time its panel opens, unless it is saved or already on its way. */
function useMakeOnce(isMissing: boolean, isMaking: boolean, make: () => void) {
  const asked = useRef(false);
  useEffect(() => {
    if (!isMissing || isMaking || asked.current) return;
    asked.current = true;
    make();
  }, [isMissing, isMaking]);
}

export function CardsPanel({ sessionId, content }: Props) {
  const utils = trpc.useUtils();
  const saved = useSaved(sessionId);
  const make = trpc.studyTools.makeCards.useMutation({
    onSuccess: deck => {
      utils.studyTools.getSaved.setData({ sessionId }, old => old && { ...old, deck: deck as typeof old.deck });
      utils.flashCards.invalidate();
    },
  });
  const isMaking = useIsMutating({ mutationKey: [["studyTools", "makeCards"]] }) > 0;
  const start = () => make.mutate({ sessionId, content });
  const deck = saved.data?.deck;
  useMakeOnce(saved.isSuccess && !deck, isMaking, start);

  const failure = errorText(make.error ?? saved.error);
  return (
    <Panel title="Flash cards" action={deck && !isMaking && <Again onClick={start} />}>
      {isMaking ? <Waiting text="Making your flash cards..." />
        : failure && !deck ? <Failed message={failure} onRetry={saved.error ? () => saved.refetch() : start} />
        : deck ? <FlashCardStudy cards={deck.cards} />
        : <Waiting text="Opening your flash cards..." />}
      {failure && deck && !isMaking && <p role="alert" className="text-center text-sm text-rose-500">{failure}</p>}
    </Panel>
  );
}

export function MindmapPanel({ sessionId, subject, content }: Props) {
  const utils = trpc.useUtils();
  const saved = useSaved(sessionId);
  const make = trpc.studyTools.makeMindmap.useMutation({
    onSuccess: mindmap => utils.studyTools.getSaved.setData({ sessionId }, old => old && { ...old, mindmap }),
  });
  const isMaking = useIsMutating({ mutationKey: [["studyTools", "makeMindmap"]] }) > 0;
  const start = () => make.mutate({ sessionId, content });
  const map = saved.data?.mindmap;
  useMakeOnce(saved.isSuccess && !map, isMaking, start);

  const failure = errorText(make.error ?? saved.error);
  return (
    <Panel title="Mind map" action={map && !isMaking && (
      <Button variant="outline" onClick={start} className="rounded-xl"><RefreshCw className="w-4 h-4" /> Make a new one</Button>
    )}>
      {isMaking ? <Waiting text="Drawing your mind map..." />
        : failure && !map ? <Failed message={failure} onRetry={saved.error ? () => saved.refetch() : start} />
        : map ? <MindmapView map={map} title={map.title || subject} />
        : <Waiting text="Opening your mind map..." />}
      {failure && map && !isMaking && <p role="alert" className="text-center text-sm text-rose-500">{failure}</p>}
    </Panel>
  );
}

/** Practice only: it gives no XP and does not finish the session. */
export function QuizPanel({ sessionId, subject, content }: Props) {
  const [round, setRound] = useState(0);
  const make = trpc.studyTools.makeQuiz.useMutation({ onSuccess: () => setRound(n => n + 1) });
  const start = () => make.mutate({ sessionId, content, count: 5 });
  return (
    <Panel title="Practice quiz">
      {make.isPending ? <Waiting text="Writing your questions..." />
        : make.error ? <Failed message={errorText(make.error)!} onRetry={start} />
        : make.data ? <QuizValidation key={round} practice quiz={make.data.quiz} subject={subject} onComplete={() => make.reset()} onRetry={start} />
        : (
          <div className="py-12 text-center space-y-6">
            <p className="max-w-md mx-auto text-foreground/70">Try 5 questions about this part. It's only practice, so you can repeat it as often as you like.</p>
            <Button onClick={start} className="h-14 px-8 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold">Start the quiz</Button>
          </div>
        )}
    </Panel>
  );
}

/** What to learn in this part. The text of the file itself stays one press away. */
export function SummaryPanel({ sessionId, original }: { sessionId: number; original: string }) {
  const utils = trpc.useUtils();
  const [isOriginal, setIsOriginal] = useState(false);
  const saved = useSaved(sessionId);
  const make = trpc.studyTools.makeSummary.useMutation({
    onSuccess: summary => utils.studyTools.getSaved.setData({ sessionId }, old => old && { ...old, summary }),
  });
  const isMaking = useIsMutating({ mutationKey: [["studyTools", "makeSummary"]] }) > 0;
  const start = () => make.mutate({ sessionId });
  const summary = saved.data?.summary;
  useMakeOnce(saved.isSuccess && !summary, isMaking, start);

  const failure = errorText(make.error ?? saved.error);
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex p-1 rounded-xl bg-foreground/5 border border-border">
          {[false, true].map(value => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={isOriginal === value}
              onClick={() => setIsOriginal(value)}
              className={`min-h-10 px-4 rounded-lg text-sm font-bold ${isOriginal === value ? "bg-purple-600 text-white" : "text-foreground/60 hover:text-foreground"}`}
            >
              {value ? "Text from your file" : "Summary"}
            </button>
          ))}
        </div>
        {!isOriginal && summary && !isMaking && (
          <Button variant="outline" onClick={start} className="rounded-xl"><RefreshCw className="w-4 h-4" /> Write it again</Button>
        )}
      </div>

      {isOriginal ? (
        <p dir="auto" className="text-base xl:text-lg leading-relaxed text-foreground/70 whitespace-pre-wrap wrap-anywhere">{original}</p>
      ) : isMaking ? <Waiting text="Writing your summary..." />
        : failure && !summary ? <Failed message={failure} onRetry={saved.error ? () => saved.refetch() : start} />
        : !summary ? <Waiting text="Opening your summary..." />
        : (
          <div dir="auto" className="space-y-8 text-base xl:text-lg leading-relaxed">
            <p dir="auto" className="text-foreground/80">{summary.overview}</p>
            {summary.sections.map((section, i) => (
              <div key={i} dir="auto" className="space-y-3">
                <h2 className="text-xl xl:text-2xl font-bold">{section.heading}</h2>
                <ul className="list-disc ps-6 space-y-2 text-foreground/80 marker:text-purple-500">
                  {section.points.map((point, p) => <li key={p}>{point}</li>)}
                </ul>
              </div>
            ))}
            {summary.terms.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-xl xl:text-2xl font-bold">{/[\u0600-\u06FF]/.test(summary.overview) ? "كلمات مهمة" : "Key words"}</h2>
                <dl className="grid sm:grid-cols-2 gap-3">
                  {summary.terms.map((term, i) => (
                    <div key={i} dir="auto" className="p-4 rounded-2xl border border-border bg-card/40">
                      <dt className="font-bold text-purple-600 dark:text-purple-400">{term.term}</dt>
                      <dd className="text-base text-foreground/75">{term.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        )}
      {failure && summary && !isMaking && !isOriginal && <p role="alert" className="text-center text-sm text-rose-500">{failure}</p>}
    </section>
  );
}

type TextState = { text: string; setText: (text: string) => void };

export function ExplainPanel({ sessionId, content, text, setText }: Props & TextState) {
  const check = trpc.studyTools.checkExplanation.useMutation();
  const result = check.data;
  return (
    <section className="max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-3">
        <Lightbulb className="w-12 h-12 mx-auto text-purple-500" />
        <h2 className="text-2xl xl:text-3xl font-black">Explain it in simple words</h2>
        <p className="text-foreground/60">Write what you learned as if you were teaching a child. The AI tells you what is clear and what is missing.</p>
      </div>
      <textarea
        dir="auto"
        value={text}
        onChange={e => setText(e.target.value)}
        maxLength={8000}
        aria-label="Your explanation"
        placeholder="This topic is about..."
        className="w-full h-56 bg-foreground/5 border border-border rounded-2xl p-5 text-lg focus:outline-none focus:border-purple-500/60"
      />
      <Button
        onClick={() => check.mutate({ sessionId, content, explanation: text })}
        disabled={check.isPending || text.trim().length < 20}
        className="w-full h-14 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-lg"
      >
        {check.isPending ? <><Loader2 className="w-5 h-5 animate-spin" /> Checking...</> : "Check my explanation"}
      </Button>
      {check.error && <p role="alert" className="text-center text-rose-500">{errorText(check.error)}</p>}
      {result && !check.isPending && (
        <div dir="auto" className="p-6 rounded-2xl border border-border bg-card/40 space-y-4" aria-live="polite">
          <p className="text-3xl font-black text-purple-600 dark:text-purple-400">{result.score}<span className="text-lg text-foreground/50"> / 100</span></p>
          {result.good && <p><strong>What is right: </strong>{result.good}</p>}
          {result.missing.length > 0 && (
            <div>
              <strong>What to add or fix:</strong>
              <ul className="list-disc ps-6 mt-1 space-y-1">{result.missing.map((point, i) => <li key={i}>{point}</li>)}</ul>
            </div>
          )}
          {result.simpler && <p className="pt-4 border-t border-border"><strong>A simple way to say it: </strong>{result.simpler}</p>}
        </div>
      )}
    </section>
  );
}

const SAVE_AFTER_MS = 1200;

export function NotesPanel({ sessionId, subject }: Props) {
  const utils = trpc.useUtils();
  const saved = useSaved(sessionId);
  const [draft, setDraft] = useState<string | null>(null);
  const saveNotes = trpc.studyTools.saveNotes.useMutation({
    onError: () => toast.error("Your notes weren't saved. Check your internet and keep this page open."),
  });
  const notes = draft ?? saved.data?.notes ?? "";

  const waiting = useRef<{ timer: number; notes: string } | null>(null);
  const flush = () => {
    if (!waiting.current) return;
    clearTimeout(waiting.current.timer);
    if (sessionId) saveNotes.mutate({ sessionId, notes: waiting.current.notes });
    waiting.current = null;
  };
  const change = (value: string) => {
    setDraft(value);
    utils.studyTools.getSaved.setData({ sessionId }, old => old && { ...old, notes: value });
    clearTimeout(waiting.current?.timer);
    waiting.current = { notes: value, timer: window.setTimeout(flush, SAVE_AFTER_MS) };
  };
  // Switching to another tool before the timer runs must not lose the last words
  useEffect(() => flush, [sessionId]);

  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([`${subject}\n\n${notes}`], { type: "text/plain;charset=utf-8" }));
    link.download = `${subject.replace(/[\\/:*?"<>|]/g, " ").trim()} notes.txt`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const status = !sessionId ? "Not saved in group sessions. Download them before you leave."
    : saveNotes.error ? "Not saved"
    : saveNotes.isPending || waiting.current ? "Saving..."
    : notes ? "Saved" : "Saved as you write";
  if (saved.isLoading) return <Waiting text="Opening your notes..." />;
  return (
    <section className="max-w-4xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black">Your notes</h2>
          <p className="text-sm text-foreground/50" aria-live="polite">{status}</p>
        </div>
        <Button variant="outline" onClick={download} disabled={!notes.trim()} className="rounded-xl"><Download className="w-4 h-4" /> Download</Button>
      </div>
      <textarea
        dir="auto"
        value={notes}
        onChange={e => change(e.target.value)}
        maxLength={100_000}
        aria-label="Your notes"
        placeholder="Write your notes here..."
        className="w-full h-[55dvh] p-5 rounded-2xl bg-foreground/5 border border-border text-lg leading-relaxed resize-none focus:outline-none focus:border-purple-500/60"
      />
    </section>
  );
}
