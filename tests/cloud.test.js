import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
test('Club: RLS isolates guests, saves and invitations, enforces best times', async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  const [a, b, c] = [1, 2, 3].map((i) => '00000000-0000-4000-a000-00000000000' + i)
  const q = async (s) => (await db.query(s)).rows
  await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}'),('${c}');
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated; create publication supabase_realtime;`)
  await db.exec(readFileSync('supabase/migrations/20261223142000_apex.sql', 'utf8'))
  await db.exec('set role anon')
  await assert.rejects(q('select * from sr_pilots'))
  const login = (id) => db.exec(`reset role;set role authenticated;set test.uid='${id}'`)
  for (const id of [a, b, c]) {
    await login(id)
    await q(`insert into sr_pilots(name) values ('Racer${id.slice(-1)}')`)
  }
  await login(a)
  await q(`insert into sr_saves(payload) values ('{}')`)
  const old = (await q('select revision from sr_saves'))[0].revision
  await q(`update sr_saves set payload='{"xp":20}'`)
  assert.notEqual((await q('select revision from sr_saves'))[0].revision, old)
  await q(`insert into sr_friends(recipient) values ('${b}')`)
  assert.deepEqual(await q('update sr_friends set accepted=true returning *'), [])
  const invite =
    `insert into sr_invites(recipient,code) values ('${b}','ABC123') on conflict(sender,recipient) do update set code=excluded.code`.replace(
      'ABC123',
      'ABC223'
    )
  await assert.rejects(q(invite))
  await login(b)
  assert.deepEqual(await q('select * from sr_saves'), [])
  assert.deepEqual(await q('delete from sr_saves returning *'), [])
  await q('update sr_friends set accepted=true')
  await login(a)
  await q(invite)
  await q(invite)
  await login(c)
  assert.deepEqual(await q('select * from sr_invites'), [])
  await assert.rejects(q(invite))
  await login(b)
  assert.equal((await q('select * from sr_invites')).length, 1)
  const week = Math.floor((Date.now() / 1000 - 345600) / 604800)
  for (const ms of [40000, 30000, 45000])
    await q(
      `insert into sr_times(season,leg,ms) values (${week},1,${ms}) on conflict(pilot,season,leg) do update set ms=excluded.ms`
    )
  assert.equal((await q('select ms from sr_times'))[0].ms, 30000)
})
test('Only the registration service may consume quota. A full bucket leaves other clients available.', async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec('create role anon;create role authenticated;create role service_role;')
  await db.exec(readFileSync('supabase/migrations/20261224103000_registration.sql', 'utf8'))
  const attempt = async (id) =>
    (await db.query('select sr_allow_registration($1) allowed', [id])).rows[0].allowed
  for (const role of ['anon', 'authenticated']) {
    await db.exec('reset role;set role ' + role)
    await assert.rejects(attempt('client'))
  }
  await db.exec('reset role;set role service_role')
  for (let i = 0; i < 16; i++) assert.equal(await attempt('client'), true)
  assert.equal(await attempt('client'), false)
  assert.equal(await attempt('other'), true)
})
