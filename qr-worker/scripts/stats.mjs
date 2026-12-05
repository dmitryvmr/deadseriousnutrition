// Scan counts from Workers Analytics Engine.
//
//   CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... npm run stats [-- days]
//
// The token needs the "Account Analytics: Read" permission (create it under
// dash.cloudflare.com > My Profile > API Tokens). Data is kept for 90 days.
const DATASET = "dsn_qr_scans";
const days = Number.parseInt(process.argv[2] ?? "30", 10);
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;

if (!account || !token || !(days > 0 && days <= 90)) {
  console.error("Usage: CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... npm run stats [-- days (1-90)]");
  process.exit(1);
}

async function sql(query) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: `${query} FORMAT JSON`,
  });
  if (!res.ok) throw new Error(`Analytics Engine query failed (${res.status}): ${await res.text()}`);
  return (await res.json()).data;
}

// _sample_interval: Analytics Engine may sample at high volume; summing it gives true counts.
const where = `timestamp > NOW() - INTERVAL '${days}' DAY`;
const report = async (title, groupBy, filter = "blob2 = 'human'") => {
  const rows = await sql(
    `SELECT ${groupBy}, SUM(_sample_interval) AS scans FROM ${DATASET} ` +
      `WHERE ${where} AND ${filter} GROUP BY ${groupBy.replace(/ AS \w+/g, "")} ORDER BY scans DESC LIMIT 50`
  );
  console.log(`\n${title}`);
  if (rows.length === 0) console.log("  (no scans)");
  else console.table(rows.map((r) => ({ ...r, scans: Number(r.scans) })));
};

console.log(`QR scans, last ${days} days (bots and link previews excluded)`);
await report("By code", "blob1 AS code");
await report("By code and device", "blob1 AS code, blob4 AS device");
await report("By code and country", "blob1 AS code, blob3 AS country");
await report("Bots / link previews (not counted above)", "blob1 AS code", "blob2 = 'bot'");
