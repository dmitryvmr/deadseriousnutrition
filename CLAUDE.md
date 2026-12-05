# DeadSeriousNutrition.com — Temporary Storefront

Static "coming soon" placeholder site for DeadSeriousNutrition.com, standing in until the
real store is built. Plain HTML/CSS/JS — no framework, no build step, no backend.

## Structure

- `index.html`, `shop.html` — home and catalog preview
- `product-whey-protein.html`, `product-multivitamin.html`, `product-creatine.html` — the 3 placeholder product detail pages
- `about.html`, `faq.html`, `contact.html` — content pages
- `shipping-returns.html`, `privacy-policy.html`, `terms-of-service.html` — placeholder policy pages
- `404.html`
- `sitemap.xml` — lists all public pages for search engines; update it when adding/removing pages
- `robots.txt` — allows all crawlers, points to `sitemap.xml`
- `assets/css/style.css` — all styling (single shared stylesheet, bold dark gym/supplement theme)
- `assets/js/main.js` — mobile nav toggle, newsletter form and contact form handlers (client-side only, no backend — they just show a confirmation message)
- `CNAME` — required by GitHub Pages for the custom domain; contains `deadseriousnutrition.com`
- `qr-worker/` — separate Cloudflare Worker for dynamic QR codes; see [QR code worker](#qr-code-worker-qr-worker) below.

Pages were generated from a one-off Python script (not checked into the repo) that templated a
shared header/footer across all pages for consistency. There's no build step to re-run it —
edit the `.html` files directly for any future changes.

## Conventions

- Cart/checkout is intentionally disabled everywhere ("Ordering Opens At Launch") since the real store isn't live.
- Contact email shown throughout: `hello@deadseriousnutrition.com`.
- Keep header/nav/footer markup consistent across pages if hand-editing one — there's no shared include mechanism, so changes to nav/footer need to be applied per-file.
- Every page's `<head>` carries a `<link rel="canonical">` (absolute `https://deadseriousnutrition.com/...` URL) plus matching Open Graph/Twitter meta tags derived from that page's `<title>`/description — keep all three in sync when editing a page's title or description. `404.html` additionally carries `<meta name="robots" content="noindex, follow">` and has no canonical tag.

## Local preview

```bash
python3 -m http.server 8000
```

## Deployment

Hosted on GitHub Pages, custom domain `deadseriousnutrition.com`. See [[dsn-hosting-setup]] memory
for account/DNS specifics not recorded in this repo.

## QR code worker (`qr-worker/`)

Standalone Cloudflare Worker `dsn-qr` serving dynamic QR codes at **https://go.deadseriousnutrition.com**.
Independent of the static site: own `package.json`/`wrangler.jsonc`, deployed with Wrangler, not by
GitHub Pages; pushing to GitHub does not deploy it. Full docs: `qr-worker/README.md`.

**How it works:** a printed QR code encodes a short link `https://go.deadseriousnutrition.com/<code>`.
The Worker records the scan in Workers Analytics Engine and 302-redirects to the code's destination
from `codes.json`, adding `utm_source=qr&utm_medium=print&utm_campaign=<code>` for Shopify analytics.

**Files**
- `codes.json` — the config: `{ "<code>": "<destination URL>" }`. Current codes: `box` → `/pages/ambassador` (product packaging), `flyer` → `/collections/all`.
- `src/index.js` — router (`/<code>` redirect, `/qr` page, `/qr/<code>.svg` image, `/` and unknown → site homepage, `robots.txt` disallow all)
- `src/codes.js` — `codes.json` validation, UTM redirect building, bot/device classification
- `src/qr.js` — SVG rendering via `qrcode-svg` (black on white, ECL M, 4-module quiet zone)
- `src/page.js` — the `/qr` page listing every code with SVG/PNG downloads (dark theme matching the site)
- `scripts/stats.mjs` — `npm run stats`: scan counts from Analytics Engine (needs `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` with Account Analytics: Read)
- `test/` — `node --test` suite (51 tests): request handling, validation, page rendering, and `scan.test.js`, which decodes each code's QR image like a phone (jsqr + resvg) and follows the redirect

**Add or change a code:** edit `codes.json` → `cd qr-worker && npm run deploy` (`predeploy` runs `npm test`;
a bad name, a non-https or off-domain link, or invalid JSON blocks the deploy) → download from
`go.deadseriousnutrition.com/qr` → commit and push to `main`. Code names: lowercase letters, digits and
dashes, max 32 characters, and not reserved (`qr`, `robots.txt`, `favicon.ico`). Destinations must be
`https://` on `deadseriousnutrition.com`.

**Invariants (printed codes depend on them)**
- Never rename or delete a code; to retire one, point it elsewhere (e.g. homepage).
- Never remove the `go.deadseriousnutrition.com` custom-domain route or rename the `dsn-qr` worker.
- Redirects stay **302 + `Cache-Control: no-store`**, never 301, so destination changes reach every scanner.
- Unknown codes redirect to the homepage, never a 404.
- Analytics never blocks a redirect. No IPs or personal data are stored (blobs: code, human/bot, country, device).
- `workers_dev` and `preview_urls` are `false`: the worker has no `*.workers.dev` address.

**Local dev:** `npm run dev` (port 8787 is often taken on this machine; use `npm run dev -- --port 8799`).
New `go.` DNS lookups can be negatively cached locally; test with `curl --resolve` against `dig @1.1.1.1` if the
domain "doesn't resolve" right after a change.
