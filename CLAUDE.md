# shifolife.com: rules for every session

Shifo Life is a family brand for Uzbek people at home and abroad: care, education and media in their own language. Four fields under one name: **Shifo Abroad** (study and moving abroad), **Shifo Clinic** (online diabetes consultations, the anchor field), **Shifo Academy** (Medical English B1 to C1 for future nurses in the USA, SAT Prep, Speaking Club) and **Shifo Media** (podcasts and music in Uzbek). One site sells; behind the login, a platform runs the CRM, timetables, lessons and payments.

**Whose it is:** the Saydazamov family (co-founders Mavjuda Saydazamova, a nurse practitioner in the USA and Elio's boss, and Akmal Saydazamov). Elio is operations manager, with Maftuna as a second operations manager; he built the site and platform, coordinates the 6 teachers and approves every change. Apricus, his school, teaches the Academy lessons as a partner.

## Skills: read the matching one before you work

| Task | Skill |
|---|---|
| Any copy, page, email or visual | `shifo-brand` (`.claude/skills/`): facts, people, colours, fonts, voice, main buttons |
| Reviewing text in UZ/RU/EN | the Proofread plugin; the rules under "Languages" below come first |
| Before every preview | `shifo-qa`: its script checks the four copies of each page, every language, Uzbek apostrophes and the sitemap |
| Netlify features (Identity, Blobs, Functions) | the Netlify plugin's skills |
| UI design, accessibility, button wording | `frontend-design`, `design:accessibility-review`, `design:ux-copy` |

## Hard rules

- **Facts come from the founders, through Elio.** Prices, people, qualifications and promises are never invented or changed. Ask.
- **No medical promises.** Shifo Clinic gives consultations and recommendations; it does not prescribe medicines or promise results. Say "nurse practitioner" for Mavjuda, never "doctor".
- **Three languages everywhere:** UZ (the default), RU, EN, platform included. No English on a UZ or RU screen.
- **"Free trial" is honest here:** the Academy trial lesson really is free (online, no payment). Apricus's "never say free" rule belongs to Apricus; don't carry rules between the two brands.
- **GitHub + Netlify only.** Ask Elio before any paid service: cost, tradeoffs, the native alternative.
- **Privacy:** clinic bookings are health data and many students are young. Collect only what is needed; no tracking without consent.
- **Preview before live.** Branch `main` is production. Elio approves a deploy preview first.

## How the pages work (read before any text change)

Plain HTML, CSS and JS; no build step. Netlify publishes the repo root as it is.

- **Every public page exists four times:** the root file (e.g. `academy.html`) holds all three languages in `<span data-l="uz|ru|en">` and forwards visitors to their language; `uz/`, `ru/` and `en/` hold one-language copies with their own canonical and hreflang tags. **A text change goes into all four files**, then update the dates in `sitemap.xml`. No generator script is in the repo: ask Elio before adding one.
- **Platform pages** (`login.html`, `student.html`, `teacher.html`) exist once, at the root, with all three languages in `data-l` spans. `site.js` switches the language and saves it in localStorage (`shifo-lang`).
- Styles: `site.css` (tokens in `:root`), `app.css` (platform), `motion.css` + `motion.js` (animation). Behaviour: `site.js` (site), `app-live.js` (platform), `book.js` (booking forms). Photos: `photos/` (sizes in `photos/sizes.json`).

## Platform

- **Login:** Netlify Identity. Roles: `student`, `teacher`, `admin`, `ceo`, `manager`, plus the Speaking Club host. Check roles in the functions, never only in the browser.
- **Google Meet links (already built, 2026-12-16):** each teacher has one permanent class link, set once by the CEO, an admin or a manager (the "Class link" drawer in `app-live.js`); "Start lesson" opens it and students join from their own page. Booking a trial asks for the teacher's link and saves it for later lessons. Mavjuda's consultations have one permanent Meet link in the consultation settings (`consult/settings.link` in `functions/academy.mjs`).
- **Data:** Netlify Blobs. **Funnel steps:** Academy (one-on-one and Group classes): applied, reached, trial (trial arranged), payinfo (payment instructions sent), paid, scheduled (enrolled); Speaking Club: applied, reached, payinfo, paid; Consultations: applied, reached, paid, waitlist, scheduled; lost (not interested) at any step. Old leads may still carry confirmed or access.
- **One click does the whole job** (the goal for every new tool): enrolling a student creates the student, assigns the teacher, records the first payment and sends the login invite; booking a trial creates the account, sends the invite and puts the trial in the timetable. Keep new staff tools to this standard.
- **Functions** (`functions/`):
  - `academy.mjs`: lessons, homework (photo and audio), payments, enrolment
  - `refill.mjs`: runs every morning and keeps timetables and groups filled 5 weeks ahead
  - `submission-created.mjs`: website forms into the CRM
  - `clinic.mjs`: diabetes consultation bookings
  - `speak.mjs`: AI speaking practice
  - `course.js` + `course-data.json`: course content for signed-in users only
  - `students.js`: staff-only list of people; the CEO and admin can also fix a login's email or name (PUT) and remove a student's login (DELETE)
  - `news.js` / `travel.js`: public US government travel and health feeds, cached about an hour
- **Email:** Gmail through nodemailer (`GMAIL_USER`, `GMAIL_APP_PASSWORD`). **AI:** the Claude API (`ANTHROPIC_API_KEY`, model `claude-haiku-5-5`, must answer within Netlify's 10-second limit). Secrets live only in Netlify environment variables.
- `netlify.toml` stops server files and these notes (`CLAUDE.md`, `.claude/`) from being served, because the repo is published as it is. Keep that when you add files.

## Languages

- Uzbek is Latin script. Write oʻ and gʻ with the modifier letter ʻ (U+02BB) and the separator ʼ (U+02BC), never a plain apostrophe.
- Russian and Uzbek must read naturally, not word for word. Address the reader politely (Siz / вы).
- Keep the main button names identical across languages and through each flow (see `shifo-brand`).

## Decided by Elio (don't change without asking)

- Fonts keep loading from Google's servers (decided 2026-12-24: no self-hosting).
- The home page keeps "online, with a doctor" for the Clinic (decided 2026-12-24).

## Open questions for Elio (don't fix without asking)

- There is no README yet.

## Keep this file current

Update this file whenever structure, commands or rules change, so the next session or a programmer can continue.
