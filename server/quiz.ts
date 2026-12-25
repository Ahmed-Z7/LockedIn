export type QuizQuestion = { question: string; options: string[]; answer: string; type: string; weakness?: string };

const shuffled = <T>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const plain = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

/** Keeps the questions that can be answered: the right answer has to be one of the options. */
export function readQuiz(data: any, count: number): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  for (const raw of Array.isArray(data?.questions) ? data.questions : []) {
    if (typeof raw?.question !== "string" || !Array.isArray(raw.options)) continue;
    // Models sometimes write "A) ..." in the options, which the page already numbers
    const isLettered = raw.options.every((o: unknown, i: number) => new RegExp(`^${"ABCDEF"[i]}[).:]\\s*\\S`).test(String(o)));
    const clean = (text: unknown) => (isLettered ? String(text).replace(/^[A-F][).:]\s*/, "") : String(text)).trim();
    const options: string[] = Array.from(new Set<string>(raw.options.map(clean).filter(Boolean)));
    const given = String(raw.answer ?? "").trim();
    const letter = given.match(/^([A-F])[).:]?$/)?.[1];
    const answer = options.find(o => plain(o) === plain(clean(given)))
      ?? (letter ? options["ABCDEF".indexOf(letter)] : undefined);
    if (options.length < 2 || !answer) continue;
    questions.push({
      question: raw.question.trim(),
      options: shuffled(options),
      answer,
      type: "MULTIPLE CHOICE",
      weakness: typeof raw.explanation === "string" ? raw.explanation : undefined,
    });
  }
  return questions.slice(0, count);
}

/** A quiz without the AI: match each card's question to its answer among those of other cards. */
export function quizFromCards(cards: { question: string; answer: string }[], count: number): QuizQuestion[] {
  const answers = Array.from(new Set(cards.map(card => card.answer)));
  if (answers.length < 4) return [];
  return shuffled(cards).slice(0, count).map(card => ({
    question: card.question,
    options: shuffled([card.answer, ...shuffled(answers.filter(a => a !== card.answer)).slice(0, 3)]),
    answer: card.answer,
    type: "MULTIPLE CHOICE",
    weakness: `The answer is: ${card.answer}`,
  }));
}
