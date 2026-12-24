import { createStore, useSelector } from "@tanstack/react-store";
import type { Question, Test } from "@/content/types";
import { runCase } from "@/python/runner";
import { examMode } from "@/guard/examMode";
import { movedHere } from "@/lib/savedState";
import { NO_WARNINGS, type LeaveType, type WarningCounts, type WarningType } from "@/guard/warningTypes";
import { cleanName, cleanRoll, setStudent, student } from "@/student/student";
import { UPDATE_NOTICE } from "@/version";
import { noteWriting, retypeLeave, type HistoryEvent } from "./history";
import { countPassed, firstError, judge, type CaseOutcome } from "./judge";

export interface Output {
  /** The code crashed or got stuck: shown alone, with no tests. */
  error?: string;
  /** The visible tests, then after Check the hidden ones too. */
  tests: CaseOutcome[];
}

export interface Score {
  passed: number;
  total: number;
}

export interface TestState {
  /** Names this attempt in reports to staff. Random, so nobody else can send reports for it. */
  attemptId: string;
  testId: string;
  /** This test's own copy, taken when it starts, so later changes to the questions don't touch it. Saved apart. */
  questions: Question[];
  title: string;
  idleAfterMinutes: number;
  phase: "start" | "running" | "grading" | "done";
  /** Clock time the test ends, so closing the app doesn't pause it. */
  endsAt: number;
  currentId: string;
  code: Record<string, string>;
  /** "solved": the code passed every test. The question is then locked, so nobody can show others the answer. */
  status: Partial<Record<string, "tried" | "solved">>;
  /** When each question became solved. */
  solvedAt: Record<string, number>;
  scores: Record<string, Score>;
  warnings: WarningCounts;
  /** Everything that happened, with times. Idle and away time are added up from this. */
  history: HistoryEvent[];
  /** Last sign of activity, to within a few seconds. */
  lastActive: number;
  /** Set while the student is away: since when, and how they left. */
  away: { since: number; type: LeaveType } | null;
  /** The warning about leaving that is open. */
  openWarning: LeaveType | null;
  // Below: not saved.
  outputs: Record<string, Output>;
  busy: "run" | "check" | null;
  /** Python itself failed. */
  problem: string | null;
}

const fresh: TestState = {
  attemptId: "",
  testId: "",
  questions: [],
  // Also for attempts saved before these came from the database.
  title: "Python Test 1",
  idleAfterMinutes: 2,
  phase: "start",
  endsAt: 0,
  currentId: "",
  code: {},
  status: {},
  solvedAt: {},
  scores: {},
  warnings: NO_WARNINGS,
  history: [],
  lastActive: 0,
  away: null,
  openWarning: null,
  outputs: {},
  busy: null,
  problem: null,
};

/** Each student's attempt is saved apart, so sharing a computer is safe. */
const saveName = (roll: string) => `quicktest.attempt.${roll}`;
/** Apart from the attempt, which is saved at every key press: the questions are long and don't change. */
const questionsName = (roll: string) => `quicktest.attemptQuestions.${roll}`;

function load(roll: string | null): TestState {
  try {
    const saved = JSON.parse((roll && localStorage.getItem(saveName(roll))) || "{}") as Partial<TestState>;
    if (saved.testId === UPDATE_NOTICE) return fresh; // started in an old app, which has been updated since
    return { ...fresh, ...saved, questions: loadOwnQuestions(roll) };
  } catch {
    return fresh;
  }
}

function loadOwnQuestions(roll: string | null): Question[] {
  try {
    const saved: unknown = JSON.parse((roll && localStorage.getItem(questionsName(roll))) || "[]");
    return Array.isArray(saved) ? (saved as Question[]) : [];
  } catch {
    return [];
  }
}

/** Opening the app in the middle of a test means it was closed or reloaded. That may have
 *  been counted as leaving already, just before it closed: then only the type changes. */
export function afterReopening(state: TestState): TestState {
  if (state.phase !== "running") return state;
  const warnings = { ...state.warnings, closed: state.warnings.closed + 1 };
  if (state.away) warnings[state.away.type]--;
  const since = state.away?.since ?? (state.lastActive || Date.now());
  const history: HistoryEvent[] = state.away
    ? retypeLeave(state.history, since, "closed")
    : [...state.history, { at: since, type: "closed" }];
  return { ...state, warnings, history, away: { since, type: "closed" }, openWarning: "closed" };
}

const opened = load(student.state.roll);
export const test = createStore<TestState>(examMode.state && !movedHere ? afterReopening(opened) : opened);

function save() {
  const { roll } = student.state;
  const { questions: _questions, outputs: _outputs, busy: _busy, problem: _problem, ...saved } = test.state;
  if (roll) localStorage.setItem(saveName(roll), JSON.stringify(saved));
}
save();
test.subscribe(save);

export const useTest = <T>(selector: (state: TestState) => T) => useSelector(test, selector);

const get = () => test.state;
function set(change: Partial<TestState> | ((state: TestState) => Partial<TestState>)) {
  test.setState((state) => ({ ...state, ...(typeof change === "function" ? change(state) : change) }));
}

/** This test's questions, in this student's order. Empty before it starts. */
export const useQuestions = () => useTest((s) => s.questions);
export const findQuestion = (id: string): Question => {
  const { questions } = get();
  return questions.find((q) => q.id === id) ?? questions[0];
};
export const codeFor = (state: Pick<TestState, "code">, question: Question) => state.code[question.id] ?? question.starter;

/** Opens the student's saved attempt, or a new one. */
export function signIn(rollText: string, name = "") {
  const roll = cleanRoll(rollText);
  const attempt = load(roll);
  setStudent(roll, cleanName(name)); // first, so the attempt is saved under this student
  set(attempt);
  record({ type: "signedIn" });
}

export function signOut() {
  record({ type: "signedOut" });
  setStudent(null);
}

/** Now, but never past the end of the test: the app may have been closed when time ran out. */
const testClock = () => Math.min(Date.now(), get().endsAt);

function record(event: Omit<HistoryEvent, "at">, at = Date.now()) {
  set((s) => ({ history: [...s.history, { at, ...event }] }));
}

/** Activity is noted at most this often, since each note is saved. */
const NOTE_EVERY_MS = 5000;

/** Writes down the idle spell that is ending now, if there was one. */
function endIdle() {
  const { phase, away, lastActive, idleAfterMinutes } = get();
  const ms = testClock() - lastActive;
  if (phase === "running" && !away && ms >= idleAfterMinutes * 60_000) record({ type: "idle", ms }, lastActive);
}

/** A key, click, scroll or mouse movement. */
export function noteActivity() {
  const { phase, away, lastActive } = get();
  if (phase !== "running" || away || Date.now() - lastActive < NOTE_EVERY_MS) return;
  endIdle();
  set({ lastActive: Date.now() });
}

const addWarning = (warnings: WarningCounts, type: WarningType) => ({ ...warnings, [type]: warnings[type] + 1 });

/** Switching tab makes the browser report both a lost focus and a hidden page, moments apart. */
const SAME_SWITCH_MS = 500;

/** The student left the test window. Counts once until they come back. */
export function leave(type: "tab" | "window") {
  const { phase, away, warnings } = get();
  if (phase !== "running") return;
  if (!away) {
    endIdle();
    const since = Date.now();
    record({ type }, since);
    set({ away: { since, type }, warnings: addWarning(warnings, type), openWarning: type });
  } else if (type === "tab" && away.type === "window" && Date.now() - away.since < SAME_SWITCH_MS) {
    const counts = addWarning(warnings, "tab");
    set((s) => ({
      away: { ...away, type },
      warnings: { ...counts, window: counts.window - 1 },
      openWarning: type,
      history: retypeLeave(s.history, away.since, type),
    }));
  }
}

export function comeBack() {
  const { away } = get();
  if (!away) return;
  const at = testClock();
  record({ type: "returned", ms: Math.max(0, at - away.since) }, at);
  set({ away: null, lastActive: at });
}

export const closeWarning = () => set({ openWarning: null });
export function recordBlocked(type: "copy" | "paste") {
  set((s) => ({ warnings: addWarning(s.warnings, type) }));
  record({ type });
}

/** Gives this student's test its own copy of the questions. */
function keepQuestions(questions: Question[]) {
  const { roll } = student.state;
  if (roll) localStorage.setItem(questionsName(roll), JSON.stringify(questions));
  const { currentId } = get();
  set({ questions, currentId: questions.some((q) => q.id === currentId) ? currentId : questions[0].id });
}

/** For a test that has started but has lost its questions. */
export function restoreQuestions({ questions }: Test) {
  if (questions.length > 0 && get().questions.length === 0) keepQuestions(questions);
}

/** Every order is equally likely. */
function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");

/** Each student gets the questions in an order of their own, and keeps it. */
export function startTest({ id, title, minutes, idleAfterMinutes, questions }: Test) {
  if (get().phase !== "start" || questions.length === 0) return;
  keepQuestions(shuffled(questions));
  const now = Date.now();
  set({ attemptId: randomId(), testId: id, title, idleAfterMinutes, phase: "running", endsAt: now + minutes * 60_000, lastActive: now });
  record({ type: "started" }, now);
  record({ type: "opened", questionId: get().currentId }, now);
}

const isLocked = (id: string) => get().status[id] === "solved";

/** The nearest question that isn't locked, after this one (step 1) or before it (step -1). */
export function nextOpen({ questions, status }: Pick<TestState, "questions" | "status">, id: string, step: 1 | -1): Question | undefined {
  for (let i = questions.findIndex((q) => q.id === id) + step; i >= 0 && i < questions.length; i += step) {
    if (status[questions[i].id] !== "solved") return questions[i];
  }
}

export function openQuestion(id: string) {
  if (id === get().currentId || isLocked(id)) return;
  set({ currentId: id, problem: null });
  record({ type: "opened", questionId: id });
}

const countLines = (code: string) => code.trimEnd().split("\n").length;

export function setCode(id: string, code: string) {
  if (isLocked(id)) return;
  const before = codeFor(get(), findQuestion(id));
  if (code === before) return;
  set((s) => ({
    code: { ...s.code, [id]: code },
    status: { ...s.status, [id]: "tried" },
    history: s.phase === "running" ? noteWriting(s.history, id, countLines(code) - countLines(before), Date.now()) : s.history,
  }));
}

/** Back to the question's template, as if it was never tried. */
export function resetCode(id: string) {
  const { phase, busy, code, status, solvedAt, outputs } = get();
  if (phase !== "running" || busy || isLocked(id)) return;
  const without = <T>(entries: Record<string, T>) => Object.fromEntries(Object.entries(entries).filter(([key]) => key !== id));
  set({ code: without(code), status: without(status), solvedAt: without(solvedAt), outputs: without(outputs), problem: null });
  record({ type: "reset", questionId: id });
}

/** Enough for the kind of error and its line. */
const MAX_ERROR = 200;

let checks = 0;

/** Runs cases in a Python of their own. See `session` in runner.ts. */
const inSession = (session: string) => (request: Omit<Parameters<typeof runCase>[0], "session">) => runCase({ ...request, session });

/** Run: the visible tests. Check: those, then the hidden ones. */
export async function runCurrent(kind: "run" | "check") {
  const state = get();
  if (state.busy || state.phase !== "running" || isLocked(state.currentId)) return;
  const question = findQuestion(state.currentId);
  const code = codeFor(state, question);
  set({ busy: kind, problem: null });
  // Nothing from a check may reach a later run, which shows what the code prints.
  const run = inSession(kind === "run" ? "run" : `check ${++checks}`);
  try {
    const tests = await judge(question, code, question.tests, run);
    const error = firstError(tests);
    const output: Output = error ? { error, tests: [] } : { tests };
    if (kind === "check" && !error) {
      const hidden = await judge(question, code, question.hiddenTests, run);
      output.tests = [...tests, ...hidden];
      const solved = countPassed(output.tests) === output.tests.length;
      // Edited while the check was running? Then this result is for older code.
      if (codeFor(get(), question) === code) {
        set((s) => ({
          status: { ...s.status, [question.id]: solved ? "solved" : "tried" },
          solvedAt: solved ? { ...s.solvedAt, [question.id]: testClock() } : s.solvedAt,
        }));
      }
    }
    set((s) => ({ outputs: { ...s.outputs, [question.id]: output } }));
    if (get().phase === "running") {
      record({ type: kind === "run" ? "ran" : "checked", questionId: question.id, result: error ? "error" : `${countPassed(output.tests)} of ${output.tests.length} tests passed`, ...(error && { error: error.slice(0, MAX_ERROR) }) });
      // Solved: move on at once, so the answer doesn't stay on the screen.
      if (isLocked(question.id) && get().currentId === question.id) {
        const next = nextOpen(get(), question.id, 1) ?? get().questions.find((q) => !isLocked(q.id));
        if (next) openQuestion(next.id);
      }
    }
  } catch (e) {
    set({ problem: e instanceof Error ? e.message : String(e) });
  } finally {
    set({ busy: null });
  }
}

export function submitTest(type: "submitted" | "timeUp") {
  if (get().phase !== "running") return;
  comeBack(); // time ran out while they were away
  endIdle();
  record({ type }, testClock());
  set({ phase: "grading", openWarning: null, problem: null });
}

let grading = false;

/** Marks every question from its final code. Also resumes if the app closed while grading. */
export async function gradeTest() {
  if (grading || get().phase !== "grading") return;
  grading = true;
  set({ problem: null });
  try {
    const scores: Record<string, Score> = {};
    for (const question of get().questions) {
      const cases = [...question.tests, ...question.hiddenTests];
      const code = codeFor(get(), question);
      // Untouched starter code scores nothing, whatever it happens to return.
      const passed = code === question.starter ? 0 : countPassed(await judge(question, code, cases, inSession(`marking ${question.id}`)));
      scores[question.id] = { passed, total: cases.length };
    }
    set({ scores, phase: "done" });
  } catch (e) {
    set({ problem: e instanceof Error ? e.message : String(e) });
  } finally {
    grading = false;
  }
}
