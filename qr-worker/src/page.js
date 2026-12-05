// The /qr page: every code with its QR image, short link, destination and downloads.
// Styled to match the storefront's dark theme (colors from ../../assets/css/style.css).

const FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#0a0a0a"/>' +
      '<g transform="rotate(45 16 16)"><clipPath id="c"><rect x="8" y="12" width="16" height="8" rx="4"/></clipPath>' +
      '<rect x="8" y="12" width="16" height="8" rx="4" fill="#f2f2f2"/>' +
      '<rect x="8" y="12" width="8" height="8" fill="#ff4d1c" clip-path="url(#c)"/></g></svg>'
  );

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function card(code, destination, shortBase) {
  const c = escapeHtml(code);
  const shortLink = escapeHtml(`${shortBase}/${code}`);
  return `
  <section class="card">
    <div class="qr"><img src="/qr/${c}.svg" width="512" height="512" alt="QR code for ${shortLink}"></div>
    <h2>${c}</h2>
    <dl>
      <dt>QR code opens</dt><dd><a href="${shortLink}">${shortLink}</a></dd>
      <dt>Redirects to</dt><dd><a href="${escapeHtml(destination)}">${escapeHtml(destination)}</a></dd>
    </dl>
    <div class="actions">
      <a class="btn btn-primary" href="/qr/${c}.svg?size=1024&amp;download" download="dsn-qr-${c}.svg">Download SVG</a>
      <button class="btn btn-ghost" type="button" data-png="${c}">Download PNG</button>
    </div>
  </section>`;
}

export function renderCodesPage(codes, shortBase) {
  const cards = Object.entries(codes)
    .map(([code, dest]) => card(code, dest, shortBase))
    .join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>QR Codes | Dead Serious Nutrition</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" type="image/svg+xml" href="${FAVICON}">
<style>
  :root { --bg:#0a0a0a; --card:#1b1b1b; --border:#2c2c2c; --text:#f2f2f2; --dim:#a8a8a8; --accent:#ff4d1c; --accent-dark:#cc3d15; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); padding:40px 20px;
         font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif; }
  header { text-align:center; margin-bottom:32px; }
  h1 { font-size:28px; font-weight:900; text-transform:uppercase; letter-spacing:.04em; margin:0 0 6px; }
  h1 span { color:var(--accent); }
  header p { color:var(--dim); margin:0; }
  .grid { display:flex; flex-wrap:wrap; justify-content:center; gap:24px; }
  .card { width:100%; max-width:380px; background:var(--card); border:1px solid var(--border); border-radius:12px; padding:20px; }
  .qr { background:#fff; border-radius:8px; padding:12px; }
  .qr img { width:100%; height:auto; display:block; }
  h2 { margin:16px 0 8px; font-size:20px; text-transform:uppercase; letter-spacing:.05em; color:var(--accent); }
  dl { margin:0 0 16px; font-size:14px; }
  dt { color:var(--dim); margin-top:8px; }
  dd { margin:2px 0 0; word-break:break-all; }
  dd a { color:var(--text); }
  .actions { display:flex; gap:10px; }
  .btn { flex:1; padding:12px; border-radius:8px; font-weight:800; text-transform:uppercase; letter-spacing:.05em;
         font-size:13px; cursor:pointer; text-decoration:none; text-align:center; border:2px solid var(--accent); font-family:inherit; }
  .btn-primary { background:var(--accent); color:#fff; }
  .btn-primary:hover { background:var(--accent-dark); border-color:var(--accent-dark); }
  .btn-ghost { background:transparent; color:var(--text); }
  .btn-ghost:hover { background:var(--bg); }
</style>
</head>
<body>
<header>
  <h1>Dead Serious <span>Nutrition</span></h1>
  <p>QR codes. Destinations are set in <code>qr-worker/codes.json</code>.</p>
</header>
<main class="grid">${cards}
</main>
<script>
  // SVG -> PNG in the browser (Workers have no canvas). Same-origin image, so the canvas isn't tainted.
  document.querySelectorAll("[data-png]").forEach((btn) => btn.addEventListener("click", () => {
    const code = btn.dataset.png, size = 1024, img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      canvas.getContext("2d").drawImage(img, 0, 0, size, size);
      canvas.toBlob((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "dsn-qr-" + code + ".png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }, "image/png");
    };
    img.src = "/qr/" + encodeURIComponent(code) + ".svg?size=" + size;
  }));
</script>
</body>
</html>`;
}
