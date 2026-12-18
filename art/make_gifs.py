"""Renders assets/prism.gif from scene.js.  Needs node, plus: pip install pillow numpy

python3 art/make_gifs.py                 # the README prism
python3 art/make_gifs.py brain space     # any other shape, same folder
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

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
    ims, prev = [], None
    for a in lo:
        d = a if prev is None else np.where(a == prev, key, a).astype(np.uint8)
        prev = a
        im = Image.fromarray(np.kron(d, np.ones((SCALE, SCALE), np.uint8)))
        im.putpalette(pal + [0] * (768 - len(pal)))
        ims.append(im)
    path = ROOT / "assets" / f"{name}.gif"
    path.parent.mkdir(exist_ok=True)
    ims[0].save(path, save_all=True, append_images=ims[1:], duration=round(secs * 1000 / frames), loop=0,
                disposal=1, transparency=key, optimize=False)
    print(f"{path.name:12} {path.stat().st_size / 1e6:5.2f} MB  {frames} frames")
