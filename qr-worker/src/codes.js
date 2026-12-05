// Code table validation, redirect URL building and scan classification.
// Pure functions (no Workers APIs) so `npm test` can check them before every deploy.

export const ALLOWED_HOST = "deadseriousnutrition.com";
export const CODE_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
// Paths the Worker uses itself; a code can't take these names.
export const RESERVED = new Set(["qr", "robots.txt", "favicon.ico"]);

// Returns a list of problems with codes.json (empty when valid).
export function validateCodes(codes) {
  const errors = [];
  if (!codes || typeof codes !== "object" || Array.isArray(codes)) {
    return ["codes.json must be an object of { \"code\": \"https://...\" }"];
  }
  for (const [code, dest] of Object.entries(codes)) {
    if (!CODE_PATTERN.test(code)) {
      errors.push(`"${code}": use lowercase letters, numbers and dashes (max 32)`);
    }
    if (RESERVED.has(code)) errors.push(`"${code}": name is reserved`);
    let url;
    try {
      url = new URL(dest);
    } catch {
      errors.push(`"${code}": "${dest}" is not a valid URL`);
      continue;
    }
    if (url.protocol !== "https:") errors.push(`"${code}": destination must start with https://`);
    if (url.hostname !== ALLOWED_HOST && !url.hostname.endsWith("." + ALLOWED_HOST)) {
      errors.push(`"${code}": destination must be on ${ALLOWED_HOST}`);
    }
  }
  return errors;
}

// Destination plus UTM tags, so Shopify analytics attributes the visit to this code.
// Tags already present in the destination are kept.
export function buildRedirect(destination, code) {
  const url = new URL(destination);
  const tags = { utm_source: "qr", utm_medium: "print", utm_campaign: code };
  for (const [k, v] of Object.entries(tags)) {
    if (!url.searchParams.has(k)) url.searchParams.set(k, v);
  }
  return url.toString();
}

// Link previews, security scanners and scripts open links too; they are redirected
// like anyone else but recorded as "bot" so they can be left out of scan counts.
const BOT_UA =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|skype|embedly|curl|wget|python|go-http|node-fetch|axios|okhttp|java\/|headless|lighthouse|scanner|monitor/i;

export function classifyAgent(userAgent) {
  const ua = userAgent || "";
  const kind = !ua || BOT_UA.test(ua) ? "bot" : "human";
  let device = "desktop";
  if (/iphone|ipad|ipod/i.test(ua)) device = "ios";
  else if (/android/i.test(ua)) device = "android";
  else if (/mobile/i.test(ua)) device = "mobile-other";
  return { kind, device };
}
