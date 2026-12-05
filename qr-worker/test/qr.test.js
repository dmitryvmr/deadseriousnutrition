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

test("parseSize handles decimals and negatives", () => {
  assert.equal(parseSize("300.9"), 300);
  assert.equal(parseSize("-5"), 64);
  assert.equal(parseSize(""), DEFAULT_SIZE);
});

test("renderSvg uses black on white with a single joined path", () => {
  const svg = renderSvg("https://go.deadseriousnutrition.com/box", 512);
  assert.match(svg, /fill:#ffffff/);
  assert.match(svg, /fill:#000000/);
  assert.equal(svg.match(/<path /g).length, 1);
  assert.ok(!svg.startsWith("<?xml"));
});

test("renderSvg output is deterministic and content-dependent", () => {
  const a = renderSvg("https://go.deadseriousnutrition.com/box");
  assert.equal(a, renderSvg("https://go.deadseriousnutrition.com/box"));
  assert.notEqual(a, renderSvg("https://go.deadseriousnutrition.com/flyer"));
});
