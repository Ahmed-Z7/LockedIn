import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { useLanguage, say } from "@/contexts/LanguageContext";

export type StudyCard = { id: number; question: string; answer: string; difficulty: "easy" | "medium" | "hard" | null; reviewCount: number | null };

const RATINGS = [
  { value: "hard", label: () => say("I didn't know it", 'ماعرفتهاش'), style: "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/25" },
  { value: "medium", label: () => say('Almost', 'قربت'), style: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25" },
  { value: "easy", label: () => say('I knew it', 'عرفتها'), style: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25" },
] as const;

type Rating = (typeof RATINGS)[number]["value"];

/** Cards the student found hard come first, then new ones, then the ones they know. */
const urgency = (card: StudyCard) =>
  !card.reviewCount ? 1 : card.difficulty === "hard" ? 0 : card.difficulty === "medium" ? 2 : 3;

/** Goes through a deck: turn each card, then say how well you knew it. Missed cards come back at the end. */
export function FlashCardStudy({ cards }: { cards: StudyCard[] }) {
  const { say } = useLanguage();
  const deckKey = cards.map(card => card.id).join();
  const firstOrder = useMemo(() => [...cards].sort((a, b) => urgency(a) - urgency(b)), [deckKey]);
  const [queue, setQueue] = useState(firstOrder);
  const [position, setPosition] = useState(0);
  const [isTurned, setIsTurned] = useState(false);
  const [ratings, setRatings] = useState<Record<number, Rating>>({});
  const review = trpc.flashCards.reviewCard.useMutation();

  const restart = (next: StudyCard[]) => {
    setQueue(next);
    setPosition(0);
    setIsTurned(false);
    setRatings({});
  };
  useEffect(() => restart(firstOrder), [firstOrder]);

  const card = queue[position];
  const known = Object.values(ratings).filter(rating => rating === "easy").length;

  const move = (by: number) => {
    setPosition(Math.min(queue.length, Math.max(0, position + by)));
    setIsTurned(false);
  };

  const rate = (rating: Rating) => {
    setRatings({ ...ratings, [card.id]: rating });
    if (card.id > 0) review.mutate({ cardId: card.id, difficulty: rating });
    if (rating === "hard") setQueue([...queue, card]);
    move(1);
  };

  if (!card) {
    const missed = cards.filter(c => ratings[c.id] && ratings[c.id] !== "easy");
    return (
      <div className="w-full max-w-lg mx-auto p-8 rounded-[2rem] bg-card/40 border border-border text-center space-y-6">
        <h3 className="text-2xl font-extrabold">{say('You finished all the cards', 'خلصت كل الكروت')}</h3>
        <p className="text-foreground/75">{say('You knew', 'عرفت')} {known} {say('of', 'من')} {cards.length} {say('cards.', 'كارت.')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          {missed.length > 0 && (
            <Button onClick={() => restart(missed)} className="h-12 px-6 rounded-xl bg-purple-600 hover:bg-purple-700 text-white">
              {say('Study again:', 'راجع تاني:')} {missed.length} {say('cards', 'كارت')}
            </Button>
          )}
          <Button variant="outline" onClick={() => restart(firstOrder)} className="h-12 px-6 rounded-xl">
            <RotateCcw className="w-4 h-4" /> {say('Start again', 'ابدأ من الأول')}
          </Button>
        </div>
      </div>
    );
  }

  const side = "absolute inset-0 overflow-y-auto rounded-[2rem] border p-6 sm:p-10 flex [backface-visibility:hidden]";
  const text = "m-auto text-center leading-snug wrap-anywhere";
  return (
    <div className="w-full max-w-lg mx-auto space-y-5">
      <div className="flex items-center gap-3 text-sm font-bold text-foreground/70">
        <span className="tabular-nums whitespace-nowrap">{position + 1} / {queue.length}</span>
        <div className="flex-1 h-1.5 rounded-full bg-foreground/10 overflow-hidden">
          <div className="h-full bg-purple-500 transition-all" style={{ width: `${(position / queue.length) * 100}%` }} />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setIsTurned(!isTurned)}
        aria-label={isTurned ? say('Show the question', 'وريني السؤال') : say('Show the answer', 'وريني الإجابة')}
        className="block w-full aspect-[4/3] sm:aspect-[3/2] [perspective:1200px]"
      >
        <span
          key={`${position}-${card.id}`}
          className={cn(
            "relative block w-full h-full transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none",
            isTurned && "[transform:rotateY(180deg)]"
          )}
        >
          <span aria-hidden={isTurned} className={cn(side, "bg-card border-border")}>
            <span dir="auto" className={cn(text, "text-xl sm:text-2xl font-bold")}>{card.question}</span>
          </span>
          <span aria-hidden={!isTurned} className={cn(side, "[transform:rotateY(180deg)] bg-purple-100 dark:bg-[#1d1338] border-purple-500/40")}>
            <span dir="auto" className={cn(text, "text-lg sm:text-xl font-medium")}>{card.answer}</span>
          </span>
        </span>
      </button>

      {isTurned ? (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {RATINGS.map(rating => (
            <button key={rating.value} type="button" onClick={() => rate(rating.value)} className={cn("min-h-12 px-2 rounded-xl border text-sm font-bold transition-colors", rating.style)}>
              {rating.label()}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" size="icon" aria-label={say('Previous card', 'الكارت اللي فات')} disabled={position === 0} onClick={() => move(-1)} className="h-12 w-12 rounded-xl">
            <ArrowLeft className="rtl:-scale-x-100 w-5 h-5" />
          </Button>
          <Button onClick={() => setIsTurned(true)} className="h-12 flex-1 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold">
            {say('Show answer', 'وريني الإجابة')}
          </Button>
          <Button variant="outline" size="icon" aria-label={say('Skip this card', 'عدّي الكارت ده')} onClick={() => move(1)} className="h-12 w-12 rounded-xl">
            <ArrowRight className="rtl:-scale-x-100 w-5 h-5" />
          </Button>
        </div>
      )}
    </div>
  );
}
