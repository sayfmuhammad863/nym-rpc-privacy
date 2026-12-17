// Pure helpers for the direct-vs-mixnet RPC measurement report.
// No network, no wallet: read-only JSON-RPC payloads only.

export const RPC_METHODS = ["eth_chainId", "eth_blockNumber"];

export function rpcPayload(method, id = 1) {
  if (!RPC_METHODS.includes(method)) {
    throw new Error(`method not allowed (read-only only): ${method}`);
  }
  return { jsonrpc: "2.0", id, method, params: [] };
}

export function parseRpcResult(body) {
  const data = typeof body === "string" ? JSON.parse(body) : body;
  if (data.error) throw new Error(`RPC error: ${JSON.stringify(data.error)}`);
  if (typeof data.result !== "string" || !data.result.startsWith("0x")) {
    throw new Error(`unexpected RPC result: ${JSON.stringify(data.result)}`);
  }
  return { hex: data.result, value: Number.parseInt(data.result, 16) };
}

export function summarize(samplesMs) {
  if (!Array.isArray(samplesMs) || samplesMs.length === 0) {
    return { count: 0, minMs: null, medianMs: null, maxMs: null, meanMs: null };
  }
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const mean = sorted.reduce((sum, v) => sum + v, 0) / sorted.length;
  const round = (v) => Math.round(v * 10) / 10;
  return {
    count: sorted.length,
    minMs: round(sorted[0]),
    medianMs: round(median),
    maxMs: round(sorted[sorted.length - 1]),
    meanMs: round(mean),
  };
}

export function overheadRatio(directMedianMs, mixnetMedianMs) {
  if (!directMedianMs || !mixnetMedianMs) return null;
  return Math.round((mixnetMedianMs / directMedianMs) * 100) / 100;
}
