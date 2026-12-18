// Dumps raw palette-index frames of one shape to stdout, for make_gifs.py.
// usage: node art/frames.js <shape> <frames> <seconds>
const S = require("../scene.js");
const [shape, frames, secs] = [process.argv[2], +process.argv[3], +process.argv[4]];
const scene = S.create(112), w = S.SHAPES.map(n => +(n === shape));
const out = Buffer.alloc(scene.W * scene.H * frames), img = new Uint8Array(scene.W * scene.H);
for (let f = 0; f < frames; f++) { scene.render(img, f * secs / frames, w); out.set(img, f * img.length); }
require("fs").writeSync(1, JSON.stringify({ w: scene.W, h: scene.H, pal: S.PAL }) + "\n");
let off = 0; while (off < out.length) off += require("fs").writeSync(1, out, off);
