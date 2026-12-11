import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMinutes, minutesText, delegatesOf } from '../js/minutes.js';
import { newState } from '../js/store.js';
import { laurensState } from './fixtures/laurens.js';

test('a fresh convention has no minutes', () => {
  assert.deepEqual(buildMinutes(newState()), []);
});

test('delegates are attendees who are registered and members or joined tonight', () => {
  assert.equal(delegatesOf(laurensState()).length, 16);
});

test('the Laurens minutes record the whole meeting in order', () => {
  const t = minutesText(laurensState());
  assert.match(t, /Minutes of the Laurens County Libertarian Party Organizing Convention/);
  assert.match(t, /Friday, December 18, 2026/);
  assert.match(t, /called to order at 7:02 PM by Margaret Ellison/);
  assert.match(t, /16 delegates seated/);
  assert.match(t, /Margaret Ellison was elected County Chair by majority, 10 of 16 votes cast/);
  assert.match(t, /Ballot 1 for County Vice Chair: .*no majority/);
  assert.match(t, /Ballot 2 for County Vice Chair/);
  assert.match(t, /Rosa Delgado-Pinckney was elected County Vice Chair by majority, 10 of 16 votes cast/);
  assert.match(t, /Tom O'Brien was elected State Committeeman by acclamation/);
  assert.match(t, /13 delegates to the State Convention/);
  assert.match(t, /First alternate: Mia Nash \(3\)/);
  assert.match(t, /Second alternate: Ned Owens \(2\)/);
  assert.match(t, /recessed \(not adjourned\) at 8:41 PM/);
  assert.doesNotMatch(t, /adjourned at/);
  assert.match(t, /Ben Carter was appointed County Secretary/);
  assert.match(t, /No County Treasurer was appointed/);
  assert.match(t, /Second Tuesday of each month/);
  const order = ['called to order', 'credentials committee reported', 'County Chair', 'State Convention', 'recessed', 'County Committee'];
  const at = order.map(s => t.indexOf(s));
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'sections appear in meeting order');
});

test('an unresolved tie at the delegate cut-off is written down', () => {
  const s = laurensState();
  s.conv.delegates.votes.p14 = 4; // ties p13 (4)
  assert.match(minutesText(s), /Tied for the last 1 seat: Lena Moss, Mia Nash \(4 each\)/);
});

test('a reorganizing convention is titled as one', () => {
  const s = laurensState();
  s.setup.kind = 'reorg';
  assert.match(minutesText(s), /Reorganizing Convention/);
});

test('a person signed in without a name is not shown as blank or as removed', () => {
  const s = laurensState();
  s.attendees.find(a => a.id === 'p1').name = '';
  const t = minutesText(s);
  assert.match(t, /\(no name given\) was elected County Chair/);
  assert.doesNotMatch(t, /removed attendee/);
});
