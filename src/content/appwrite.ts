// Reads the app's content from Appwrite. Only rows that anyone may read arrive here, and Appwrite refuses
// writes from the app. The address must also be in `connect-src` in src-tauri/tauri.conf.json.

const TABLES_URL = "https://sgp.cloud.appwrite.io/v1/tablesdb/quicktest/tables";
const PROJECT = "6b28f7180019d4ab4979";
const TIMEOUT_MS = 10_000;
const MAX_ROWS = 500;

/** The table's public rows, by `position`. `where`: only those with these values. */
export async function fetchRows<Row>(table: "notes" | "tests" | "questions", where: Record<string, string> = {}): Promise<Row[]> {
  const queries = [
    ...Object.entries(where).map(([attribute, value]) => ({ method: "equal", attribute, values: [value] })),
    { method: "orderAsc", attribute: "position" },
    { method: "limit", values: [MAX_ROWS] },
  ];
  const search = new URLSearchParams(queries.map((query) => ["queries[]", JSON.stringify(query)]));
  const response = await fetch(`${TABLES_URL}/${table}/rows?${search}`, {
    headers: { "X-Appwrite-Project": PROJECT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Appwrite answered ${response.status}`);
  return ((await response.json()) as { rows: Row[] }).rows;
}
