# Sebastian Newby — BRR Training Landing Page

**Live:** https://sebastian-newby-landing.vercel.app
**Repo:** https://github.com/Jmbazira/sebastian-newby-landing (private)

A single-file, dependency-free landing page. Open `index.html` in a browser or upload the
whole folder to any host (Netlify, Vercel, cPanel, S3, a WordPress subdirectory — anything
that serves static files). No build step.

## Deploying changes

The Vercel project is connected to the GitHub repo, so **pushing to `main` deploys to
production automatically** — usually live within ~10 seconds:

```bash
git add -A
git commit -m "your message"
git push
```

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
├── index.html     ← the entire page (HTML + CSS + JS inline)
├── README.md
└── assets/
    ├── favicon.svg
    ├── case-liam.jpg           (add)
    ├── case-abi.jpg            (add)
    ├── sebastian-seated.jpg    (add)
    ├── sebastian-standing.jpg  (add)
    └── og-image.jpg            (add)
```

## 1. Add the images

Drop the files into `assets/` using the exact filenames above — no code changes needed.
Until a file exists, that slot renders a striped placeholder printing the filename and
recommended size, so nothing looks broken.

| File | Where it appears | Suggested size |
|---|---|---|
| `case-liam.jpg` | Case study card 1 | 800 × 550 |
| `case-abi.jpg` | Case study card 2 | 800 × 550 |
| `sebastian-seated.jpg` | "In 22 minutes" section | 800 × 1000 |
| `sebastian-standing.jpg` | "This is for you if" section | 800 × 1000 |
| `og-image.jpg` | Social share preview | 1200 × 630 |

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

Every call to action currently scrolls to the video (`href="#watch"`). Swap the ones that
should go to the quiz/funnel for real URLs:

- Nav "Watch Now"
- Hero video
- "See the full breakdown in the training"
- "Watch the free training" (× 2)
- **"Watch the training and take the quiz"** — this is the one that most likely needs the
  external quiz/Typeform URL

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

All colours, fonts, spacing and radii live in the `:root` block at the top of the `<style>`
tag — change a brand colour in one place and it propagates:

| Token | Value | Use |
|---|---|---|
| `--navy` | `#16294A` | Primary brand / dark sections |
| `--navy-deep` | `#112039` | Footer legal bar |
| `--yellow` | `#F5DB4C` | Accent, primary buttons, highlights |
| `--cream` | `#FAF6F0` | Light section background |
| `--amber` | `#C79A16` | Stat highlights ("Recycled", "£6k/mo") |

Type: Poppins (headings) + Inter (body), loaded from Google Fonts. To self-host for
GDPR/performance, download both and swap the `<link>` for an `@font-face` block.

## Technical

- Responsive at 980px and 760px breakpoints; mobile nav drawer below 760px.
- Sticky header, scroll-reveal animations via `IntersectionObserver`, click-to-load video.
- Accessibility: semantic landmarks, alt text, `aria-expanded` on the menu toggle, visible
  focus rings, and full `prefers-reduced-motion` support.
- No frameworks, no build tooling, no external requests except Google Fonts.
