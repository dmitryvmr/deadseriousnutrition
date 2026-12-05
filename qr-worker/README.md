# QR code worker (dynamic QR codes)

A standalone Cloudflare Worker (`dsn-qr`) behind **https://go.deadseriousnutrition.com**.
Printed QR codes encode a short link such as `https://go.deadseriousnutrition.com/box`. The
Worker records the scan and redirects to that code's destination, so you can change where a
printed code goes without reprinting it.

It is separate from the website: the only DNS change on the zone is the `go` subdomain.

| Path | What it does |
| --- | --- |
| `/<code>` | 302 to the code's destination with `utm_source=qr&utm_medium=print&utm_campaign=<code>`, and records the scan |
| `/qr` | Page listing every code with its QR image and Download SVG / PNG buttons |
| `/qr/<code>.svg` | QR image for one code (`?size=64..2048`, `&download` to save as a file) |
| `/`, unknown codes | 302 to https://deadseriousnutrition.com/ (a printed code never dead-ends) |

## Codes

Codes and their destinations live in [`codes.json`](codes.json):

```json
{
  "box": "https://deadseriousnutrition.com/pages/ambassador"
}
```

### Change a destination

1. Edit the URL in `codes.json`.
2. `npm run deploy` (from this folder). It runs the tests first and refuses to deploy if any
   link is invalid or not on `deadseriousnutrition.com`. The next scan uses the new link.
3. Commit and push, so git keeps the history of where each code pointed.

Undo a bad deploy: `npx wrangler rollback`, then fix `codes.json` and commit.

### Add a code

Add a line to `codes.json` (lowercase letters, numbers, dashes), deploy, then download its QR
from https://go.deadseriousnutrition.com/qr. **Never delete or rename a code** once printed:
point it somewhere else instead.

## Scan stats

Every scan is written to Workers Analytics Engine (dataset `dsn_qr_scans`): code, country,
device type (ios/android/desktop) and whether it was a bot or link preview. No IPs or personal
data. Data is kept 90 days.

```bash
CLOUDFLARE_ACCOUNT_ID=<id from `npx wrangler whoami`> \
CLOUDFLARE_API_TOKEN=<token> \
npm run stats -- 30        # last 30 days (1-90)
```

Create the token at dash.cloudflare.com → My Profile → API Tokens → Create Token → Custom,
with permission **Account → Account Analytics → Read**. What visitors do after landing
(including orders) shows in Shopify analytics under `utm_source = qr`.

## Commands

```bash
npm install
npm test          # validate codes.json, unit tests, and decode every QR image like a phone would
npm run dev       # local preview (add -- --port N if 8787 is taken)
npm run deploy    # test, then deploy to Cloudflare (needs `npx wrangler login`)
npm run stats     # scan counts (see above)
```

## Don't change

- The `go.deadseriousnutrition.com` route in `wrangler.jsonc`, or the Worker name: printed codes depend on them.
- Redirects must stay 302 (not 301), or phones cache old destinations.
