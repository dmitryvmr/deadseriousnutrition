import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateCodes, buildRedirect, classifyAgent } from "../src/codes.js";

// Runs before every `npm run deploy` (predeploy), so a bad codes.json never goes live.
test("codes.json is valid", () => {
  const codes = JSON.parse(readFileSync(new URL("../codes.json", import.meta.url), "utf8"));
  assert.deepEqual(validateCodes(codes), []);
});

test("validateCodes rejects bad entries", () => {
  assert.equal(validateCodes({ box: "https://evil.example.com/" }).length, 1);
  assert.equal(validateCodes({ box: "http://deadseriousnutrition.com/" }).length, 1);
  assert.equal(validateCodes({ box: "not a url" }).length, 1);
  assert.equal(validateCodes({ Box: "https://deadseriousnutrition.com/" }).length, 1);
  assert.equal(validateCodes({ qr: "https://deadseriousnutrition.com/" }).length, 1);
  assert.equal(validateCodes({ box: "https://deadseriousnutrition.com.evil.com/" }).length, 1);
  assert.deepEqual(validateCodes({ "summer-24": "https://shop.deadseriousnutrition.com/x" }), []);
});

test("buildRedirect adds UTM tags and keeps existing query", () => {
  assert.equal(
    buildRedirect("https://deadseriousnutrition.com/pages/ambassador", "box"),
    "https://deadseriousnutrition.com/pages/ambassador?utm_source=qr&utm_medium=print&utm_campaign=box"
  );
  assert.equal(
    buildRedirect("https://deadseriousnutrition.com/?ref=x&utm_campaign=custom", "box"),
    "https://deadseriousnutrition.com/?ref=x&utm_campaign=custom&utm_source=qr&utm_medium=print"
  );
});

test("classifyAgent separates phones from bots", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
  const android = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
  assert.deepEqual(classifyAgent(iphone), { kind: "human", device: "ios" });
  assert.deepEqual(classifyAgent(android), { kind: "human", device: "android" });
  assert.equal(classifyAgent("WhatsApp/2.24").kind, "bot");
  assert.equal(classifyAgent("curl/8.7.1").kind, "bot");
  assert.equal(classifyAgent("").kind, "bot");
});

test("validateCodes rejects a non-object codes.json", () => {
  for (const bad of [null, [], "box", 42]) {
    assert.equal(validateCodes(bad).length, 1, JSON.stringify(bad));
  }
});

test("validateCodes enforces code name rules", () => {
  const dest = "https://deadseriousnutrition.com/";
  for (const bad of ["-box", "box_1", "box.1", "b x", "", "a".repeat(33), "robots.txt", "favicon.ico"]) {
    assert.ok(validateCodes({ [bad]: dest }).length >= 1, `should reject "${bad}"`);
  }
  for (const good of ["a", "box", "box-2", "2025", "a".repeat(32)]) {
    assert.deepEqual(validateCodes({ [good]: dest }), [], `should accept "${good}"`);
  }
});

test("validateCodes rejects lookalike and non-https destinations", () => {
  for (const bad of [
    "https://evildeadseriousnutrition.com/",
    "https://deadseriousnutrition.co/",
    "javascript:alert(1)",
    "ftp://deadseriousnutrition.com/",
    "//deadseriousnutrition.com/",
  ]) {
    assert.ok(validateCodes({ box: bad }).length >= 1, `should reject ${bad}`);
  }
});

test("validateCodes reports every problem, not just the first", () => {
  assert.equal(validateCodes({ Bad: "https://example.com/", worse: "nope" }).length, 3);
});

test("buildRedirect keeps the #fragment after the query", () => {
  assert.equal(
    buildRedirect("https://deadseriousnutrition.com/pages/faq#shipping", "box"),
    "https://deadseriousnutrition.com/pages/faq?utm_source=qr&utm_medium=print&utm_campaign=box#shipping"
  );
});

test("classifyAgent device types", () => {
  assert.equal(classifyAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)").device, "ios");
  assert.equal(classifyAgent("Mozilla/5.0 (Mobile; rv:48.0) Gecko/48.0 Firefox/48.0 KAIOS/2.5").device, "mobile-other");
  assert.deepEqual(
    classifyAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15"),
    { kind: "human", device: "desktop" }
  );
  assert.equal(classifyAgent(undefined).device, "desktop");
});
