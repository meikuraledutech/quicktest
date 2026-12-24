// The "track" Appwrite Function. The app sends it a student's progress, and it saves that for the staff
// page. Students can't write to the database themselves. Anyone can call it, so everything is checked.

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};
const MAX_CODE = 500_000;
const DAY = 86_400_000;
/** The oldest app that may report. Apps before 0.2.0 don't send their version. 0.2.0 can send attempts from
 *  before the retest. */
const MIN_VERSION = "0.2.1";

const text = (max, pattern = /^/) => (v) => typeof v === "string" && v.length <= max && pattern.test(v);
const whole = (max) => (v) => Number.isInteger(v) && v >= 0 && v <= max;
const isMap = (v, right) => v !== null && typeof v === "object" && !Array.isArray(v) && Object.values(v).every(right);
/** JSON of the right shape: the staff page trusts it. */
const json = (max, right) => (v) => {
  try {
    return text(max)(v) && right(JSON.parse(v));
  } catch {
    return false;
  }
};
const oneOf = (...values) => (v) => values.includes(v);

const isDate = (v) => text(30)(v) && !Number.isNaN(Date.parse(v));

const COLUMNS = {
  roll: text(20, /^[A-Z0-9][A-Z0-9/-]{2,19}$/),
  /** Empty from a student who signed in before names were asked for. */
  name: text(60, /^(\p{L}[\p{L}\p{M} .'’-]*)?$/u),
  testId: text(36, /./),
  phase: oneOf("running", "grading", "done"),
  startedAt: isDate,
  finishedAt: (v) => v === null || isDate(v),
  leftMs: whole(DAY),
  currentId: text(64),
  solved: whole(500),
  tried: whole(500),
  total: whole(500),
  idleMs: whole(DAY),
  awayMs: whole(DAY),
  quietMs: whole(DAY),
  away: oneOf(null, "tab", "window", "closed"),
  warnings: whole(1_000_000),
  details: json(
    60_000,
    (d) =>
      whole(1440)(d?.idleAfterMinutes) &&
      isMap(d.warnings, whole(1_000_000)) &&
      Array.isArray(d.order) &&
      d.order.every(text(64)) &&
      isMap(d.status, oneOf("tried", "solved")) &&
      isMap(d.scores, (s) => isMap(s, whole(10_000)) && "passed" in s && "total" in s) &&
      isMap(d.solvedAt ?? {}, whole(8.64e15)) && // the latest time a Date can hold
      oneOf(undefined, null, "submitted", "timeUp")(d.finish),
  ),
};

const EVENTS = [
  "signedIn", "started", "opened", "wrote", "ran", "checked", "reset", "tab", "window", "closed", "copy", "paste",
  "returned", "idle", "submitted", "timeUp", "signedOut",
];
const optional = (right) => (v) => v === undefined || right(v);
const isEntry = (e) =>
  e !== null &&
  typeof e === "object" &&
  whole(8.64e15)(e.at) &&
  oneOf(...EVENTS)(e.type) &&
  optional((v) => typeof v === "number" && v >= 0)(e.ms) &&
  optional(text(64))(e.questionId) &&
  optional(text(200))(e.result) &&
  optional(text(200))(e.error) &&
  optional(Number.isInteger)(e.lines);
/** What the column can hold, in bytes. */
const MAX_PAGE = 60_000;
const isPage = (p) =>
  whole(999)(p?.page) && Array.isArray(p.entries) && p.entries.length <= 50 && p.entries.every(isEntry) && Buffer.byteLength(JSON.stringify(p.entries)) <= MAX_PAGE;

/** The row to save, or what's wrong with it. */
export function check(body) {
  if (!body || !text(36, /^[a-f0-9]{32}$/)(body.id)) return { problem: "id" };
  if (!text(20, /^\d+\.\d+\.\d+$/)(body.version) || body.version.localeCompare(MIN_VERSION, "en", { numeric: true }) < 0) return { problem: "version" };
  const report = { name: "", finishedAt: null, ...body }; // older apps don't send these
  const row = {};
  for (const [name, right] of Object.entries(COLUMNS)) {
    if (!right(report[name])) return { problem: name };
    row[name] = report[name];
  }
  if (body.code !== undefined && !json(MAX_CODE, (c) => isMap(c, text(MAX_CODE)))(body.code)) return { problem: "code" };
  const { log = [] } = body; // older apps don't send it
  if (!Array.isArray(log) || log.length > 10 || !log.every(isPage)) return { problem: "log" };
  return { row, log };
}

export default async ({ req, res, error }) => {
  if (req.method === "OPTIONS") return res.text("", 204, CORS);
  if (req.method !== "POST") return res.text("Send a POST", 405, CORS);
  let body;
  try {
    body = JSON.parse(req.bodyText);
  } catch {
    return res.text("Not JSON", 400, CORS);
  }
  const { row, log, problem } = check(body);
  if (problem) return res.text(`Wrong ${problem}`, 400, CORS);

  const { APPWRITE_FUNCTION_API_ENDPOINT: endpoint, APPWRITE_FUNCTION_PROJECT_ID: project } = process.env;
  const save = async (table, data, id = body.id) => {
    const reply = await fetch(`${endpoint}/tablesdb/quicktest/tables/${table}/rows/${id}`, {
      method: "PUT", // makes the row or updates it
      headers: { "content-type": "application/json", "x-appwrite-project": project, "x-appwrite-key": req.headers["x-appwrite-key"] },
      body: JSON.stringify({ data }),
    });
    if (!reply.ok) throw new Error(`${table}: ${reply.status} ${await reply.text()}`);
  };
  try {
    await Promise.all([
      save("progress", row),
      body.code !== undefined && save("progressCode", { code: body.code }),
      ...log.map(({ page, entries }) => save("progressLog", { attemptId: body.id, page, entries: JSON.stringify(entries) }, `${body.id}-${page}`)),
    ]);
    return res.text("", 204, CORS);
  } catch (e) {
    error(String(e));
    return res.text("Couldn't save", 500, CORS);
  }
};
