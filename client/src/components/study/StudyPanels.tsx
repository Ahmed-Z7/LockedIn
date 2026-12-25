import { useEffect, useRef, useState, type ReactNode } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { Download, Lightbulb, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { QuizValidation } from "@/components/QuizValidation";
import { trpc } from "@/lib/trpc";
import { FlashCardStudy } from "./FlashCardStudy";
import { MindmapView } from "./MindmapView";
import { serverText } from "@/lib/serverText";
import { useLanguage, say } from "@/contexts/LanguageContext";

/** A session in the student's schedule, or id 0 with the text they are reading in a group session. */
type Props = { sessionId: number; subject: string; content?: string };

const errorText = (error: { message: string } | null) =>
  error && (/JSON|fetch/i.test(error.message) ? say("We can't connect. Check your internet and try again.", 'مش عارفين نوصل. اتأكد من النت وجرب تاني.') : serverText(error.message));

const useSaved = (sessionId: number) =>
  trpc.studyTools.getSaved.useQuery({ sessionId }, { staleTime: Infinity });

function Waiting({ text }: { text: string }) {
  const { say } = useLanguage();
  return (
    <div className="py-20 flex flex-col items-center gap-4 text-center" role="status">
      <Loader2 className="w-10 h-10 animate-spin text-purple-500" />
      <p className="font-bold text-foreground/70">{text}</p>
      <p className="text-sm text-foreground/70">{say('This usually takes a few seconds.', 'بتاخد كام ثانية بس.')}</p>
    </div>
  );
}

function Failed({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { say } = useLanguage();
  return (
    <div className="py-16 flex flex-col items-center gap-5 text-center" role="alert">
      <p className="max-w-sm text-foreground/70">{message}</p>
      <Button onClick={onRetry} className="h-12 px-6 rounded-xl bg-purple-600 hover:bg-purple-700 text-white">
        <RefreshCw className="w-4 h-4" /> {say('Try again', 'جرب تاني')}
      </Button>
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="w-full max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-extrabold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const Again = ({ onClick }: { onClick: () => void }) => {
  const { say } = useLanguage();
  return (
  <Button variant="outline" onClick={onClick} className="rounded-xl"><RefreshCw className="w-4 h-4" /> {say('Make new ones', 'اعمل غيرهم')}</Button>
);
};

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
  const { say } = useLanguage();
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
    <Panel title={say('Flash cards', 'كروت المراجعة')} action={deck && !isMaking && <Again onClick={start} />}>
      {isMaking ? <Waiting text={say('Making your flash cards...', 'بنعمل الكروت...')} />
        : failure && !deck ? <Failed message={failure} onRetry={saved.error ? () => saved.refetch() : start} />
        : deck ? <FlashCardStudy cards={deck.cards} />
        : <Waiting text={say('Opening your flash cards...', 'بنفتح الكروت...')} />}
      {failure && deck && !isMaking && <p role="alert" className="text-center text-sm text-rose-500">{failure}</p>}
    </Panel>
  );
}

export function MindmapPanel({ sessionId, subject, content }: Props) {
  const { say } = useLanguage();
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
    <Panel title={say('Mind map', 'خريطة ذهنية')} action={map && !isMaking && (
      <Button variant="outline" onClick={start} className="rounded-xl"><RefreshCw className="w-4 h-4" /> {say('Make a new one', 'اعمل واحدة جديدة')}</Button>
    )}>
      {isMaking ? <Waiting text={say('Drawing your mind map...', 'بنرسم الخريطة...')} />
        : failure && !map ? <Failed message={failure} onRetry={saved.error ? () => saved.refetch() : start} />
        : map ? <MindmapView map={map} title={map.title || subject} />
        : <Waiting text={say('Opening your mind map...', 'بنفتح الخريطة...')} />}
      {failure && map && !isMaking && <p role="alert" className="text-center text-sm text-rose-500">{failure}</p>}
    </Panel>
  );
}

/** Practice only: it gives no XP and does not finish the session. */
export function QuizPanel({ sessionId, subject, content }: Props) {
  const { say } = useLanguage();
  const [round, setRound] = useState(0);
  const make = trpc.studyTools.makeQuiz.useMutation({ onSuccess: () => setRound(n => n + 1) });
  const start = () => make.mutate({ sessionId, content, count: 5 });
  return (
    <Panel title={say('Practice quiz', 'اختبار تدريب')}>
      {make.isPending ? <Waiting text={say('Writing your questions...', 'بنكتب الأسئلة...')} />
        : make.error ? <Failed message={errorText(make.error)!} onRetry={start} />
        : make.data ? <QuizValidation key={round} practice quiz={make.data.quiz} subject={subject} onComplete={() => make.reset()} onRetry={start} />
        : (
          <div className="py-12 text-center space-y-6">
            <p className="max-w-md mx-auto text-foreground/70">{say('Try 5 questions about this part. It is only practice, so you can do it many times.', 'جرب 5 أسئلة على الجزء ده. ده تدريب بس، فعيده زي ما تحب.')}</p>
            <Button onClick={start} className="h-14 px-8 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold">{say('Start the quiz', 'ابدأ الاختبار')}</Button>
          </div>
        )}
    </Panel>
  );
}

/** What to learn in this part. The text of the file itself stays one press away. */
export function SummaryPanel({ sessionId, original }: { sessionId: number; original: string }) {
  const { say } = useLanguage();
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
              className={`min-h-10 px-4 rounded-lg text-sm font-bold ${isOriginal === value ? "bg-purple-600 text-white" : "text-foreground/75 hover:text-foreground"}`}
            >
              {value ? say('Text from your file', 'الكلام اللي في ملفك') : say('Summary', 'الملخص')}
            </button>
          ))}
        </div>
        {!isOriginal && summary && !isMaking && (
          <Button variant="outline" onClick={start} className="rounded-xl"><RefreshCw className="w-4 h-4" /> {say('Write it again', 'اكتبه تاني')}</Button>
        )}
      </div>

      {isOriginal ? (
        <p dir="auto" className="text-base xl:text-lg leading-relaxed text-foreground/70 whitespace-pre-wrap wrap-anywhere">{original}</p>
      ) : isMaking ? <Waiting text={say('Writing your summary...', 'بنكتب الملخص...')} />
        : failure && !summary ? <Failed message={failure} onRetry={saved.error ? () => saved.refetch() : start} />
        : !summary ? <Waiting text={say('Opening your summary...', 'بنفتح الملخص...')} />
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
  const { say } = useLanguage();
  const check = trpc.studyTools.checkExplanation.useMutation();
  const result = check.data;
  return (
    <section className="max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-3">
        <Lightbulb className="w-12 h-12 mx-auto text-purple-500" />
        <h2 className="text-2xl xl:text-3xl font-extrabold">{say('Explain it in simple words', 'اشرحها بكلام بسيط')}</h2>
        <p className="text-foreground/75">{say('Write what you learned, like you are teaching a child. The AI tells you what is clear and what is missing.', 'اكتب اللي اتعلمته كأنك بتشرح لطفل. الـAI هيقولك إيه الواضح وإيه الناقص.')}</p>
      </div>
      <textarea
        dir="auto"
        value={text}
        onChange={e => setText(e.target.value)}
        maxLength={8000}
        aria-label={say('Your explanation', 'شرحك')}
        placeholder={say('This topic is about...', 'الموضوع ده بيتكلم عن...')}
        className="w-full h-56 bg-foreground/5 border border-border rounded-2xl p-5 text-lg focus:outline-none focus:border-purple-500/60"
      />
      <Button
        onClick={() => check.mutate({ sessionId, content, explanation: text })}
        disabled={check.isPending || text.trim().length < 20}
        className="w-full h-14 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-lg"
      >
        {check.isPending ? <><Loader2 className="w-5 h-5 animate-spin" /> {say('Checking...', 'بنراجع...')}</> : say('Check my explanation', 'راجع شرحي')}
      </Button>
      {check.error && <p role="alert" className="text-center text-rose-500">{errorText(check.error)}</p>}
      {result && !check.isPending && (
        <div dir="auto" className="p-6 rounded-2xl border border-border bg-card/40 space-y-4" aria-live="polite">
          <p className="text-3xl font-extrabold text-purple-600 dark:text-purple-400">{result.score}<span className="text-lg text-foreground/70"> / 100</span></p>
          {result.good && <p><strong>{say('What is good:', 'الصح:')} </strong>{result.good}</p>}
          {result.missing.length > 0 && (
            <div>
              <strong>{say('What to add or fix:', 'اللي محتاج تزوده أو تصلحه:')}</strong>
              <ul className="list-disc ps-6 mt-1 space-y-1">{result.missing.map((point, i) => <li key={i}>{point}</li>)}</ul>
            </div>
          )}
          {result.simpler && <p className="pt-4 border-t border-border"><strong>{say('A simple way to say it:', 'طريقة أبسط تقولها بيها:')} </strong>{result.simpler}</p>}
        </div>
      )}
    </section>
  );
}

const SAVE_AFTER_MS = 1200;

export function NotesPanel({ sessionId, subject }: Props) {
  const { say } = useLanguage();
  const utils = trpc.useUtils();
  const saved = useSaved(sessionId);
  const [draft, setDraft] = useState<string | null>(null);
  const saveNotes = trpc.studyTools.saveNotes.useMutation({
    onError: () => toast.error(say("We couldn't save your notes. Check your internet and keep this page open.", 'ملاحظاتك ماتحفظتش. اتأكد من النت وسيب الصفحة مفتوحة.')),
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

  const status = !sessionId ? say('Notes are not saved in group sessions. Download them before you leave.', 'الملاحظات مش بتتحفظ في الجلسات الجماعية. نزّلها قبل ما تخرج.')
    : saveNotes.error ? say('Not saved', 'ماتحفظتش')
    : saveNotes.isPending || waiting.current ? say('Saving...', 'بنحفظ...')
    : notes ? say('Saved', 'اتحفظت') : say('We save while you write', 'بنحفظ وإنت بتكتب');
  if (saved.isLoading) return <Waiting text={say('Opening your notes...', 'بنفتح ملاحظاتك...')} />;
  return (
    <section className="max-w-4xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold">{say('Your notes', 'ملاحظاتك')}</h2>
          <p className="text-sm text-foreground/70" aria-live="polite">{status}</p>
        </div>
        <Button variant="outline" onClick={download} disabled={!notes.trim()} className="rounded-xl"><Download className="w-4 h-4" /> {say('Download', 'نزّل')}</Button>
      </div>
      <textarea
        dir="auto"
        value={notes}
        onChange={e => change(e.target.value)}
        maxLength={100_000}
        aria-label={say('Your notes', 'ملاحظاتك')}
        placeholder={say('Write your notes here...', 'اكتب ملاحظاتك هنا...')}
        className="w-full h-[55dvh] p-5 rounded-2xl bg-foreground/5 border border-border text-lg leading-relaxed resize-none focus:outline-none focus:border-purple-500/60"
      />
    </section>
  );
}
