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
