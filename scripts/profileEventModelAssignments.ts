import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import Database from "better-sqlite3";
import { Client } from "pg";
import { eventModelAssignmentsSql } from "../backend/db/readModels";

type Query = (sql: string, params?: string[]) => Promise<Array<Record<string, unknown>>>;

const schema = [
  "CREATE TEMP TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  "CREATE TEMP TABLE events (id TEXT PRIMARY KEY, name TEXT NOT NULL, organizer_id TEXT, is_default BOOLEAN, created_at INTEGER)",
  "CREATE INDEX profile_event_organization ON events (organizer_id)",
  "CREATE TEMP TABLE event_settings (event_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (event_id, key))",
  "CREATE TEMP TABLE registrations (event_id TEXT NOT NULL, status TEXT NOT NULL)",
  "CREATE INDEX profile_registration_event ON registrations (event_id)",
  "INSERT INTO settings VALUES ('llm_model', 'fixture/legacy'), ('global_llm_model', 'fixture/default')",
  `WITH RECURSIVE fixture(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM fixture WHERE n < 400)
   INSERT INTO events SELECT 'event-' || n, 'Fixture Event ' || n, CASE WHEN n <= 200 THEN 'org-fixture' ELSE 'org-other' END,
     n = 1, n FROM fixture`,
  `INSERT INTO event_settings SELECT id, 'llm_model',
     CASE WHEN created_at % 4 = 0 THEN '' ELSE 'fixture/override' END
     FROM events WHERE created_at % 2 = 0`,
  `INSERT INTO event_settings SELECT id, 'context', 'Fixture event context' FROM events`,
  `WITH RECURSIVE fixture(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM fixture WHERE n < 8000)
   INSERT INTO registrations SELECT 'event-' || (n % 400 + 1),
     CASE WHEN n % 7 = 0 THEN 'cancelled' ELSE 'registered' END FROM fixture`,
];

async function profile(dialect: "sqlite" | "postgres", query: Query) {
  for (const sql of schema) await query(sql);
  await query("ANALYZE events");
  await query("ANALYZE event_settings");
  const parameter = dialect === "postgres" ? "$1" : "?";
  let calls = 0;
  const read: Query = (sql, params) => { calls++; return query(sql, params); };
  const organizationId = "org-fixture";
  const legacy = async () => {
    const events = await read(`SELECT id, name FROM events WHERE organizer_id = ${parameter}
      ORDER BY is_default DESC, created_at ASC`, [organizationId]);
    const assignments = [];
    for (const event of events) {
      const params = [String(event.id)];
      await read("SELECT key, value FROM settings");
      await read(`SELECT key, value FROM event_settings WHERE event_id = ${parameter}`, params);
      await read(`SELECT SUM(CASE WHEN status != 'cancelled' THEN 1 ELSE 0 END),
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) FROM registrations WHERE event_id = ${parameter}`, params);
      const setting = (await read(`SELECT value FROM event_settings WHERE event_id = ${parameter} AND key = 'llm_model'`, params))[0];
      const fallback = setting ? undefined : (await read("SELECT value FROM settings WHERE key = 'llm_model'"))[0];
      assignments.push({ id: event.id, name: event.name, model: setting?.value ?? fallback?.value ?? "" });
    }
    return assignments;
  };
  const sql = eventModelAssignmentsSql(parameter);
  const batch = () => read(sql, [organizationId]);
  assert.deepEqual(await legacy(), await batch());
  for (const [name, run] of [["legacy", legacy], ["batch", batch]] as const) {
    const timings = [];
    for (let index = 0; index < 7; index++) {
      calls = 0;
      const start = performance.now();
      await run();
      timings.push(performance.now() - start);
    }
    const median = timings.sort((a, b) => a - b)[3];
    console.log(`${dialect} ${name} ${calls} statements, ${median.toFixed(3)} ms median`);
  }
  const explain = dialect === "postgres" ? "EXPLAIN (ANALYZE, BUFFERS) " : "EXPLAIN QUERY PLAN ";
  for (const row of await query(explain + sql, [organizationId])) console.log(row["QUERY PLAN"] ?? row.detail);
}

const sqlite = new Database(":memory:");
try {
  await profile("sqlite", async (sql, params = []) => {
    const statement = sqlite.prepare(sql);
    if (statement.reader) return statement.all(...params) as Record<string, unknown>[];
    statement.run(...params);
    return [];
  });
} finally {
  sqlite.close();
}

if (process.env.ADAPTER_PARITY_POSTGRES_URL) {
  const url = new URL(process.env.ADAPTER_PARITY_POSTGRES_URL);
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "[::1]", "localhost"].includes(url.hostname) ||
    url.pathname !== "/adapter_parity_test" || url.search) {
    throw new Error("Use a disposable loopback adapter_parity_test database");
  }
  const client = new Client({ connectionString: url.href });
  await client.connect();
  try {
    // The synthetic tables only exist for this connection, even when more tests share the database.
    await profile("postgres", async (sql, params = []) => (await client.query(sql, params)).rows);
  } finally {
    await client.end();
  }
}
