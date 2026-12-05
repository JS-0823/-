"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({});
vm.runInContext(readFileSync(join(__dirname, "../studio/engine.js"), "utf8"), context);
const { createCanvas2DEngine } = context;

function render(data, width, height, values) {
  let frame;
  const ctx = {
    drawImage() {},
    getImageData() { return { data }; },
    createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
    putImageData(image) { frame = image.data; },
  };
  const engine = createCanvas2DEngine({ getContext: () => ctx });
  engine.setSource({ width, height });
  engine.render(values, { adaptive: true });
  return frame;
}

const width = 40;
const height = 30;
const gray = new Uint8ClampedArray(width * height * 4);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const luma = x < 20 ? 36 + ((x + y) % 2 ? 5 : -5) : 120;
    gray.set([luma, luma, luma, 255], (y * width + x) * 4);
  }
}
assert.deepEqual(render(gray, width, height, {}), gray, "zero values must render the original pixels");
const cleaned = render(gray, width, height, { "노이즈 감소": 50 });
const sample = (pixels, x, y) => pixels[(y * width + x) * 4];
assert.ok(Math.abs(sample(cleaned, 5, 5) - sample(cleaned, 6, 5)) < 6, "dark grain softens");
assert.equal(sample(cleaned, 20, 10), 120, "strong edges are preserved");

const blue = new Uint8ClampedArray([21, 157, 240, 255]);
const highlight = render(blue, 1, 1, { 밝기: 22, 대비: 15, 생동감: 20, 따뜻함: -12 });
assert.ok(highlight[2] < 254 && highlight[2] > highlight[1] && highlight[1] > highlight[0],
  "a saturated color remains distinct below the clipping threshold");
const white = new Uint8ClampedArray([255, 255, 255, 255]);
assert.deepEqual(render(white, 1, 1, {}), white, "an original white pixel stays white");
console.log("studio adaptive rendering passed");
