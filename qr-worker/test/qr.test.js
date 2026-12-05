import { test } from "node:test";
import assert from "node:assert/strict";
import { renderSvg, parseSize, DEFAULT_SIZE } from "../src/qr.js";

test("parseSize defaults and clamps", () => {
  assert.equal(parseSize(null), DEFAULT_SIZE);
  assert.equal(parseSize("abc"), DEFAULT_SIZE);
  assert.equal(parseSize("10"), 64);
  assert.equal(parseSize("99999"), 2048);
  assert.equal(parseSize("300"), 300);
});

test("renderSvg returns a scalable SVG", () => {
  const svg = renderSvg("https://deadseriousnutrition.com/", 256);
  assert.match(svg, /^<svg[^>]*viewBox="0 0 256 256"/);
  assert.match(svg, /<path /);
});
