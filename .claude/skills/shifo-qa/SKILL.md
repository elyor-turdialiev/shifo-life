---
name: shifo-qa
description: The checks every Shifo Life change must pass before Elio sees it: the four copies of each page in step, all three languages (UZ/RU/EN) complete, Uzbek apostrophes, sitemap, phone and laptop screenshots, console errors, accessibility and platform safety. Use before every preview, deploy or handoff.
---

# Shifo Life quality checks

Elio approves every preview before it goes live, and the founders see the site after him. Neither of them should ever be the one to find a broken layout, a page left in English or a copy out of step.

## Before every preview

1. **Text check** (needs only Python): `python3 .claude/skills/shifo-qa/scripts/check.py` from the repo root. It catches:
   - a root page whose text differs from its `uz/`, `ru/` or `en/` copy
   - a language with less text than the others
   - Uzbek `o'` / `g'` typed with a plain apostrophe
   - pages missing from `sitemap.xml`
   - `netlify.toml` missing the 404 rules for `/CLAUDE.md` and `/.claude/*` (lost once on 2026-12-16 when a session committed an old copy of the file; the notes were public for about an hour)

   Fix everything it reports; it must say OK.
2. **Read the changed text in all three languages**, with the Proofread plugin, against the "Languages" rules in `CLAUDE.md` and the voice in `shifo-brand`. Check it reads naturally, the main button names are unchanged, and nothing promises a medical result.
3. **Look at it** in the built-in browser, at phone size (390 × 844) and laptop size (1440 × 900), in UZ, RU and EN. For a local look, serve the repo root with `python3 -m http.server 8000` (forms and the platform need the Netlify deploy preview). Check:
   - no sideways scroll on the phone
   - even cards and readable text
   - long Uzbek and Russian words wrap cleanly
   - animations reach their final state, and also with reduced motion turned on
4. **Console:** no errors on any changed page.
5. **Accessibility (WCAG 2.1 AA):**
   - text contrast at least 4.5:1 (garnet on rose included)
   - visible keyboard focus
   - tap targets at least 44 × 44 px
   - alt text on images
   - form fields with labels and clear errors
6. **Platform work, as well:**
   - roles are checked in the function, not only in the browser
   - inputs are validated
   - no secret reaches the browser
   - test with a student, a teacher and a staff account: none sees another's data
   - one-click flows (enrol, book a trial) still do every part of their job

## Report to Elio

Keep it short:
- the deploy preview link
- what changed
- anything that needs his or the founders' decision or content

Number any steps he has to do himself and give them one at a time.
