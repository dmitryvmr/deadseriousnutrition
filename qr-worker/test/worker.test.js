// Tests for the Worker's fetch handler (src/index.js), run in plain Node with a mock
// Analytics Engine binding. Node has the same Request/Response/URL globals as Workers.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import codes from "../codes.json" with { type: "json" };
import { buildRedirect } from "../src/codes.js";
import { renderSvg, DEFAULT_SIZE } from "../src/qr.js";

const SHORT_BASE = "https://go.deadseriousnutrition.com";
const SITE_URL = "https://deadseriousnutrition.com/";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";

function makeEnv({ scans = true } = {}) {
  const points = [];
  const env = { SHORT_BASE, SITE_URL };
  if (scans) env.SCANS = { writeDataPoint: (p) => points.push(p) };
  return { env, points };
}

async function call(path, { method = "GET", ua = IPHONE, cf, env } = {}) {
  const request = new Request(SHORT_BASE + path, { method, headers: ua ? { "User-Agent": ua } : {} });
  if (cf) Object.defineProperty(request, "cf", { value: cf }); // Workers adds request.cf
  const ctx = env ? { env, points: null } : makeEnv();
  const response = await worker.fetch(request, ctx.env);
  return { response, points: ctx.points };
}

describe("short links", () => {
  for (const [code, destination] of Object.entries(codes)) {
    test(`/${code} redirects (302) to its destination with UTM tags`, async () => {
      const { response } = await call(`/${code}`);
      assert.equal(response.status, 302);
      assert.equal(response.headers.get("Location"), buildRedirect(destination, code));
      const location = new URL(response.headers.get("Location"));
      assert.equal(location.origin + location.pathname, new URL(destination).origin + new URL(destination).pathname);
      assert.equal(location.searchParams.get("utm_source"), "qr");
      assert.equal(location.searchParams.get("utm_medium"), "print");
      assert.equal(location.searchParams.get("utm_campaign"), code);
    });
  }

  test("redirect is never cached (302 + no-store), so destination changes take effect", async () => {
    const { response } = await call("/box");
    assert.equal(response.status, 302);
    assert.notEqual(response.status, 301);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  });

  test("codes are case-insensitive and ignore a trailing slash", async () => {
    const expected = buildRedirect(codes.box, "box");
    for (const path of ["/BOX", "/Box", "/box/", "/box//"]) {
      const { response } = await call(path);
      assert.equal(response.status, 302, path);
      assert.equal(response.headers.get("Location"), expected, path);
    }
  });

  test("query string on the short link is ignored", async () => {
    const { response } = await call("/box?utm_campaign=hijack&x=1");
    assert.equal(response.headers.get("Location"), buildRedirect(codes.box, "box"));
  });

  test("unknown codes redirect to the website instead of an error page", async () => {
    for (const path of ["/nope", "/does-not-exist", "/a/b/c", "/qr/box"]) {
      const { response } = await call(path);
      assert.equal(response.status, 302, path);
      assert.equal(response.headers.get("Location"), SITE_URL, path);
    }
  });

  test("inherited object keys are not treated as codes", async () => {
    for (const path of ["/constructor", "/__proto__", "/tostring", "/hasownproperty"]) {
      const { response } = await call(path);
      assert.equal(response.headers.get("Location"), SITE_URL, path);
    }
  });

  test("/ redirects to the website", async () => {
    const { response } = await call("/");
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("Location"), SITE_URL);
  });
});

describe("scan recording", () => {
  test("a phone scan is recorded with code, kind, country and device", async () => {
    const { env, points } = makeEnv();
    await call("/box", { env, ua: IPHONE, cf: { country: "US" } });
    assert.deepEqual(points, [{ indexes: ["box"], blobs: ["box", "human", "US", "ios"], doubles: [1] }]);
  });

  test("device is detected for Android", async () => {
    const { env, points } = makeEnv();
    await call("/flyer", { env, ua: ANDROID, cf: { country: "CA" } });
    assert.deepEqual(points[0].blobs, ["flyer", "human", "CA", "android"]);
  });

  test("country defaults to XX when Cloudflare doesn't provide one", async () => {
    const { env, points } = makeEnv();
    await call("/box", { env });
    assert.equal(points[0].blobs[2], "XX");
  });

  test("bots and link previews are recorded as bot", async () => {
    for (const ua of ["WhatsApp/2.24.1", "facebookexternalhit/1.1", "curl/8.7.1", "Slackbot-LinkExpanding 1.0", null]) {
      const { env, points } = makeEnv();
      await call("/box", { env, ua });
      assert.equal(points[0].blobs[1], "bot", String(ua));
    }
  });

  test("unknown codes are recorded as (unknown)", async () => {
    const { env, points } = makeEnv();
    await call("/nope", { env });
    assert.equal(points[0].indexes[0], "(unknown)");
  });

  test("HEAD requests, / and the /qr pages are not counted as scans", async () => {
    const { env, points } = makeEnv();
    await call("/box", { env, method: "HEAD" });
    await call("/", { env });
    await call("/qr", { env });
    await call("/qr/box.svg", { env });
    await call("/robots.txt", { env });
    assert.equal(points.length, 0);
  });

  test("HEAD still redirects", async () => {
    const { response } = await call("/box", { method: "HEAD" });
    assert.equal(response.status, 302);
  });

  test("redirect still works if the analytics binding is missing", async () => {
    const { env } = makeEnv({ scans: false });
    const { response } = await call("/box", { env });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("Location"), buildRedirect(codes.box, "box"));
  });

  test("redirect still works if writing analytics throws", async (t) => {
    t.mock.method(console, "error", () => {}); // silence the expected error log
    const env = { SHORT_BASE, SITE_URL, SCANS: { writeDataPoint: () => { throw new Error("boom"); } } };
    const { response } = await call("/box", { env });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("Location"), buildRedirect(codes.box, "box"));
  });
});

describe("QR images", () => {
  for (const code of Object.keys(codes)) {
    test(`/qr/${code}.svg encodes the short link ${SHORT_BASE}/${code}`, async () => {
      const { response } = await call(`/qr/${code}.svg`);
      assert.equal(response.status, 200);
      assert.match(response.headers.get("Content-Type"), /^image\/svg\+xml/);
      assert.equal(await response.text(), renderSvg(`${SHORT_BASE}/${code}`, DEFAULT_SIZE));
    });
  }

  test("size parameter is applied", async () => {
    const { response } = await call("/qr/box.svg?size=1024");
    assert.match(await response.text(), /viewBox="0 0 1024 1024"/);
  });

  test("download parameter sets an attachment filename", async () => {
    const { response } = await call("/qr/box.svg?download");
    assert.equal(response.headers.get("Content-Disposition"), 'attachment; filename="dsn-qr-box.svg"');
  });

  test("no attachment header without download", async () => {
    const { response } = await call("/qr/box.svg");
    assert.equal(response.headers.get("Content-Disposition"), null);
  });

  test("images are cacheable and embeddable", async () => {
    const { response } = await call("/qr/box.svg");
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=86400");
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  });

  test("unknown code image is a 404", async () => {
    const { response } = await call("/qr/nope.svg");
    assert.equal(response.status, 404);
  });
});

describe("other routes", () => {
  test("/qr lists every code", async () => {
    const { response } = await call("/qr");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("Content-Type"), /^text\/html/);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    const html = await response.text();
    for (const code of Object.keys(codes)) {
      assert.ok(html.includes(`/qr/${code}.svg`), `missing image for ${code}`);
      assert.ok(html.includes(`${SHORT_BASE}/${code}`), `missing short link for ${code}`);
    }
  });

  test("robots.txt blocks crawlers", async () => {
    const { response } = await call("/robots.txt");
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "User-agent: *\nDisallow: /\n");
  });

  test("favicon.ico returns empty 204", async () => {
    const { response } = await call("/favicon.ico");
    assert.equal(response.status, 204);
  });

  test("non-GET/HEAD methods are rejected with 405", async () => {
    for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
      const { response } = await call("/box", { method });
      assert.equal(response.status, 405, method);
      assert.equal(response.headers.get("Allow"), "GET, HEAD");
    }
  });
});
