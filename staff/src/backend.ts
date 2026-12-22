// Everything the staff page reads from Appwrite. Only members of the "staff" team may read the progress.

import { Account, Channel, Client, Query, Realtime, TablesDB, Teams, type Models } from "appwrite";
import type { Report } from "@/test/report";

const DATABASE = "quicktest";
/** Once the connection opens, how long Appwrite may take to start sending reports. */
const SUBSCRIBE_MS = 2000;
const client = new Client().setEndpoint("https://sgp.cloud.appwrite.io/v1").setProject("6b28f7180019d4ab4979");
const account = new Account(client);
const tables = new TablesDB(client);
const realtime = new Realtime(client);

/** Attempts from older apps have no name. */
export type ProgressRow = Models.Row & Omit<Report, "id" | "name"> & { name: string | null };

/** Whether someone is signed in who may see the progress. Throws if they aren't in the staff team. */
export async function signedIn(): Promise<boolean> {
  try {
    await account.get();
  } catch (e) {
    if ((e as { code?: number }).code === 401) return false;
    throw e;
  }
  const { teams } = await new Teams(client).list();
  if (!teams.some((team) => team.$id === "staff")) {
    await signOut();
    throw new Error("This account isn't in the Staff team.");
  }
  return true;
}

/** Appwrite signs in with an email, so the username "staff" stands for staff@meikuraledutech.in. */
export async function signIn(username: string, password: string) {
  const name = username.trim();
  const email = name.includes("@") ? name : `${name}@meikuraledutech.in`;
  await account.createEmailPasswordSession({ email, password });
  await signedIn();
}

export const signOut = () => account.deleteSession({ sessionId: "current" });

/** Attempts started since `from`, newest first. */
export async function listProgress(from: Date | null): Promise<ProgressRow[]> {
  const queries = [Query.orderDesc("startedAt"), Query.limit(500)];
  if (from) queries.push(Query.greaterThanEqual("startedAt", from.toISOString()));
  return (await tables.listRows<ProgressRow>({ databaseId: DATABASE, tableId: "progress", queries })).rows;
}

let whenOpen = () => {};
realtime.onOpen(() => whenOpen());

/** Calls `onRow` with each report as it arrives, and `onOpen` when it starts to, also after a lost connection. */
export function watchProgress(onRow: (row: ProgressRow) => void, onOpen: () => void): () => void {
  let timer = 0;
  whenOpen = () => {
    clearTimeout(timer);
    timer = window.setTimeout(onOpen, SUBSCRIBE_MS);
  };
  const channel = Channel.tablesdb(DATABASE).table("progress").row();
  const subscription = realtime.subscribe(channel, ({ events, payload }) => {
    if (!events.some((event) => event.endsWith(".delete"))) onRow(payload as ProgressRow);
  });
  return () => {
    clearTimeout(timer);
    void subscription.then((s) => s.unsubscribe()).catch(() => {});
  };
}

export const questionTitles = () => titlesIn("questions");
export const testTitles = () => titlesIn("tests");

/** Titles by row id. */
async function titlesIn(tableId: "questions" | "tests"): Promise<Record<string, string>> {
  const { rows } = await tables.listRows({
    databaseId: DATABASE,
    tableId,
    queries: [Query.select(["$id", "title"]), Query.limit(500)],
  });
  return Object.fromEntries(rows.map((row) => [row.$id, (row as unknown as { title: string }).title]));
}

/** The student's latest code, by question id. */
export async function readCode(attemptId: string): Promise<Record<string, string>> {
  try {
    const row = await tables.getRow({ databaseId: DATABASE, tableId: "progressCode", rowId: attemptId });
    return JSON.parse((row as unknown as { code: string }).code) as Record<string, string>;
  } catch (e) {
    if ((e as { code?: number }).code === 404) return {}; // nothing written yet
    throw e;
  }
}

export type LogRow = Models.Row & { attemptId: string; page: number; entries: string };

/** Everything the student did, in pages. None for attempts from older apps. */
export async function readLog(attemptId: string): Promise<LogRow[]> {
  const queries = [Query.equal("attemptId", attemptId), Query.orderAsc("page"), Query.limit(500)];
  return (await tables.listRows<LogRow>({ databaseId: DATABASE, tableId: "progressLog", queries })).rows;
}

/** Calls `onRow` with each page of this student's log as it changes. */
export function watchLog(attemptId: string, onRow: (row: LogRow) => void): () => void {
  const subscription = realtime.subscribe(Channel.tablesdb(DATABASE).table("progressLog").row(), ({ events, payload }) => {
    const row = payload as LogRow;
    if (row.attemptId === attemptId && !events.some((event) => event.endsWith(".delete"))) onRow(row);
  });
  return () => void subscription.then((s) => s.unsubscribe()).catch(() => {});
}
