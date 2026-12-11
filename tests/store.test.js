import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newState, load, save, exportJson, importJson, reset, KEY, removeAttendee, rolesOf } from '../js/store.js';

test('someone who got votes or holds a role is reported, so they are not removed by mistake', () => {
  const s = laurensState();
  assert.deepEqual(rolesOf(s, 'p1'), ['temporary president', 'credentials committee', 'convention president', 'votes for County Chair', 'delegate votes']);
  assert.deepEqual(rolesOf(s, 'p6'), ['committee member', 'delegate votes', 'County Secretary']);
  assert.deepEqual(rolesOf(s, 'p17'), []);
});
import { laurensState } from './fixtures/laurens.js';
import { tallyDelegates, majority } from '../js/rules.js';

test('removing an attendee takes them out of every vote and role', () => {
  const s = laurensState();
  removeAttendee(s, 'p1'); // chair winner, temp & permanent president, top delegate
  assert.equal(s.attendees.some(a => a.id === 'p1'), false);
  assert.equal(s.conv.temp.president, null);
  assert.equal(s.conv.permanent.president, null);
  assert.equal(s.conv.temp.credentials.includes('p1'), false);
  assert.equal('p1' in s.conv.offices.chair.ballots[0], false);
  assert.equal(s.conv.offices.chair.nominees.includes('p1'), false);
  assert.notEqual(majority(s.conv.offices.chair.ballots[0]).winner, 'p1');
  assert.equal('p1' in s.conv.delegates.votes, false);
  assert.equal(s.conv.delegates.nominees.includes('p1'), false);
  assert.equal(tallyDelegates(s.conv.delegates.votes, 13).elected.includes('p1'), false);
  removeAttendee(s, 'p6'); // county secretary, additional member
  assert.equal(s.committee.secretary, null);
  assert.equal(s.conv.additionalMembers.includes('p6'), false);
});

function memoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    _map: m,
  };
}

test('a fresh state has the expected shape', () => {
  const s = newState();
  assert.equal(s.v, 1);
  assert.equal(s.tab, 'before');
  assert.equal(s.step, 1);
  assert.deepEqual(s.attendees, []);
  assert.deepEqual(Object.keys(s.conv.offices), ['chair', 'viceChair', 'stateCommittee']);
  assert.deepEqual(s.conv.offices.chair, { nominees: [], ballots: [] });
  assert.equal(s.minutesOverride, null);
  assert.deepEqual(s.after, { done: {} });
});

test('survives reload', () => {
  const storage = memoryStorage();
  const s = newState();
  s.tab = 'convention';
  s.step = 6;
  s.conv.offices.chair = { nominees: ['x'], ballots: [{ x: 7 }] };
  save(storage, s);
  assert.deepEqual(load(storage), s);
});

test('empty storage loads a new state', () => {
  assert.deepEqual(load(memoryStorage()), newState());
});

test('backup round-trips, and a foreign file is refused', () => {
  const s = newState();
  s.setup.county = 'Laurens';
  assert.deepEqual(importJson(exportJson(s)), s);
  assert.throws(() => importJson('{"foo":1}'), /Not an SCLP organizer backup/);
  assert.throws(() => importJson('not json'), /Not an SCLP organizer backup/);
});

test('corrupted storage is kept aside, never silently discarded', () => {
  const storage = memoryStorage();
  storage.setItem(KEY, '{broken');
  assert.deepEqual(load(storage), newState());
  assert.equal(storage.getItem(KEY + '-corrupt'), '{broken');
});

test('an older saved state gains fields added later', () => {
  const storage = memoryStorage();
  const old = newState();
  delete old.after;
  storage.setItem(KEY, JSON.stringify(old));
  assert.deepEqual(load(storage).after, { done: {} });
});

test('reset clears the saved convention', () => {
  const storage = memoryStorage();
  const s = newState();
  s.setup.county = 'Laurens';
  save(storage, s);
  assert.deepEqual(reset(storage), newState());
  assert.equal(storage.getItem(KEY), null);
});
