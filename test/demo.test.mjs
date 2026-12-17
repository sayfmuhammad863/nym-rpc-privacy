import { test } from "node:test";
import assert from "node:assert/strict";
import { renderDemo } from "../demo.mjs";

const base = {
  measuredAt: "2026-12-18T00:00:00Z",
  rpcUrl: "https://example.invalid:8545",
  rounds: 5,
  methods: ["eth_chainId", "eth_blockNumber"],
  direct: { summary: { count: 10, minMs: 80.1, medianMs: 81.2, maxMs: 486.7, meanMs: 121.9 } },
  mixnet: { summary: { count: 0 }, skipped: "direct-only run" },
  overheadRatioMedian: null,
};

test("demo shows real direct median and labels mixnet unmeasured", () => {
  const html = renderDemo(base);
  assert.match(html, /81\.2 ms/);
  assert.match(html, /Not measured yet/);
  assert.match(html, /not available until both paths/);
});

test("demo shows ratio only when both paths measured, and escapes input", () => {
  const html = renderDemo({
    ...base,
    rpcUrl: 'https://x.invalid/"><script>alert(1)</script>',
    mixnet: { summary: { count: 10, minMs: 900, medianMs: 1200, maxMs: 2000, meanMs: 1300 } },
    overheadRatioMedian: 14.8,
  });
  assert.match(html, /1200 ms/);
  assert.match(html, /14\.8×/);
  assert.doesNotMatch(html, /<script>alert/);
});
