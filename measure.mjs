// Measure read-only BNB Chain testnet RPC calls: direct fetch vs Nym mixnet.
//
// Official Nym docs: https://nym.com/docs/developers/mix-fetch/get-started
//   npm install @nymproject/mix-fetch  (ESM only, Node.js 22+)
//   import { setupMixTunnel, mixFetch, disconnectMixTunnel } from '@nymproject/mix-fetch';
//
// Safety: only eth_chainId / eth_blockNumber (see stats.mjs allowlist).
// No wallet, no signing, no transaction, no funds. The RPC endpoint sees the
// IPR exit gateway IP on the mixnet path instead of this machine's IP.
//
// Usage: node measure.mjs [rounds] [--direct-only]
//        (default 3 rounds per path; --direct-only skips the mixnet tunnel,
//         e.g. while gateway access is still being approved)
// Env:   BSC_TESTNET_RPC (default: official BNB Chain testnet RPC)

import { writeFile } from "node:fs/promises";
import {
  overheadRatio,
  parseRpcResult,
  rpcPayload,
  summarize,
} from "./stats.mjs";

const RPC_URL =
  process.env.BSC_TESTNET_RPC ??
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const ARGS = process.argv.slice(2);
const DIRECT_ONLY = ARGS.includes("--direct-only");
const ROUNDS = Math.min(
  Math.max(Number(ARGS.find((a) => /^\d+$/.test(a)) ?? 3) || 3, 1),
  10,
);
const TIMEOUT_MS = 60_000;

async function timedRpc(fetchFn, method) {
  const started = performance.now();
  const res = await fetchFn(RPC_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(rpcPayload(method)),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  const elapsedMs = performance.now() - started;
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
  return { elapsedMs, ...parseRpcResult(text) };
}

async function measurePath(label, fetchFn) {
  const samples = [];
  const results = [];
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const method of ["eth_chainId", "eth_blockNumber"]) {
      try {
        const r = await timedRpc(fetchFn, method);
        samples.push(r.elapsedMs);
        results.push({ round, method, ok: true, ms: Math.round(r.elapsedMs), value: r.value });
        console.log(`${label} ${method} round=${round} ${Math.round(r.elapsedMs)}ms value=${r.value}`);
      } catch (err) {
        results.push({ round, method, ok: false, error: String(err?.message ?? err) });
        console.log(`${label} ${method} round=${round} FAILED: ${err?.message ?? err}`);
      }
    }
  }
  return { samples, results, summary: summarize(samples) };
}

const report = {
  measuredAt: new Date().toISOString(),
  rpcUrl: RPC_URL,
  rounds: ROUNDS,
  methods: ["eth_chainId", "eth_blockNumber"],
  note: "Read-only JSON-RPC only. No wallet, no signing, no transaction.",
  direct: null,
  mixnet: null,
  mixnetSetupMs: null,
  overheadRatioMedian: null,
};

report.direct = await measurePath("direct", fetch);

if (DIRECT_ONLY) {
  report.mixnet = {
    skipped: "direct-only run (--direct-only); mixnet not measured in this run",
    samples: [],
    results: [],
    summary: summarize([]),
  };
  console.log("mixnet skipped (--direct-only)");
} else try {
  const { setupMixTunnel, mixFetch, disconnectMixTunnel } =
    await import("@nymproject/mix-fetch");
  const setupStarted = performance.now();
  await setupMixTunnel();
  report.mixnetSetupMs = Math.round(performance.now() - setupStarted);
  console.log(`mixnet tunnel setup ${report.mixnetSetupMs}ms`);
  try {
    report.mixnet = await measurePath("mixnet", mixFetch);
  } finally {
    await disconnectMixTunnel();
  }
} catch (err) {
  report.mixnet = { error: String(err?.message ?? err), samples: [], results: [], summary: summarize([]) };
  console.log(`mixnet FAILED: ${err?.message ?? err}`);
}

report.overheadRatioMedian = overheadRatio(
  report.direct.summary.medianMs,
  report.mixnet.summary.medianMs,
);

await writeFile(
  new URL("./measurement-report.json", import.meta.url),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify({
  direct: report.direct.summary,
  mixnetSetupMs: report.mixnetSetupMs,
  mixnet: report.mixnet.summary,
  overheadRatioMedian: report.overheadRatioMedian,
}, null, 2));
