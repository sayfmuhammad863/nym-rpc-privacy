// Render measurement-report.json into REPORT.md (technical report for the
// Nym track of the BNB Chain Privacy Hackathon).
//
// Honesty rules enforced here: a path with no samples is reported as
// "not measured yet" with its recorded reason — numbers are never invented,
// and the overhead ratio only appears when both medians exist.
//
// Usage: node report.mjs   (reads ./measurement-report.json, writes ./REPORT.md)

import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

function fmtMs(v) {
  return v === null || v === undefined ? "—" : `${v} ms`;
}

function summaryRow(label, path) {
  const s = path?.summary;
  if (!s || s.count === 0) {
    const reason = path?.skipped ?? path?.error ?? "no samples recorded";
    return `| ${label} | not measured yet (${reason}) | — | — | — | — |`;
  }
  return `| ${label} | ${s.count} | ${fmtMs(s.minMs)} | ${fmtMs(s.medianMs)} | ${fmtMs(s.maxMs)} | ${fmtMs(s.meanMs)} |`;
}

function sampleRows(label, path) {
  if (!path?.results?.length) return [`| ${label} | — | — | — | — |`];
  return path.results.map((r) =>
    r.ok
      ? `| ${label} | ${r.round} | ${r.method} | ${r.ms} ms | ${r.value} |`
      : `| ${label} | ${r.round} | ${r.method} | FAILED | ${r.error} |`,
  );
}

export function renderReport(report) {
  const mixnetMeasured = (report.mixnet?.summary?.count ?? 0) > 0;
  const lines = [
    "# NymRpcPrivacy — technical report",
    "",
    "Routing BNB Chain RPC traffic through the Nym mixnet with `mix-fetch`,",
    "measured against a direct connection. Built for the Nym track of the",
    "BNB Chain Privacy Hackathon (HackQuest). Read-only JSON-RPC only:",
    "no wallet, no signing, no transaction, no funds.",
    "",
    `- Measured at: ${report.measuredAt}`,
    `- RPC endpoint: \`${report.rpcUrl}\``,
    `- Rounds per path: ${report.rounds}`,
    `- Methods (allowlisted, read-only): ${report.methods.map((m) => `\`${m}\``).join(", ")}`,
    `- Mixnet tunnel setup: ${report.mixnetSetupMs === null ? "not measured yet" : `${report.mixnetSetupMs} ms`}`,
    "",
    "## Results",
    "",
    "| Path | Samples | Min | Median | Max | Mean |",
    "| --- | --- | --- | --- | --- | --- |",
    summaryRow("Direct", report.direct),
    summaryRow("Nym mixnet", report.mixnet),
    "",
    report.overheadRatioMedian === null
      ? "Median overhead ratio: not available until both paths are measured."
      : `Median overhead ratio (mixnet / direct): **${report.overheadRatioMedian}×**`,
    "",
    "### Per-call samples",
    "",
    "| Path | Round | Method | Latency | Value |",
    "| --- | --- | --- | --- | --- |",
    ...sampleRows("Direct", report.direct),
    ...sampleRows("Nym mixnet", report.mixnet),
    "",
    "## Methodology",
    "",
    "1. Direct path: Node `fetch` POSTs the JSON-RPC payload to the RPC",
    "   endpoint; latency is wall-clock until the response body is read.",
    "2. Mixnet path: `@nymproject/mix-fetch` (`setupMixTunnel` + `mixFetch`,",
    "   official docs: https://nym.com/docs/developers/mix-fetch/get-started)",
    "   sends the identical payload through the Nym mixnet; the request",
    "   exits via an IPR exit gateway before reaching the RPC endpoint.",
    "3. Only `eth_chainId` and `eth_blockNumber` are permitted — the",
    "   allowlist in `stats.mjs` throws for any other method, so the tool",
    "   cannot sign or broadcast anything even if misconfigured.",
    "",
    "## Metadata exposure analysis",
    "",
    "| Observer | Direct path sees | Mixnet path sees |",
    "| --- | --- | --- |",
    "| RPC endpoint | Caller's IP address, request timing, methods called | Exit gateway's IP address, request timing, methods called |",
    "| Caller's ISP / local network | Destination RPC host, timing, packet sizes (TLS hides payload) | Connection to a Nym gateway, timing, packet sizes |",
    "| Nym mix nodes | — | Sphinx-encrypted packets; no single node sees both sender and destination |",
    "| Exit gateway | — | Destination RPC host and timing; TLS still terminates at the RPC server, so payload stays encrypted end-to-end |",
    "",
    "What the mixnet hides: the link between the caller's IP address and the",
    "RPC queries (and therefore between the caller and any addresses those",
    "queries mention). What it does not hide: the content of the queries from",
    "the RPC endpoint itself, request timing patterns, or anything the caller",
    "reveals inside the payload. Latency overhead is the price of the",
    "mixing delays that make traffic analysis harder.",
    "",
    "## Limitations",
    "",
    mixnetMeasured
      ? "- Single RPC endpoint, single machine, small sample size; numbers are indicative, not a benchmark."
      : "- **Mixnet path not measured yet** in this report: tunnel setup is waiting on gateway access approval in this sandbox, so no mixnet latency is claimed. The direct baseline above is real measured data.",
    "- Testnet RPC (`eth_chainId` = 97); mainnet latency may differ.",
    "- Read-only calls only — write-path (transaction broadcast) privacy is out of scope for this tool.",
    "",
    "## Reproduce",
    "",
    "```bash",
    "npm install",
    "npm test                 # offline allowlist/stats/report tests",
    "node measure.mjs 5       # direct + mixnet, writes measurement-report.json",
    "node measure.mjs 5 --direct-only",
    "node report.mjs          # renders this REPORT.md",
    "```",
    "",
  ];
  return lines.join("\n");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raw = await readFile(new URL("./measurement-report.json", import.meta.url), "utf8");
  const report = JSON.parse(raw);
  await writeFile(new URL("./REPORT.md", import.meta.url), renderReport(report));
  console.log("REPORT.md written");
}
