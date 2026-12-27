import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync("drizzle/0000_sprints.sql", "utf8"));
export const DB = {
  prepare(query) {
    const stmt = sql.prepare(query);
    return {
      all: () => ({ results: stmt.all() }),
      bind: (...args) => ({
        first: () => stmt.get(...args),
        run: () => ({ meta: stmt.run(...args) }),
      }),
    };
  },
  batch: (statements) => statements.map((s) => s.run()),
};
