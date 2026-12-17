import assert from "node:assert/strict";
import test from "node:test";
import { renderReport } from "../report.mjs";

const base = {
  measuredAt: "2026-12-18T00:00:00.000Z",
  rpcUrl: "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
  rounds: 5,
  methods: ["eth_chainId", "eth_blockNumber"],
  note: "Read-only JSON-RPC only.",
  direct: {
    samples: [100, 120],
    results: [
      { round: 0, method: "eth_chainId", ok: true, ms: 100, value: 97 },
      { round: 0, method: "eth_blockNumber", ok: true, ms: 120, value: 149000000 },
    ],
    summary: { count: 2, minMs: 100, medianMs: 110, maxMs: 120, meanMs: 110 },
  },
  mixnet: {
    skipped: "direct-only run (--direct-only); mixnet not measured in this run",
    samples: [],
    results: [],
    summary: { count: 0, minMs: null, medianMs: null, maxMs: null, meanMs: null },
  },
  mixnetSetupMs: null,
  overheadRatioMedian: null,
};

test("report shows real direct numbers and honest unmeasured mixnet", () => {
  const md = renderReport(base);
  assert.match(md, /\| Direct \| 2 \| 100 ms \| 110 ms \| 120 ms \| 110 ms \|/);
  assert.match(md, /Nym mixnet \| not measured yet/);
  assert.match(md, /Median overhead ratio: not available/);
  assert.match(md, /Mixnet path not measured yet/);
  assert.doesNotMatch(md, /overhead ratio \(mixnet \/ direct\): \*\*/);
});

test("report shows overhead ratio only when both paths measured", () => {
  const both = {
    ...base,
    mixnet: {
      samples: [1100],
      results: [{ round: 0, method: "eth_chainId", ok: true, ms: 1100, value: 97 }],
      summary: { count: 1, minMs: 1100, medianMs: 1100, maxMs: 1100, meanMs: 1100 },
    },
    mixnetSetupMs: 4200,
    overheadRatioMedian: 10,
  };
  const md = renderReport(both);
  assert.match(md, /Median overhead ratio \(mixnet \/ direct\): \*\*10×\*\*/);
  assert.match(md, /Mixnet tunnel setup: 4200 ms/);
  assert.doesNotMatch(md, /not measured yet/);
});
