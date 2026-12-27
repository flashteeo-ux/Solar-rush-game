import { hash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

// Node adapter for the same SQL used by the hosted D1 worker.
export function openDB(file = ':memory:') {
  const sql = new DatabaseSync(file)
  sql.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;')
  // Avoid long automatic WAL checkpoints on the request path during busy
  // races. Retain a fallback threshold if the maintenance worker stops.
  sql.exec('PRAGMA wal_autocheckpoint=8192')
  const version = sql.prepare('PRAGMA user_version').get().user_version
  const migrations = [
    '0000_races.sql',
    '0001_weekly.sql',
    '0002_club.sql',
    '0003_series.sql',
    '0004_horizon.sql'
  ]
  for (let i = version; i < migrations.length; i++) {
    const schema = readFileSync(new URL('../drizzle/' + migrations[i], import.meta.url), 'utf8')
    sql.exec('BEGIN;' + schema + '; PRAGMA user_version=' + (i + 1) + '; COMMIT;')
  }
  // Reuse statements and group concurrent single-row race updates. Resolve
  // requests only after commit, without changing SQLite durability settings.
  const statements = new Map()
  let pending = []
  function flush() {
    const group = pending
    pending = []
    try {
      sql.exec('BEGIN')
      const results = group.map((x) => x.q.run())
      sql.exec('COMMIT')
      group.forEach((x, i) => x.resolve([results[i]]))
    } catch (err) {
      if (sql.isTransaction) sql.exec('ROLLBACK')
      for (const x of group) x.reject(err)
    }
  }
  return {
    localId(key) {
      return hash('sha256', key).slice(0, 32)
    },
    drive(q) {
      if (file === ':memory:') return [q.run()]
      return new Promise((resolve, reject) => {
        if (!pending.length) setTimeout(flush, 8)
        pending.push({ q, resolve, reject })
      })
    },
    prepare(text) {
      let statement = statements.get(text)
      if (!statement) {
        statement = sql.prepare(text)
        if (statements.size < 96) statements.set(text, statement)
      }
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
    close: () => {
      sql.close()
    }
  }
}
