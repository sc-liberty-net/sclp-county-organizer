import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTIES } from '../js/data/counties.js';
import { allotment, countyByName, deadlines, majority, tallyDelegates, pages } from '../js/rules.js';

const byKey = list => Object.fromEntries(list.map(d => [d.key, d]));

test('deadlines for Laurens on Dec 18, seen from Dec 11, with no State Convention date', () => {
  const d = byKey(deadlines('2026-12-18', null, '2026-12-11'));
  assert.equal(d.notify.date, '2026-11-18');
  assert.equal(d.notify.status, 'missed');
  assert.equal(d.publicNotice.date, '2026-12-04');
  assert.equal(d.publicNotice.status, 'missed');
  assert.equal(d.beforeState.status, 'unknown');
  assert.equal(d.listsDue.date, '2027-01-17');
  assert.equal(d.listsDue.status, 'ok');
});

test('a convention less than 30 days before the State Convention is flagged', () => {
  const d = byKey(deadlines('2026-12-18', '2027-01-10', '2026-12-11'));
  assert.equal(d.beforeState.date, '2026-12-11');
  assert.equal(d.beforeState.status, 'missed');
  const ok = byKey(deadlines('2026-12-18', '2027-03-01', '2026-12-11'));
  assert.equal(ok.beforeState.status, 'ok');
});

test('deadlines tolerate a blank convention date', () => {
  const d = byKey(deadlines('', '', '2026-12-11'));
  assert.equal(d.notify.status, 'unknown');
  assert.equal(d.listsDue.status, 'unknown');
});

test('majority needs more than half the votes cast', () => {
  assert.deepEqual(majority({ a: 7, b: 4 }), { cast: 11, needed: 6, winner: 'a' });
  assert.equal(majority({ a: 5, b: 5, c: 1 }).winner, null);
  assert.equal(majority({ a: 6, b: 6 }).winner, null);
});

test('a lone nominee with no counts is elected by acclamation', () => {
  assert.deepEqual(majority({ a: 0 }), { cast: 0, needed: 0, winner: 'a' });
  assert.equal(majority({}).winner, null);
});

test('credentialing later does not alter earlier ballots', () => {
  const ballot = { a: 7, b: 4 };
  const attendees = [{ id: 'a' }, { id: 'b' }];
  const first = majority(ballot);
  attendees.push({ id: 'late' });
  assert.deepEqual(majority(ballot), first);
  assert.deepEqual(ballot, { a: 7, b: 4 });
});

test('delegate tally elects the top N by plurality and ranks the rest as alternates', () => {
  const votes = {};
  for (let i = 1; i <= 15; i++) votes['n' + i] = 20 - i; // n1=19 ... n15=5
  const r = tallyDelegates(votes, 13);
  assert.equal(r.elected.length, 13);
  assert.deepEqual(r.alternates, ['n14', 'n15']);
  assert.deepEqual(r.tied, []);
});

test('a tie at the cut-off is flagged, not silently elected', () => {
  const r = tallyDelegates({ a: 3, b: 2, c: 2, d: 1 }, 2);
  assert.deepEqual(r.elected, ['a']);
  assert.deepEqual(r.tied, ['b', 'c']);
  assert.equal(r.tiedSeats, 1);
  assert.deepEqual(r.alternates, ['d']);
});

test('fewer nominees than seats: one vote elects, zero votes never does', () => {
  const r = tallyDelegates({ a: 1, b: 0 }, 13);
  assert.deepEqual(r.elected, ['a']);
  assert.deepEqual(r.alternates, []);
  assert.deepEqual(r.tied, []);
});

test('a tie wholly inside the elected seats is not a problem', () => {
  const r = tallyDelegates({ a: 5, b: 5, c: 1 }, 2);
  assert.deepEqual(r.elected, ['a', 'b']);
  assert.deepEqual(r.tied, []);
  assert.deepEqual(r.alternates, ['c']);
});

test('pages splits rows into forms of ten', () => {
  assert.deepEqual(pages(Array.from({ length: 13 }, (_, i) => i)).map(p => p.length), [10, 3]);
  assert.deepEqual(pages([]), []);
});

test('allotment follows Rule 7.1(b): one per 6,000 or major fraction, plus two', () => {
  assert.equal(allotment(67539), 13);   // Laurens
  assert.equal(allotment(8039), 3);     // Allendale
  assert.equal(allotment(525534), 90);  // Greenville
  assert.equal(allotment(9000), 3);     // exactly half is not a major fraction
  assert.equal(allotment(9001), 4);
});

test('all 46 counties carry 2020 Census populations that sum to the state total', () => {
  assert.equal(COUNTIES.length, 46);
  assert.equal(COUNTIES.reduce((s, c) => s + c.pop, 0), 5118425);
  assert.equal(COUNTIES.reduce((s, c) => s + allotment(c.pop), 0), 943);
});

test('with no seats known, nobody is elected and nothing crashes', () => {
  assert.deepEqual(tallyDelegates({ a: 3, b: 1 }, 0), { elected: [], tied: [], tiedSeats: 0, alternates: ['a', 'b'] });
});

test('countyByName returns the county with its allotment', () => {
  assert.deepEqual(countyByName('Laurens'), { name: 'Laurens', pop: 67539, allotment: 13 });
  assert.equal(countyByName('Nowhere'), undefined);
});
