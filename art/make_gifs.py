"""Renders assets/prism.gif from scene.js.  Needs node, plus: pip install pillow numpy

python3 art/make_gifs.py                 # the README prism
python3 art/make_gifs.py brain space     # any other shape, same folder

Also writes prism-dark.webp: no sky, edges dissolving into pixels, so the art
blends into GitHub's dark page instead of sitting on it as a box.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32


def frameless(lo, pal, key):
    """Same frames with a transparent sky and dissolving edges."""
    n, h, w = lo.shape
    y, x = np.mgrid[0:h, 0:w]
    fade = np.minimum.reduce([x / 26, (w - 1 - x) / 34, (h - 1 - y) / 15])
    grain = np.random.default_rng(1973).random((h, w))     # roughened, so the fade never ends in a neat line
    gone = fade * 1.15 - 0.15 < BAYER[y % 4, x % 4] * 0.5 + grain * 0.5
    pal = pal[:]
    pal[3:9] = [0x0f, 0x15, 0x26, 0x14, 0x1b, 0x36]        # sky glow, tuned to GitHub's #0d1117
    out = np.where(gone | (lo == 0) | (lo == 13), key, lo)  # 0 = empty sky, 13 = unlit moon
    return out.astype(np.uint8), pal


def save(path, frames, pal, secs, key):
    ims = []
    for a in frames:
        im = Image.fromarray(np.kron(a, np.ones((SCALE, SCALE), np.uint8)))
        im.putpalette(pal + [0] * (768 - len(pal)))
        ims.append(im)
    path.parent.mkdir(exist_ok=True)
    opts = dict(save_all=True, duration=round(secs * 1000 / len(ims)), loop=0)
    if path.suffix == ".webp":
        for im in ims:
            im.info["transparency"] = key
        ims = [im.convert("RGBA") for im in ims]
        opts.update(lossless=True, quality=60, method=3)
    else:
        opts.update(disposal=1, transparency=key, optimize=False)
    ims[0].save(path, append_images=ims[1:], **opts)
    print(f"{path.name:14} {path.stat().st_size / 1e6:5.2f} MB  {len(ims)} frames")


ROOT, SCALE = Path(__file__).resolve().parent.parent, 6
# The prism has four equal sides, so a quarter turn already loops perfectly.
JOBS = {"prism": (60, 2.4), "brain": (120, 9.6), "space": (120, 9.6), "physics": (120, 9.6), "music": (120, 9.6)}

for name in [a for a in sys.argv[1:] if a in JOBS] or ["prism"]:
    frames, secs = JOBS[name]
    raw = subprocess.run(["node", ROOT / "art/frames.js", name, str(frames), str(secs)], capture_output=True, check=True).stdout
    head, data = raw.split(b"\n", 1)
    meta = json.loads(head)
    pal = [int(h[i:i + 2], 16) for h in meta["pal"] for i in (0, 2, 4)]
    key = len(meta["pal"])                       # transparent = unchanged since last frame
    lo = np.frombuffer(data, np.uint8).reshape(frames, meta["h"], meta["w"])
    delta = [lo[0]] + [np.where(b == a, key, b).astype(np.uint8) for a, b in zip(lo, lo[1:])]
    save(ROOT / "assets" / f"{name}.gif", delta, pal, secs, key)
    if name == "prism":
        clear, dark = frameless(lo, pal, key)
        save(ROOT / "assets" / "prism-dark.webp", clear, dark, secs, key)
