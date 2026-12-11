# SCLP County Organizer

**Live:** https://drugsforrobots.github.io/sclp-county-organizer/

A free web page that walks anyone organizing or reorganizing a South Carolina Libertarian
Party county through the convention, following the 2026 SCLP Rules:

- **Before:** the county's delegate allotment, every deadline worked out from the convention
  date, a checklist with the Join, Donate and voter-registration links, the event E-Form
  opened already filled in, and the email to the state chair and secretary drafted.
- **Convention:** run live on the night on one phone or laptop, in the order of Rule 5.3:
  call to order, sign-in, temporary officers, credentials, permanent officers, county
  officers (majority, with repeat ballots), committee members, State Convention delegates
  (plurality, ranked alternates, ties flagged), platform, recess (never adjourn), and the
  first County Committee meeting. Minutes write themselves as you go.
- **After:** everything the three Acrobat Sign forms need, box by box with Copy buttons and
  split into submissions of ten; the Clerk of Court filing steps; editable, printable minutes;
  and a backup file.

## Privacy

Everything typed into it stays on the device it runs on (the browser's own storage). Nothing
is sent anywhere. The E-Form link and the email draft carry only the organizer's own details.
Use **Download backup file** to move a convention to another device.

## Offline

Open the page once before the meeting. After that it works with no Wi-Fi.

## Updating it

1. Edit the files and run the tests: `npm test` (Node 24, no dependencies).
2. In `sw.js`, bump `CACHE` (for example `sclp-organizer-v1` to `sclp-organizer-v2`) so
   devices pick up the new version.
3. Commit and push to `main`. GitHub Pages republishes in a minute or two.

## Sources

- Delegate allotments: 2020 Census county populations (`docs/data/sc-county-pop-2020.tsv`),
  one delegate per 6,000 residents or major fraction, plus two (Rule 7.1(b)).
- Procedure and deadlines: the 2026 SCLP Rules (Rule 5) and SC Code 7-9-70, 7-9-80, 7-9-100.

It is a guide, not legal advice; each step cites the Rule it follows.

