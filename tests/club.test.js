import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDB } from '../server/sqlite.js'
import { clubApi, clubHandler } from '../server/club.js'
import { raceApi } from '../server/api.js'
import { createDraft, shareCode } from '../src/editor.js'
import { weekId } from '../src/apex.js'
async function setup(t) {
  const db = openDB()
  t.after(() => db.close())
  const join = async (name) => {
    const { code: key } = await clubApi(db, { op: 'register' })
    const send = (op, args = {}) => clubApi(db, { ...args, op, key })
    await send('name', { name })
    return Object.assign(send, { key, ...(await send('me').then(({ id }) => ({ id }))) })
  }
  return { db, a: await join('Alice'), b: await join('Bob'), c: await join('Carol') }
}
test('Club registration, access boundaries and quota', async (t) => {
  const { db, a } = await setup(t)
  assert.equal(a.key.length, 48)
  await assert.rejects(clubApi(db, { op: 'me', key: a.id }))
  const { code } = await clubApi(db, { op: 'register' })
  await assert.rejects(clubApi(db, { op: 'name', name: 'aLiCe', key: code }))
  for (let i = 0; i < 12; i++) await clubApi(db, { op: 'register' })
  await assert.rejects(clubApi(db, { op: 'register' }), { status: 429 })
  const r = await clubHandler(
    new Request('http://localhost/api/club', {
      method: 'POST',
      headers: { origin: 'http://elsewhere', 'content-type': 'application/json' },
      body: '{}'
    }),
    db
  )
  assert.equal(r.status, 403)
})
test('Club saves are private, chunked and revision-checked', async (t) => {
  const { a, b } = await setup(t)
  const payload = { records: [], xp: 100 }
  await a('save', { payload })
  const { revision } = await a('backup')
  assert.equal(await b('backup'), null)
  await assert.rejects(b('load', { revision }))
  await assert.rejects(b('erase', { revision }))
  await assert.rejects(a('save', { payload }))
  const big = { records: Array(100000).fill(40000) }
  await a('save', { payload: big, revision })
  await assert.rejects(a('save', { payload, revision }))
  const latest = await a('backup')
  assert.deepEqual(await a('load', latest), big)
  await a('erase', latest)
  assert.equal(await a('backup'), null)
})
test('Friends, private invitations and removal', async (t) => {
  const { db, a, b, c } = await setup(t)
  await a('add', { name: 'bob' })
  await assert.rejects(b('add', { name: 'alice' }))
  await assert.rejects(a('accept', { other: b.id }))
  assert.deepEqual(await c('friends'), [])
  const key = 'a'.repeat(64)
  const { code, id: pilot } = await raceApi(db, { op: 'create', key, track: 1, kit: 0 })
  const invite = { other: b.id, code, pilot }
  await assert.rejects(a('invite', invite))
  await b('accept', { other: a.id })
  await assert.rejects(c('invite', invite))
  await assert.rejects(a('invite', { ...invite, pilot: 'bad' }))
  await a('invite', invite)
  assert.equal((await b('inbox'))[0].code, code)
  await b('remove', { other: a.id })
  assert.deepEqual(await b('inbox'), [])
})
test('Clans, weekly leaderboards, routes and likes', async (t) => {
  const { a, b } = await setup(t)
  for (const p of [a, b]) await p('clan', { clan: 'CLUB' })
  assert.equal((await a('members')).length, 2)
  const week = weekId()
  for (const ms of [52000, 43000, 46000]) await b('post', { week, times: [ms, null, null] })
  await a('post', { week, times: [52000, 60000, null] })
  assert.deepEqual(
    (await a('board')).map((x) => x.total),
    [112000, 43000]
  )
  await assert.rejects(a('post', { week: week - 1, times: [50000, null, null] }))
  await a('publish', { code: shareCode(createDraft(1)), title: 'Kurzstrecke' })
  const route = (await b('routes'))[0].id
  await b('like', { route, on: true })
  assert.equal((await a('routes'))[0].likes, 1)
  await assert.rejects(b('delete', { route }))
  await a('delete', { route })
  assert.deepEqual(await b('routes'), [])
})
test('Deleting a profile requires confirmation and removes its dependent data only', async (t) => {
  const { a, b } = await setup(t)
  await a('add', { name: 'Bob' })
  await a('save', { payload: { records: [] } })
  await assert.rejects(a('closeAccount', { confirm: 'Bob' }))
  await a('closeAccount', { confirm: 'Alice' })
  await assert.rejects(a('me'), { status: 401 })
  assert.deepEqual(await b('friends'), [])
  assert.equal((await b('me')).name, 'Bob')
})
