import { describe, expect, it } from "vitest";
import { sampleMaterial, splitMaterial, titleFromText } from "./material";
import { storable } from "@shared/text";
import { quizFromCards, readQuiz } from "./quiz";

describe("material", () => {
  const text = Array.from({ length: 3000 }, (_, i) => `word${i}`).join(" ");

  it("splits long text into parts that cover all of it", () => {
    const parts = splitMaterial(text, 10);
    expect(parts).toHaveLength(10);
    expect(parts.join(" ")).toBe(text);
  });

  it("samples from the start to the end", () => {
    const sample = sampleMaterial(text, 1200);
    expect(sample.length).toBeLessThan(1300);
    expect(sample.startsWith("word0 ")).toBe(true);
    expect(sample.endsWith("word2999")).toBe(true);
  });

  it("names a part by its first real line, also in Arabic", () => {
    expect(titleFromText("12\n---\nThe cell membrane\nmore")).toBe("The cell membrane");
    expect(titleFromText("3\nوظائف الخلية الحية\n")).toBe("وظائف الخلية الحية");
    expect(titleFromText("1 2 3")).toBeNull();
  });
});

describe("storable", () => {
  it("drops null and half characters and keeps whole ones", () => {
    expect(storable("a\u0000b \ud835 c \udc65\udc65 \ud835\udc65 😀 خلية")).toBe("ab  c  𝑥 😀 خلية");
  });
});

describe("quiz", () => {
  const ask = (options: string[], answer: string) => readQuiz({ questions: [{ question: "Q", options, answer }] }, 5);

  it("matches the answer to an option when it is a letter or has one in front", () => {
    const lettered = ["A) Red", "B) Blue", "C) Green", "D) Pink"];
    expect(ask(lettered, "B")[0].answer).toBe("Blue");
    expect(ask(lettered, "B) Blue")[0].answer).toBe("Blue");
    expect(ask(["Red", "Blue"], " blue ")[0].answer).toBe("Blue");
  });

  it("drops questions that can't be answered", () => {
    expect(ask(["Red", "Blue"], "Green")).toEqual([]);
    expect(readQuiz({}, 5)).toEqual([]);
  });

  it("builds questions from flash cards when there are enough", () => {
    const cards = ["a", "b", "c", "d", "e"].map(x => ({ question: `Q${x}`, answer: x }));
    const quiz = quizFromCards(cards, 3);
    expect(quiz).toHaveLength(3);
    for (const q of quiz) expect(new Set(q.options).size === 4 && q.options.includes(q.answer)).toBe(true);
    expect(quizFromCards(cards.slice(0, 3), 3)).toEqual([]);
  });
});
