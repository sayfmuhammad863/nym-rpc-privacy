// Render measurement-report.json into index.html (static demo page for the
// Nym track app-website link). Same honesty rules as report.mjs: an
// unmeasured path is shown as "not measured yet", numbers come only from
// the JSON, and the overhead ratio appears only when both medians exist.
// Usage: node demo.mjs
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function pathCard(label, path, blurb) {
  const s = path?.summary;
  if (!s || s.count === 0) {
    const reason = path?.skipped ?? path?.error ?? "no samples recorded";
    return `<section class="card pending"><h2>${esc(label)}</h2><p class="big">Not measured yet</p><p>${esc(reason)}</p><p>${esc(blurb)}</p></section>`;
  }
  return `<section class="card"><h2>${esc(label)}</h2><p class="big">${esc(s.medianMs)} ms <span>median</span></p><ul><li>Samples: ${esc(s.count)}</li><li>Min: ${esc(s.minMs)} ms</li><li>Max: ${esc(s.maxMs)} ms</li><li>Mean: ${esc(s.meanMs)} ms</li></ul><p>${esc(blurb)}</p></section>`;
}

export function renderDemo(report) {
  const ratio =
    report.overheadRatioMedian === null || report.overheadRatioMedian === undefined
      ? "Median overhead ratio: not available until both paths are measured."
      : `Median overhead ratio (mixnet / direct): ${report.overheadRatioMedian}×`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NymRpcPrivacy — BNB Chain RPC through the Nym mixnet, measured</title>
<style>body{font-family:system-ui,sans-serif;margin:0;background:#0f1115;color:#e8eaf0}main{max-width:880px;margin:0 auto;padding:32px 20px}h1{font-size:28px}.banner{background:#3a2f00;border:1px solid #a88600;padding:12px 16px;border-radius:10px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:20px 0}.card{background:#171b23;border:1px solid #2a3040;border-radius:12px;padding:18px}.card.pending{border-style:dashed}.big{font-size:34px;font-weight:700}.big span{font-size:14px;font-weight:400;opacity:.7}code{background:#222836;padding:1px 6px;border-radius:5px}a{color:#8ab4ff}footer{opacity:.75;font-size:14px;margin-top:28px}</style></head>
<body><main>
<h1>NymRpcPrivacy</h1>
<p>Routing BNB Chain RPC traffic through the <a href="https://nym.com/docs/developers/mix-fetch/get-started">Nym mixnet (mix-fetch)</a>, measured against a direct connection. Built for the Nym track of the BNB Chain Privacy Hackathon. Read-only JSON-RPC only: no wallet, no signing, no transaction, no funds.</p>
<p class="banner">Real measured data below, generated from <code>measurement-report.json</code>. An unmeasured path is labelled as such — no numbers are invented.</p>
<p>Measured at ${esc(report.measuredAt)} · RPC <code>${esc(report.rpcUrl)}</code> · ${esc(report.rounds)} rounds/path · methods ${report.methods.map((m) => `<code>${esc(m)}</code>`).join(" ")}</p>
<div class="grid">
${pathCard("Direct connection", report.direct, "The RPC endpoint sees the caller's IP address, request timing, and methods called.")}
${pathCard("Via Nym mixnet", report.mixnet, "The RPC endpoint sees the IPR exit gateway's IP instead of the caller's; TLS still terminates end-to-end at the RPC server.")}
</div>
<p><strong>${esc(ratio)}</strong></p>
<h2>What the mixnet hides — and what it does not</h2>
<p>It hides the link between the caller's IP address and their RPC queries. It does not hide query content from the RPC endpoint itself, request timing patterns, or anything revealed inside the payload. Latency overhead is the price of the mixing delays that make traffic analysis harder.</p>
<h2>Reproduce</h2>
<p><code>npm install &amp;&amp; npm test &amp;&amp; node measure.mjs 5 &amp;&amp; node report.mjs &amp;&amp; node demo.mjs</code></p>
<footer>Testnet RPC (eth_chainId = 97), single machine, small sample — indicative, not a benchmark. Full methodology and per-call samples are in REPORT.md in the repository.</footer>
</main></body></html>
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raw = await readFile(new URL("./measurement-report.json", import.meta.url), "utf8");
  await writeFile(new URL("./index.html", import.meta.url), renderDemo(JSON.parse(raw)));
  console.log("index.html written");
}
