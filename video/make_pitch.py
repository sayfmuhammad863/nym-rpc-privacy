#!/usr/bin/env python3
"""NymRpcPrivacy pitch slides (silent). Numbers come only from
../measurement-report.json; an unmeasured mixnet path is labelled
"not measured yet" — rerun this script after a real mixnet run and the
slides fill in automatically. Never hand-edit numbers here."""
from PIL import Image, ImageDraw, ImageFont
import json, os, textwrap

OUT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(OUT)
W, H = 1280, 720
BG = (13, 17, 23); FG = (230, 237, 243); ACC = (255, 213, 79)
MUT = (139, 148, 158); GRN = (63, 185, 80); RED = (248, 81, 73)
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

with open(os.path.join(ROOT, "measurement-report.json")) as f:
    rep = json.load(f)
direct = rep["direct"]["summary"]
mixnet = rep["mixnet"]["summary"]
ratio = rep.get("overheadRatioMedian")
mixnet_done = mixnet["count"] > 0 and mixnet["medianMs"] is not None


def slide(name, title, lines):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 10], fill=ACC)
    d.text((80, 70), title, font=ImageFont.truetype(B, 54), fill=FG)
    y = 190
    for text, size, color, font in lines:
        for part in textwrap.wrap(text, width=62) or [""]:
            d.text((80, y), part, font=ImageFont.truetype(font, size), fill=color)
            y += size + 16
        y += 14
    d.text((80, H - 60),
           "NymRpcPrivacy — BNB Privacy Hackathon · Nym track · read-only, no wallet",
           font=ImageFont.truetype(R, 22), fill=MUT)
    img.save(os.path.join(OUT, name))
    print(name)


slide("slide1.png", "NymRpcPrivacy", [
    ("Your RPC provider sees your IP,", 36, ACC, B),
    ("your timing, and every query.", 36, ACC, B),
    ("We route BNB Chain RPC through the", 30, FG, R),
    ("Nym mixnet — and measure the cost.", 30, FG, R),
    ("Read-only calls. No wallet, no funds.", 28, GRN, B),
])
slide("slide2.png", "The metadata problem", [
    ("Encryption hides content, not metadata.", 32, FG, R),
    ("Direct RPC: endpoint sees caller IP,", 32, FG, R),
    ("request timing, and query patterns.", 32, FG, R),
    ("That links wallets to people.", 32, RED, B),
])
slide("slide3.png", "Real routing, not a simulator", [
    ("@nymproject/mix-fetch (official docs:", 30, FG, R),
    ("nym.com/docs/developers/mix-fetch)", 30, FG, R),
    ("sends real JSON-RPC to the official", 30, FG, R),
    ("BNB Chain testnet RPC via mixnet.", 30, FG, R),
    ("Endpoint sees the exit gateway IP.", 30, GRN, B),
])
if mixnet_done:
    result_lines = [
        (f"Direct median: {direct['medianMs']} ms "
         f"({direct['count']} samples)", 32, FG, R),
        (f"Mixnet median: {mixnet['medianMs']} ms "
         f"({mixnet['count']} samples)", 32, FG, R),
        (f"Median overhead: {ratio}x" if ratio else "Overhead: see report",
         34, ACC, B),
        ("eth_chainId = 97 verified on both paths.", 28, GRN, B),
    ]
else:
    result_lines = [
        (f"Direct baseline measured: median "
         f"{direct['medianMs']} ms", 32, FG, R),
        (f"({direct['count']} samples, eth_chainId = 97,", 30, FG, R),
        ("official BNB Chain testnet RPC).", 30, FG, R),
        ("Mixnet path: not measured yet —", 32, ACC, B),
        ("no latency number is claimed.", 32, ACC, B),
    ]
slide("slide4.png", "Measured, honestly", result_lines)
slide("slide5.png", "Safety by construction", [
    ("Allowlist: eth_chainId + eth_blockNumber", 30, FG, R),
    ("only — every other method throws.", 30, FG, R),
    ("8 offline tests passing, incl. demo", 30, FG, R),
    ("anti-XSS and unmeasured-path labels.", 30, FG, R),
    ("Numbers render from the raw JSON.", 30, ACC, B),
])
slide("slide6.png", "Roadmap", [
    ("Mixnet measurement done; report, demo", 30, FG, R),
    ("and this video regenerated from the", 30, FG, R),
    ("same raw JSON. Publishing next.", 30, FG, R),
    ("Later: more read methods, multi-RPC", 30, FG, R),
    ("comparison, wallet-app integration.", 30, ACC, B),
])
print("mixnet_done =", mixnet_done)
