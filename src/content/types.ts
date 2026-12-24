export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export interface TestCase {
  /** One entry per argument of the method, after self. */
  args: Json[];
  expected: Json;
}

export interface Test {
  id: string;
  title: string;
  /** The time limit. */
  minutes: number;
  /** No key, click, scroll or mouse movement for this long counts as idle. */
  idleAfterMinutes: number;
  questions: Question[];
}

export interface Question {
  /** Saved code is stored under this id, so don't change it once in use. */
  id: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  /** Markdown. */
  description: string;
  /** Must define `class Solution` with `method`. */
  starter: string;
  method: string;
  /** Argument names, shown beside each test case. */
  params: string[];
  /** Shown to the student in full. */
  tests: TestCase[];
  /** Shown to the student in the output, once they press Check. */
  hiddenTests: TestCase[];
  /** Checked by what the method prints, not what it returns. Each `expected` is then the printed text. */
  printed?: boolean;
  /** Accept a returned list in any order. */
  anyOrder?: boolean;
}
