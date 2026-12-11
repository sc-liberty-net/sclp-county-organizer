// Before: set up the convention, see the deadlines, work the checklist.
import { h, field, checkbox, badge, button, linkButton } from '../dom.js';
import { COUNTIES } from '../data/counties.js';
import { countyByName, deadlines } from '../rules.js';
import { LINKS, eFormUrl, intentMailto, prettyDate } from '../links.js';

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function deadlineList(state) {
  const s = state.setup;
  return h('ul', { class: 'list' }, deadlines(s.date, s.stateConventionDate, today()).map(d =>
    h('li', {},
      d.status === 'missed' ? badge('warn', d.key === 'beforeState' ? 'Too late' : 'Missed')
        : d.status === 'ok' ? badge('ok', 'Due') : badge('plain', 'Needs date'),
      h('div', { class: 'what' }, d.label, h('div', { class: 'rule', text: d.rule })),
      h('div', { class: 'when', text: d.key === 'beforeState' && d.date ? `by ${prettyDate(d.date)}` : prettyDate(d.date) }))));
}

export function render(root, state, api) {
  const s = state.setup;
  const set = fn => api.update(st => fn(st.setup));
  const county = countyByName(s.county);
  const ready = Boolean(s.county && s.date && s.time && s.organizer.email);

  const setupPanel = h('section', { class: 'panel' },
    h('div', { class: 'kicker', text: 'Step 1 · Plan it' }),
    h('h1', { text: s.county ? `${s.county} County convention` : 'Organize your county' }),
    h('p', { class: 'lead' }, 'Fill this in once. The deadlines, the E-Form and the email to the party are worked out from it, and everything saves on this device as you type.'),
    h('div', { class: 'grid' },
      h('div', { class: 'field' },
        h('label', { for: 'county', text: 'County' }),
        h('select', { id: 'county', k: 'county', onchange: e => set(x => { x.county = e.target.value; }) },
          h('option', { value: '', text: '— choose your county —' }),
          COUNTIES.map(c => h('option', { value: c.name, text: c.name, selected: c.name === s.county })))),
      h('div', { class: 'field' },
        h('span', { class: 'hint', text: 'Is the county already organized?' }),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Kind of convention' },
          button('New county', () => set(x => { x.kind = 'new'; }), s.kind === 'new' ? 'on' : '', { 'aria-pressed': String(s.kind === 'new') }),
          button('Reorganizing', () => set(x => { x.kind = 'reorg'; }), s.kind === 'reorg' ? 'on' : '', { 'aria-pressed': String(s.kind === 'reorg') }))),
      field('Convention date', s.date, v => set(x => { x.date = v; }), { type: 'date', k: 'date' }),
      field('Start time', s.time, v => set(x => { x.time = v; }), { type: 'time', k: 'time' }),
      field('Venue name and address', s.venue, v => set(x => { x.venue = v; }), { k: 'venue', wide: true, hint: 'A public place, such as a library or restaurant (Rule 5.1(b)).' }),
      field('Your name', s.organizer.name, v => set(x => { x.organizer.name = v; }), { k: 'oname', autocomplete: 'name' }),
      field('Your email', s.organizer.email, v => set(x => { x.organizer.email = v; }), { type: 'email', k: 'oemail', autocomplete: 'email' }),
      field('Your phone', s.organizer.phone, v => set(x => { x.organizer.phone = v; }), { type: 'tel', k: 'ophone', autocomplete: 'tel' }),
      field('State Convention date (if known)', s.stateConventionDate, v => set(x => { x.stateConventionDate = v; }), { type: 'date', k: 'sdate' })),
    county ? h('div', { class: 'allot' },
      h('div', { class: 'big', text: county.allotment }),
      h('div', {}, h('b', {}, `delegates to the State Convention`),
        h('div', { class: 'hint', text: `${county.name} County: ${county.pop.toLocaleString('en-US')} residents in the 2020 Census. One delegate per 6,000 residents or major fraction, plus two (Rule 7.1(b)).` }))) : null);

  const deadlinePanel = h('section', { class: 'panel' },
    h('h2', { text: 'Deadlines' }),
    s.date ? null : h('p', { class: 'muted', text: 'Enter the convention date to see your deadlines.' }),
    deadlineList(state));

  const item = (key, title, body, actions = []) => h('li', {},
    h('input', { type: 'checkbox', 'aria-label': `Done: ${title}`, k: 'done-' + key, checked: state.before.done[key],
      onchange: e => api.update(st => { st.before.done[key] = e.target.checked; }), class: 'tick' }),
    h('div', { class: 'what' }, h('b', {}, title), body ? h('div', { class: 'muted' }, body) : null,
      actions.length ? h('div', { class: 'row' }, actions) : null));

  const eform = ready ? linkButton('Open the E-Form, filled in ↗', eFormUrl(s), 'primary')
    : button('Open the E-Form ↗', null, '', { disabled: true, title: 'Fill in county, date, time and your email first' });
  const mail = ready ? linkButton('Draft the email ✉', intentMailto(s, county?.allotment ?? ''), '')
    : button('Draft the email ✉', null, '', { disabled: true });

  const checklist = h('section', { class: 'panel' },
    h('h2', { text: 'Checklist' }),
    h('ul', { class: 'list checklist' },
      item('join', 'Join the SCLP and give at least $25', 'To the state party or your county affiliate. Ask everyone who wants to serve on the county committee to do the same.',
        [linkButton('Join ↗', LINKS.join, 'small'), linkButton('Donate ↗', LINKS.donate, 'small')]),
      item('register', 'Make sure everyone taking part is registered to vote in South Carolina', 'Only registered voters who are party members can vote at the convention.',
        [linkButton('Register or check ↗', LINKS.register, 'small')]),
      item('venue', 'Book a public venue', 'A library meeting room or a restaurant works (Rule 5.1(b)).'),
      item('eform', 'Submit the event E-Form', `It opens with the event name ("${s.county || '___'} County Organizing Convention"), date, time, county and venue filled in. Leave the webpage box empty. Do this at least 30 days before the convention.`,
        [eform, ready ? null : h('span', { class: 'hint', text: 'Fill in the county, date, time and your email above first.' })]),
      item('email', 'Email the state chair and secretary right after', 'chair@sclp.org and secretary@sclp.org, with your intent to organize and the event details (Rule 5.1(a)). The draft opens in your email app.',
        [mail]),
      item('publicNotice', 'Get the word out two weeks ahead', 'The Rules require a listing on the SCLP.org events page and an email to all known party members in the county at least two weeks before (Rule 5.1(c)). Ask the state secretary to send it.'),
      item('recruit', 'Recruit', 'Family, friends, neighbors, coworkers and other local contacts. Every registered voter who joins can vote at the convention.'),
      item('bring', 'Pack for the night', 'Paper Membership Pledges for anyone joining at the meeting, this device charged, and a second device as a spare.'),
      item('offline', 'Open this page on the meeting device beforehand', 'Once opened, it keeps working without Wi-Fi. Everything you enter stays on that device.')));

  root.append(h('div', { class: 'page narrow' }, setupPanel, deadlinePanel, checklist,
    h('div', { class: 'actions' }, h('span'), button('Go to the convention ▶', () => api.go('convention'), 'primary'))));
}
