import assert from "node:assert/strict";
import test from "node:test";
import {
  overheadRatio,
  parseRpcResult,
  rpcPayload,
  summarize,
} from "../stats.mjs";

test("only read-only RPC methods are allowed", () => {
  assert.deepEqual(rpcPayload("eth_chainId"), {
    jsonrpc: "2.0",
    id: 1,
    method: "eth_chainId",
    params: [],
  });
  assert.throws(() => rpcPayload("eth_sendTransaction"), /not allowed/);
  assert.throws(() => rpcPayload("eth_sendRawTransaction"), /not allowed/);
});

test("parseRpcResult decodes hex chain id 97", () => {
  assert.deepEqual(parseRpcResult('{"jsonrpc":"2.0","id":1,"result":"0x61"}'), {
    hex: "0x61",
    value: 97,
  });
  assert.throws(() => parseRpcResult('{"error":{"code":-1}}'), /RPC error/);
});

test("summarize computes median/min/max/mean", () => {
  assert.deepEqual(summarize([300, 100, 200]), {
    count: 3,
    minMs: 100,
    medianMs: 200,
    maxMs: 300,
    meanMs: 200,
  });
  assert.equal(summarize([]).count, 0);
});

test("overheadRatio compares medians", () => {
  assert.equal(overheadRatio(200, 1000), 5);
  assert.equal(overheadRatio(null, 1000), null);
});
