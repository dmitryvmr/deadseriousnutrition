// End-to-end check of what a phone sees: render each code's QR image, rasterize it, decode it
// like a camera would, and follow the link through the Worker to the final destination.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Resvg } from "@resvg/resvg-js";
import jsQR from "jsqr";
import worker from "../src/index.js";
import codes from "../codes.json" with { type: "json" };
import { renderSvg } from "../src/qr.js";
import { buildRedirect } from "../src/codes.js";

const SHORT_BASE = "https://go.deadseriousnutrition.com";
const env = { SHORT_BASE, SITE_URL: "https://deadseriousnutrition.com/", SCANS: { writeDataPoint() {} } };

function decode(svg) {
  const img = new Resvg(svg).render();
  const result = jsQR(new Uint8ClampedArray(img.pixels), img.width, img.height);
  return result && result.data;
}

for (const [code, destination] of Object.entries(codes)) {
  test(`scanning the "${code}" QR code lands on ${destination}`, async () => {
    const svgResponse = await worker.fetch(new Request(`${SHORT_BASE}/qr/${code}.svg?size=600`), env);
    const scanned = decode(await svgResponse.text());
    assert.equal(scanned, `${SHORT_BASE}/${code}`);

    const redirect = await worker.fetch(new Request(scanned, { headers: { "User-Agent": "Mozilla/5.0 (iPhone) Mobile" } }), env);
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get("Location"), buildRedirect(destination, code));
  });

  test(`"${code}" QR code still scans at small print size (200px)`, () => {
    assert.equal(decode(renderSvg(`${SHORT_BASE}/${code}`, 200)), `${SHORT_BASE}/${code}`);
  });
}
