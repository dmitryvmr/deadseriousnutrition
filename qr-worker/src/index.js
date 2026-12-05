// Dynamic QR codes for deadseriousnutrition.com, on Cloudflare Workers.
//
// Printed QR codes encode a short link, https://go.deadseriousnutrition.com/<code>. This Worker
// counts the scan and redirects to the destination in codes.json. Change a destination by
// editing codes.json and running `npm run deploy`; printed codes follow it.
//
//   GET /<code>           302 to the code's destination (+ UTM tags) and records the scan
//   GET /qr               page listing every code with its QR image and download buttons
//   GET /qr/<code>.svg    QR image for a code (?size=64..2048, &download to save as a file)
//   GET /                 302 to the website
//   anything unknown      302 to the website, so a printed code never dead-ends
import codes from "../codes.json" with { type: "json" };
import { buildRedirect, classifyAgent } from "./codes.js";
import { renderSvg, parseSize } from "./qr.js";
import { renderCodesPage } from "./page.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "").toLowerCase() || "/";

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    if (path === "/") return redirect(env.SITE_URL);

    if (path === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain" } });
    }

    if (path === "/favicon.ico") return new Response(null, { status: 204 });

    if (path === "/qr") {
      return new Response(renderCodesPage(codes, env.SHORT_BASE), {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    const svgMatch = path.match(/^\/qr\/([a-z0-9-]+)\.svg$/);
    if (svgMatch) {
      const code = svgMatch[1];
      if (!Object.hasOwn(codes, code)) return new Response("Unknown code", { status: 404 });
      const headers = {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
        "Access-Control-Allow-Origin": "*",
      };
      if (url.searchParams.has("download")) {
        headers["Content-Disposition"] = `attachment; filename="dsn-qr-${code}.svg"`;
      }
      const svg = renderSvg(`${env.SHORT_BASE}/${code}`, parseSize(url.searchParams.get("size")));
      return new Response(svg, { headers });
    }

    // Short link: /<code>
    const code = path.slice(1);
    const known = Object.hasOwn(codes, code);
    if (request.method === "GET") recordScan(env, request, known ? code : "(unknown)");
    return redirect(known ? buildRedirect(codes[code], code) : env.SITE_URL);
  },
};

// 302, never 301: browsers cache permanent redirects, so destination changes
// wouldn't reach people who had scanned before.
function redirect(location) {
  return new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
}

// Non-blocking write to Workers Analytics Engine. No IPs or personal data are stored.
function recordScan(env, request, code) {
  try {
    const { kind, device } = classifyAgent(request.headers.get("User-Agent"));
    env.SCANS?.writeDataPoint({
      indexes: [code],
      // blob1 code, blob2 human|bot, blob3 country, blob4 device
      blobs: [code, kind, request.cf?.country || "XX", device],
      doubles: [1],
    });
  } catch (err) {
    console.error("recordScan failed", err); // never block the redirect on analytics
  }
}
