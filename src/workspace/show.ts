import type { Json, Question, TestCase } from "@/content/types";

/** A value the way Python writes it: True, None, ['a']. */
export function showValue(value: Json): string {
  if (value === null) return "None";
  if (value === true) return "True";
  if (value === false) return "False";
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(showValue).join(", ")}]`;
  if (typeof value === "object") {
    return `{${Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${showValue(v)}`).join(", ")}}`;
  }
  return String(value);
}

/** An answer to this question: printed text as it is, anything else the way Python writes it. */
export const showAnswer = (question: Question, answer: Json) =>
  question.printed ? String(answer).trimEnd() || "(nothing)" : showValue(answer);

export const showArgs = (question: Question, test: TestCase) =>
  test.args.map((arg, i) => `${question.params[i]} = ${showValue(arg)}`).join("\n");
