# Sebastian Newby — BRR Training Landing Page

**Live:** https://sebastian-newby-landing.vercel.app
**Repo:** https://github.com/Jmbazira/sebastian-newby-landing (private)

A single-file, dependency-free landing page. Open `index.html` in a browser or upload the
whole folder to any host (Netlify, Vercel, cPanel, S3, a WordPress subdirectory — anything
that serves static files). No build step.

## Deploying changes

`git push` writes to **two** repositories at once. `origin` carries two push URLs, so
one command keeps both in sync:

| Repo | Role |
|---|---|
| `Devliamwiseo/sebastian-newby-landing` | Canonical — work account, the one to treat as the source. |
| `Jmbazira/sebastian-newby-landing` | Personal mirror. **Vercel currently deploys from this one.** |

Note the mismatch: the canonical repo is not yet the deploy source. It does not matter
day to day, because one push writes to both and they always hold the same commit — but
it means **the personal repo must not be archived or deleted** while Vercel points at
it, or deploys stop while pushes keep succeeding. Rebinding Vercel to the canonical repo
(Settings → Git → Disconnect, then Connect) removes that dependency when convenient.

Fetch comes from `Devliamwiseo` only — that is the source of truth. `personal` also
exists as a separate remote if you ever need to push there alone.

Vercel is connected to the canonical repo, so **pushing to `main` deploys to production
automatically** — usually live within ~10 seconds:

```bash
git add -A
git commit -m "your message"
git push
```

Two things that fail quietly here, both worth knowing:

- **Pushing does not prove deploying.** If Vercel's git connection is ever pointed at
  the wrong repo, pushes succeed and the site simply stops updating, with nothing
  reporting a problem. After any change to the Vercel/GitHub link, push something
  trivial and confirm a deployment appears with a current timestamp.
- **The mirror needs access.** `Devliamwiseo` is a collaborator on the personal repo.
  Revoke that and the push to the mirror errors while the canonical one succeeds — git
  does report it, but it is easy to miss in the output and the two then drift apart.
  While Vercel deploys from the mirror, that also stops deployments.

To deploy without going through git, run `npx vercel deploy --prod` from this directory.

Two URL shapes exist and they behave differently:

- `sebastian-newby-landing.vercel.app` — the **production alias**, publicly viewable.
  This is the one to share.
- `sebastian-newby-landing-<hash>...vercel.app` — per-deployment URLs, which sit behind
  Vercel's deployment protection and return a `302` to a login wall for anyone not on the
  Vercel account. Don't share these; they'll look broken to outsiders.

For a custom domain, add it under the project's Settings → Domains in the Vercel dashboard.

```
NPF/
├── index.html     ← landing page
├── quiz.html      ← 8-question investor assessment
├── README.md
└── assets/
    ├── styles.css ← all shared styles (design tokens at the top)
    ├── site.js    ← nav, scroll reveal, placeholders, post-video CTA
    ├── quiz.js    ← quiz questions, options, scoring, submission stub
    ├── favicon.svg
    ├── quiz/      ← 32 option images (add)
    ├── case-liam.jpg           (add)
    ├── case-abi.jpg            (add)
    ├── sebastian-seated.jpg    (add)
    ├── sebastian-standing.jpg  (add)
    └── og-image.jpg            (add)
```

## 1. Images

The four landing-page photos are in place (supplied 2026-08-05, converted from PNG to JPEG).
Only the social share image is still outstanding.

| File | Where it appears | Supplied | Rendered slot |
|---|---|---|---|
| `case-liam.jpg` | Case study card 1 | 550 × 731 | 563 × 281 (2:1 crop) |
| `case-abi.jpg` | Case study card 2 | 662 × 877 | 563 × 281 (2:1 crop) |
| `sebastian-seated.jpg` | "In 22 minutes" | 1400 × 1369 | 520 square |
| `sebastian-standing.jpg` | "This is for you if" | 512 × 763 | 520 × 780 portrait |
| `og-image.jpg` | Social share preview | **still needed** | 1200 × 630 |

**Resolution note.** The two case photos and `sebastian-standing.jpg` are roughly 1× for
their slots (550–662 px wide filling ~520–563 px), so they'll look slightly soft on retina
screens. If higher-resolution originals exist, drop them in over the top — same filenames,
no code change. `sebastian-seated.jpg` has plenty of resolution.

**Crops.** The case sources are portrait but the design crops them to a flush 2:1 band, so
`object-position: 50% 38%` biases the window upward to keep faces in frame. The two split
sections deliberately use different ratios — square for "In 22 minutes", portrait for
"This is for you if" — matching the design.

Any image that goes missing still falls back to a striped placeholder printing its filename.

The portrait and case-study images are desaturated in CSS (`filter:grayscale(1)`) to match
the design — supply colour originals and the page handles it. Remove that filter in the
`.case__media img` / `.split__media img` rules if you'd rather keep colour.

## 2. The video — already connected

The VSL is embedded in the hero (Livid, `c-ZS2FRM2j_q`). The player supplies its own
thumbnail and play button, so no poster image is needed. To swap the video later, change
only the iframe `src` in `index.html`:

```html
<div class="player">
  <iframe src="https://livid.com/embed/c-ZS2FRM2j_q" ...></iframe>
</div>
```

The surrounding `.player` div supplies the 16:9 ratio, rounded corners, border and shadow,
so the raw embed snippet's own `padding:56.25%` wrapper isn't needed — don't paste it back
in or you'll get a double aspect-ratio box.

Two deliberate changes from the snippet as supplied:

- **`title` was changed** from "Sebs VSL Draft 1" to a descriptive public-facing title.
  The iframe title is read aloud by screen readers, so an internal draft name shouldn't ship.
- **`style` attributes were replaced by the stylesheet** (`.player iframe`), same result.

Note the player loads with the page rather than on click. That's one click to play, but it
does mean a third-party request on every page load — if the client needs consent-gating for
GDPR, that's the thing to revisit.

## 3. Point the CTAs at the funnel

Quiz CTAs are wired to `quiz.html` (nav, mobile drawer, the solution-section button, and
the button that appears after the video). The remaining `href="#watch"` links scroll to the
video, which is intended.

Footer links point to `/privacy-policy`, `/terms-of-service`, `/contact` — update to match
the client's site structure.

## 4. Copy and compliance notes

- FCA small print sits in the footer (`.foot-legal`) alongside the standard repossession
  warning. Have the client's compliance sign-off on the exact wording before launch — the
  text there is drawn from the mockup and is a starting point, not legal advice.
- The educational-purposes disclaimer above the training CTA is required alongside the
  client result figures; keep it if the deal numbers stay.
- Copyright year in the footer is hardcoded to 2026.

## Design tokens

All colours, fonts, spacing and radii live in the `:root` block at the top of
[`assets/styles.css`](assets/styles.css) — change a brand colour in one place and it
propagates across every page:

| Token | Value | Use |
|---|---|---|
| `--navy` | `#193153` | Primary brand / dark sections |
| `--navy-deep` | `#12253F` | Footer legal bar |
| `--yellow` | `#DCD232` | Accent, primary buttons, highlights |
| `--cream` | `#FAF6F3` | Light section background |
| `--amber` | `#C79A16` | Stat highlights ("Recycled", "£6k/mo") |

Type: Poppins (headings) + Inter (body), loaded from Google Fonts. To self-host for
GDPR/performance, download both and swap the `<link>` for an `@font-face` block.

## Technical

- Responsive at 980px and 760px breakpoints; mobile nav drawer below 760px.
- Sticky header, scroll-reveal animations via `IntersectionObserver`.
- The quiz CTA under the video is revealed by real playback events (Player.js), not a timer.
- Accessibility: semantic landmarks, alt text, `aria-expanded` on the menu toggle, visible
  focus rings, and full `prefers-reduced-motion` support.
- No frameworks, no build tooling, no external requests except Google Fonts.


---

## The quiz (`quiz.html`)

Eight questions with image-card answers, built natively to match the approved design.
Questions, options, scoring and the submission hook all live in one file:
[`assets/quiz.js`](assets/quiz.js).

### Option images — 32 needed

Drop them into `assets/quiz/` using the filenames in the `QUIZ` array (`q1-…` through
`q8-…`). Recommended size **640 × 400** (cards render at 16:10). Until a file exists the
card shows a striped placeholder printing the expected filename, so nothing looks broken.

### Advancing

Clicking an answer moves to the next question on its own after a 320ms pause — long enough
for the selected state to register so the click doesn't feel swallowed. Change
`ADVANCE_DELAY` in `assets/quiz.js` to retime it.

Advancing is suppressed for one case only: arrow-key navigation. Keyboard users move through
radio options with the arrows, and advancing there would skip the question before they'd read
the rest. They select with the arrows and confirm with **Next question** — which is why that
button stays rather than being removed.

`lastInteraction` tracks how the selection was made (`pointerdown`/`touchstart` vs `keydown`).
It deliberately does **not** test `event.detail`: touch taps and some trackpad clicks report
`detail === 0`, so a detail-based guard silently never advances on those devices.

Both `click` (on the label) and `change` (on the input) are wired, so it works however the
option was activated, and re-clicking an already-selected answer after going Back still
advances — a plain `change` listener wouldn't fire there at all.

Verified against real browser input via the DevTools protocol: mouse click advances, touch tap
advances, arrow keys don't.

### Cache busting

Asset links carry a version query (`styles.css?v=3`, `quiz.js?v=3`). **Bump the number in
both HTML files whenever you edit a CSS/JS file**, otherwise browsers — and Vercel's CDN —
will keep serving the old copy and your change won't appear.

### Scoring

Each option has `pts` (1–4) and each question a `weight`. The Investment Readiness Score is
the weighted total as a percentage of the maximum. Questions with `weight: 0` (goal,
outcome) are profiling only and don't move the score.

Current weights — capital 3, situation 3, experience 2, timeline 2, model 1, challenge 1.
**These are a sensible starting model, not client-supplied.** Change the numbers in
`assets/quiz.js` to retune; nothing else needs touching.

### Submission

`submitQuiz(data)` in `assets/quiz.js` currently logs the payload and stashes it in
`sessionStorage` for the result page. It receives the complete answers plus the score.
Replace its body with a `fetch()` to your endpoint (email service, CRM, Typeform API)
when the destination is decided.

### Two gaps in the approved design

1. **Question 6, third option has no label** in the mockup. I've used
   *"Understanding the numbers"*, inferred from its image (spreadsheets/analysis).
   Confirm the intended wording.
2. **Question 8's button reads "Next question"** in the mockup, but it's the last question.
   I've used *"See my result"*, since it leads to the Result page.

### Palette corrected to the design

Colours were sampled from the approved design and the tokens updated. The previous values
were noticeably off:

| Token | Was | Now (from design) |
|---|---|---|
| `--navy` | `#16294A` | `#193153` |
| `--yellow` | `#F5DB4C` | `#DCD232` |
| `--cream` | `#FAF6F0` | `#FAF6F3` |

This affects both pages, since they share `assets/styles.css`. Revert the three values in
`:root` to undo.

### Logo

The nav mark is my trace of the design's glyph. Replace the `<svg>` path in both pages with
the real logo file when you have it.

---

## The funnel (result / booking / waitlist / thank-you)

All four post-quiz pages are built from the approved design. Behaviour lives in
[`assets/pages.js`](assets/pages.js); each block no-ops unless its page is loaded, so one
file serves all four.

### Flow

```
quiz.html ──► result.html ──► booking.html ──► thank-you.html
                   │
                   └────────► waitlist.html      (readiness < 70)
```

State is passed in `sessionStorage`: `npf_quiz` (score + answers) and `npf_booking`
(chosen date/time + details). Opening `result.html` cold shows a "no assessment found"
state pointing at the quiz rather than a broken dial.

**`QUALIFY = 70`** in `assets/pages.js` is the readiness threshold that decides booking vs
waitlist. It's my assumption, not client-supplied — change the one constant to retune.
The score bands (`Investment Ready` / `Nearly There` / `Early Stage`) sit beside it.

### Booking page

The calendar is **live, not hardcoded** — it opens on the current month, offers weekdays
only, blocks past dates, marks today, and won't page back before this month. The design
mockup showed August 2026 with a hardcoded selection; that's now generated.

Time slots are the six in the design (`SLOTS` in `pages.js`). Both forms validate on submit
with inline errors, and nothing is posted anywhere yet — see `send()`.

### Thank-you page

Shows the date and time actually chosen on the booking page. **"Add to calendar" genuinely
works** — it builds an `.ics` file inline as a data URI, so no third-party service is
needed. Opened directly without a booking, it falls back to "Date to be confirmed".

The design's mockup showed a fixed "Thursday, 24 July 2025"; that's now dynamic.

### A second yellow

The design uses two accent yellows, both sampled from it:

| Token | Value | Use |
|---|---|---|
| `--yellow` | `#DCD232` | Buttons, highlights, ticks |
| `--gold` | `#E8C840` | The full-bleed "Be First In Line" block only |

## Still to build

Nothing from the approved design. Remaining work is content and integrations:
`og-image.jpg`, the 32 quiz option photos, the real logo SVG, and wiring `send()` /
`submitQuiz()` to a destination.
