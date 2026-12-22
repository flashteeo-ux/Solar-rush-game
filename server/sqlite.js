import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

// Node adapter for the same SQL used by the hosted D1 worker.
export function openDB(file = ':memory:') {
  const sql = new DatabaseSync(file)
  sql.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;')
  const version = sql.prepare('PRAGMA user_version').get().user_version
  const migrations = ['0000_races.sql', '0001_weekly.sql']
  for (let i = version; i < migrations.length; i++) {
    const schema = readFileSync(new URL('../drizzle/' + migrations[i], import.meta.url), 'utf8')
    sql.exec('BEGIN;' + schema + '; PRAGMA user_version=' + (i + 1) + '; COMMIT;')
  }
  return {
    prepare(text) {
      const statement = sql.prepare(text)
      return {
        bind(...args) {
          return {
            first: () => statement.get(...args) ?? null,
            all: () => ({ results: statement.all(...args) }),
            run: () => ({ meta: statement.run(...args) })
          }
        }
      }
    },
    batch(items) {
      sql.exec('BEGIN')
      try {
        const result = items.map((q) => q.run())
        sql.exec('COMMIT')
        return result
      } catch (e) {
        sql.exec('ROLLBACK')
        throw e
      }
    },
    close: () => sql.close()
  }
}
