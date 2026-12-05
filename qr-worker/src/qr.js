// QR rendering. Pure functions with no Workers APIs, so they can be tested with `node --test`.
import QRCode from "qrcode-svg";

export const DEFAULT_SIZE = 512;
const MIN_SIZE = 64;
const MAX_SIZE = 2048;

// Read ?size= from the query string, clamped to a sane range.
export function parseSize(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return DEFAULT_SIZE;
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, n));
}

export function renderSvg(url, size = DEFAULT_SIZE) {
  return new QRCode({
    content: url,
    width: size,
    height: size,
    padding: 4, // the standard 4-module quiet zone scanners need
    color: "#000000",
    background: "#ffffff",
    ecl: "M",
    join: true, // one <path> instead of a <rect> per module: much smaller SVG
    container: "svg-viewbox", // scales cleanly when embedded at other sizes
    xmlDeclaration: false,
  }).svg();
}
