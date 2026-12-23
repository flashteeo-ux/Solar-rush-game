// A separate connection can copy WAL pages while the HTTP thread keeps
// servicing rooms. PASSIVE never waits for readers or other writers.
import { workerData } from 'node:worker_threads'
import { DatabaseSync } from 'node:sqlite'

const db = new DatabaseSync(workerData)
const version = db.prepare('PRAGMA data_version')
const checkpoint = db.prepare('PRAGMA wal_checkpoint(PASSIVE)')
let last
setInterval(() => {
  const current = version.get().data_version
  if (current === last) return
  const result = checkpoint.get()
  if (!result.busy && result.log === result.checkpointed) last = current
}, 1000)
