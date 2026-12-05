// Tests for the /qr page renderer (src/page.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderCodesPage } from "../src/page.js";

const BASE = "https://go.deadseriousnutrition.com";

test("renders one card per code with image, short link, destination and downloads", () => {
  const html = renderCodesPage(
    { box: "https://deadseriousnutrition.com/pages/ambassador", flyer: "https://deadseriousnutrition.com/collections/all" },
    BASE
  );
  assert.equal(html.match(/<section class="card">/g).length, 2);
  for (const code of ["box", "flyer"]) {
    assert.ok(html.includes(`<img src="/qr/${code}.svg"`));
    assert.ok(html.includes(`href="${BASE}/${code}"`));
    assert.ok(html.includes(`href="/qr/${code}.svg?size=1024&amp;download"`));
    assert.ok(html.includes(`data-png="${code}"`));
  }
  assert.ok(html.includes('href="https://deadseriousnutrition.com/pages/ambassador"'));
});

test("is a complete, non-indexed HTML document", () => {
  const html = renderCodesPage({}, BASE);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /<\/html>$/);
});

test("escapes HTML in destinations", () => {
  const html = renderCodesPage({ x: 'https://deadseriousnutrition.com/?q="><script>alert(1)</script>' }, BASE);
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(html.includes("&quot;&gt;&lt;script&gt;"));
});

test("renders with no codes", () => {
  const html = renderCodesPage({}, BASE);
  assert.ok(!html.includes('<section class="card">'));
});
