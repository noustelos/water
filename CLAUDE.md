# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Marketing landing page + lightweight backend for a pool/spa care business. The brand is **"Water Cycle System"** (domain `watercyclesystem.gr`, contact `info@watercyclesystem.gr`) — use it everywhere in user-facing copy. The only remaining "Noustelos" references are the **web developer's attribution credit** in the footer and privacy modal (`Website by Noustelos Studio`, `noustelos.gr`) — a different entity (the studio that built the site); leave those intact. 

Two static pages generated from one template: English at `/` (`public/index.html`) and Greek at `/el/` (`public/el/index.html`), with a contact form and an on-demand Gradio AI chat.

**The texts in `src/content/en.json` and `src/content/el.json` are approved by the client. Do not reword them.** The phone numbers are real.

## Commands

```bash
npm run build      # node build.mjs — regenerates both pages; run after ANY change in src/, css or js
npm run dev        # local server on http://localhost:3000
```

There is no test suite, no framework, no minifier and no Tailwind.

## How the site is built

- `src/template.html` — the one page template, `{{key}}` placeholders. An unknown key fails the build.
- `src/content/en.json`, `el.json` — client-approved copy. `src/content/ui.json` — metadata, placeholders, button and status words per language.
- `src/cycle.svg`, `src/lamp.svg` — drawings inlined into the template.
- `public/css/site.css`, `public/js/site.js` — hand-written, served as they are.
- `public/index.html`, `public/el/index.html` — **generated, never edit by hand**, but committed, because the host serves `public/` without a build.

Cache-busting is automatic: `?v=` is a hash of the CSS and JS. Fonts (Sofia Sans, Sofia Sans Extra Condensed, OFL) are self-hosted in `public/fonts/`.

## Deployment

The site is the **Cloudflare Pages** project `water` (`water-cse.pages.dev`): repo `noustelos/water`, production branch `main` (every push deploys), root directory `public`, no build command. So run `npm run build` and commit the result before pushing. `.github/workflows/deploy-pages.yml` is left over from GitHub Pages. `server.js` + `deploy.sh` are not in use.

**Contact form:** `POST /api/contact` is a separate Worker, `wcs-contact` (`workers/contact/`), on routes for the apex and `www`. It sends with Cloudflare Email Service (free, only to verified destination addresses). It is **not** deployed by a push: `cd workers/contact && npx wrangler deploy`. If it does not answer with JSON, `site.js` falls back to a prefilled `mailto:`.

**Email:** `info@watercyclesystem.gr` is forwarded by Cloudflare Email Routing. The recipient is temporary, until the client gives his own inbox. To change it: verify the new destination address, edit the routing rule for `info`, and run `npx wrangler secret put TO` in `workers/contact`. Never write the address in this repo, it is public. Leave the Resend records (`send.`, `resend._domainkey`) alone.

## Backend (`server.js`) — not in use, kept for reference

Express static server + one API route. Key behaviors:

- `POST /api/contact` sends a lead email via **Resend** to `info@watercyclesystem.gr`. All user input is passed through `escapeHtml()` before being interpolated into the email HTML.
- **Honeypot**: a `website` field in the body that, if filled, returns a fake success (`200`) without sending — silently drops bots.
- **Rate limiting**: in-memory `Map` keyed by IP, 5 requests / 10 min, with a periodic sweep to evict stale buckets. Resets on restart (not distributed). Relies on `app.set('trust proxy', 1)` so `req.ip` is the real client behind Nginx — without it, every visitor shares one bucket.
- **Email-config gating**: in production a missing/dummy `RESEND_API_KEY` returns `503`; in development it returns a fake success so the form is testable without sending real mail.
- `app.get('*')` falls back to `index.html`.

Env vars (`.env`, see `.env.example`): `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `PORT`, `NODE_ENV`. Production behavior keys off `NODE_ENV === 'production'` (enables HSTS, asset caching, stricter email gating).

## Frontend (`public/js/site.js`)

Menu, service preselect, depth-marker highlight, privacy `<dialog>`, cookie notice, chat, contact form, and the WebGL waterline. The chat (`https://nik-greek-water.hf.space`) is an iframe that loads **only when the visitor opens it** (`<gradio-app>` fails on CORS); do not preload or warm it up.

## Reel (`public/video/`)

A 24-second vertical film per language (`reel-en.mp4`, `reel-el.mp4`, about 3.6 MB each), opened from the hero button in `<dialog id="reel">`. The video and its poster load **only on click**; do not autoplay or preload it. The call button appears when the film ends. Keep files well under Cloudflare Pages' 25 MiB limit.

## Static discovery files

Served at the site root from `public/` (by both deploy targets), so no cache-busting/minify applies: `robots.txt`, `sitemap.xml`, `site.webmanifest`, and `llms.txt` (an [llmstxt.org](https://llmstxt.org) business summary for LLM crawlers; `robots.txt` points to it). Keep these in sync with the live content (URL, services, contact) when it changes.

## Design: "Ίσαλος" (waterline)

The page is a pool in cross-section. `--p` in `site.css` is the waterline: photo above, water below, deepening down to the contact form and the mosaic floor. The headline is cut at exactly `--p` (`.47em`): `h1` shows the dry top half, `.wet` (aria-hidden copy) the refracted lower half. Keep both texts identical. Left wall = depth markers = navigation (hidden below 900px, where markers move into the sections).

- One accent, bougainvillea `--bloom`, only for contact actions. Square corners, no cards, no gradients on buttons.
- Only the waterline moves by itself, and it stops under `prefers-reduced-motion`.
- No stock or AI photos of technicians. Real job photos from the client can go into services and about.
