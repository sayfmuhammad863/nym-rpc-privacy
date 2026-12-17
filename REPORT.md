# NymRpcPrivacy — technical report

Routing BNB Chain RPC traffic through the Nym mixnet with `mix-fetch`,
measured against a direct connection. Built for the Nym track of the
BNB Chain Privacy Hackathon (HackQuest). Read-only JSON-RPC only:
no wallet, no signing, no transaction, no funds.

- Measured at: 2026-12-17T21:22:29.191Z
- RPC endpoint: `https://data-seed-prebsc-1-s1.bnbchain.org:8545`
- Rounds per path: 3
- Methods (allowlisted, read-only): `eth_chainId`, `eth_blockNumber`
- Mixnet tunnel setup: 23290 ms

## Results

| Path | Samples | Min | Median | Max | Mean |
| --- | --- | --- | --- | --- | --- |
| Direct | 6 | 64.2 ms | 65.8 ms | 306.3 ms | 106.1 ms |
| Nym mixnet | 6 | 817.6 ms | 905.8 ms | 11743 ms | 2720.6 ms |

Median overhead ratio (mixnet / direct): **13.77×**

### Per-call samples

| Path | Round | Method | Latency | Value |
| --- | --- | --- | --- | --- |
| Direct | 0 | eth_chainId | 306 ms | 97 |
| Direct | 0 | eth_blockNumber | 67 ms | 149073170 |
| Direct | 1 | eth_chainId | 65 ms | 97 |
| Direct | 1 | eth_blockNumber | 64 ms | 149073170 |
| Direct | 2 | eth_chainId | 64 ms | 97 |
| Direct | 2 | eth_blockNumber | 70 ms | 149073170 |
| Nym mixnet | 0 | eth_chainId | 11743 ms | 97 |
| Nym mixnet | 0 | eth_blockNumber | 818 ms | 149073249 |
| Nym mixnet | 1 | eth_chainId | 972 ms | 97 |
| Nym mixnet | 1 | eth_blockNumber | 839 ms | 149073253 |
| Nym mixnet | 2 | eth_chainId | 1118 ms | 97 |
| Nym mixnet | 2 | eth_blockNumber | 833 ms | 149073258 |

## Methodology

1. Direct path: Node `fetch` POSTs the JSON-RPC payload to the RPC
   endpoint; latency is wall-clock until the response body is read.
2. Mixnet path: `@nymproject/mix-fetch` (`setupMixTunnel` + `mixFetch`,
   official docs: https://nym.com/docs/developers/mix-fetch/get-started)
   sends the identical payload through the Nym mixnet; the request
   exits via an IPR exit gateway before reaching the RPC endpoint.
3. Only `eth_chainId` and `eth_blockNumber` are permitted — the
   allowlist in `stats.mjs` throws for any other method, so the tool
   cannot sign or broadcast anything even if misconfigured.

## Metadata exposure analysis

| Observer | Direct path sees | Mixnet path sees |
| --- | --- | --- |
| RPC endpoint | Caller's IP address, request timing, methods called | Exit gateway's IP address, request timing, methods called |
| Caller's ISP / local network | Destination RPC host, timing, packet sizes (TLS hides payload) | Connection to a Nym gateway, timing, packet sizes |
| Nym mix nodes | — | Sphinx-encrypted packets; no single node sees both sender and destination |
| Exit gateway | — | Destination RPC host and timing; TLS still terminates at the RPC server, so payload stays encrypted end-to-end |

What the mixnet hides: the link between the caller's IP address and the
RPC queries (and therefore between the caller and any addresses those
queries mention). What it does not hide: the content of the queries from
the RPC endpoint itself, request timing patterns, or anything the caller
reveals inside the payload. Latency overhead is the price of the
mixing delays that make traffic analysis harder.

## Limitations

- Single RPC endpoint, single machine, small sample size; numbers are indicative, not a benchmark.
- Testnet RPC (`eth_chainId` = 97); mainnet latency may differ.
- Read-only calls only — write-path (transaction broadcast) privacy is out of scope for this tool.

## Reproduce

```bash
npm install
npm test                 # offline allowlist/stats/report tests
node measure.mjs 5       # direct + mixnet, writes measurement-report.json
node measure.mjs 5 --direct-only
node report.mjs          # renders this REPORT.md
```
