import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINKS, eventTitle, eFormUrl, intentMailto, prettyDate } from '../js/links.js';

const laurens = {
  county: 'Laurens', kind: 'new', date: '2026-12-18', time: '18:30',
  venue: 'Laurens County Library, 1017 W Main St, Laurens SC',
  organizer: { name: 'Pat Organizer', email: 'pat@example.com', phone: '864-555-0100' },
  stateConventionDate: '',
};

test('event title follows the checklist', () => {
  assert.equal(eventTitle('Laurens'), 'Laurens County Organizing Convention');
});

test('E-Form link carries the event details in the right boxes', () => {
  const url = eFormUrl(laurens);
  assert.ok(url.startsWith(LINKS.eform + '?usp=pp_url&'));
  assert.ok(url.includes('entry.2104727571=Laurens+County+Organizing+Convention'));
  assert.ok(url.includes('entry.1810155762=2026-12-18'));
  const p = new URL(url).searchParams;
  assert.equal(p.get('entry.1226075608'), '18:30');
  assert.equal(p.get('entry.1515965600'), 'Laurens');
  assert.equal(p.get('entry.1307778045'), 'pat@example.com');
  assert.equal(p.get('entry.2118725783'), 'Pat Organizer');
  assert.equal(p.get('entry.1044121396'), '864-555-0100');
  assert.match(p.get('entry.1331743841'), /Laurens County Library, 1017 W Main St/);
  assert.equal(p.get('entry.2058812859'), null); // webpage left blank
});

test('names with apostrophes, ampersands and accents survive the E-Form link', () => {
  const s = { ...laurens, organizer: { ...laurens.organizer, name: "Seán O'Brien & Co" } };
  assert.equal(new URL(eFormUrl(s)).searchParams.get('entry.2118725783'), "Seán O'Brien & Co");
});

test('intent email goes to the chair and secretary with the details', () => {
  const s = { ...laurens, organizer: { ...laurens.organizer, name: "Seán O'Brien & Co" } };
  const m = intentMailto(s, 13);
  assert.ok(m.startsWith('mailto:chair@sclp.org,secretary@sclp.org?subject='));
  assert.ok(!m.includes('+'), 'spaces are %20, never +');
  const q = new URLSearchParams(m.split('?')[1].replace(/\+/g, '%2B'));
  assert.equal(q.get('subject'), 'Intent to organize Laurens County – Dec 18, 2026');
  const body = q.get('body');
  assert.match(body, /Seán O'Brien & Co/);
  assert.match(body, /Friday, December 18, 2026/);
  assert.match(body, /6:30 PM/);
  assert.match(body, /Laurens County Library/);
  assert.match(body, /13 delegates/);
});

test('prettyDate', () => {
  assert.equal(prettyDate('2026-12-18'), 'Dec 18, 2026');
  assert.equal(prettyDate(''), '');
});
