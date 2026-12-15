import assert from "node:assert/strict";
import { chooseScene, measureDarkness, measureSharpness, softOtherDiscount } from "../studio/scene-model.mjs";

const scores = {
  음식: 0.18, 인물: 0.18, 풍경: 0.19, 바다: 0.19, 노을: 0.18, 야경: 0.17, 건축물: 0.18,
  동물: 0.18, 식물: 0.18, 실내: 0.18, 여행: 0.18, 기타: 0.19,
};
const person = { area: 0.021 };
assert.deepEqual(chooseScene({ ...scores, 음식: 0.26, 실내: 0.23 }, person), {
  scene: "음식", scenes: ["음식", "인물", "실내"],
});
assert.deepEqual(chooseScene({ ...scores, 실내: 0.26, 음식: 0.257 }, null), { scene: "실내", scenes: ["실내"] });
assert.deepEqual(chooseScene({ ...scores, 야경: 0.28, 건축물: 0.237, 여행: 0.242 }, null), {
  scene: "야경", scenes: ["야경", "건축물"],
});
assert.deepEqual(chooseScene({ ...scores, 기타: 0.27, 인물: 0.26 }, null), { scene: null, scenes: [] });
assert.deepEqual(chooseScene({ ...scores, 인물: 0.27 }, null), { scene: null, scenes: [] });
assert.deepEqual(chooseScene({ ...scores, 인물: 0.27 }, null, true), { scene: "인물", scenes: ["인물"] });
assert.deepEqual(chooseScene({ ...scores, 여행: 0.28, 건축물: 0.23 }, person), {
  scene: "여행", scenes: ["여행", "인물", "건축물"],
});

// Soft photos: 기타 ("plain wall or abstract texture") loses its blur pull.
const blurry = { ...scores, 기타: 0.266, 풍경: 0.262 };
assert.deepEqual(chooseScene(blurry, null), { scene: null, scenes: [] });
assert.deepEqual(chooseScene(blurry, null, false, { sharpness: 30 }), { scene: null, scenes: [] });
assert.deepEqual(chooseScene(blurry, null, false, { sharpness: 4 }), { scene: "풍경", scenes: ["풍경"] });
// A clearly abstract soft photo still stays unclassified.
assert.deepEqual(chooseScene({ ...scores, 기타: 0.263, 동물: 0.229 }, null, false, { sharpness: 6.8 }), { scene: null, scenes: [] });
assert.equal(softOtherDiscount(undefined), 0);
assert.equal(softOtherDiscount(12), 0);
assert.equal(softOtherDiscount(5), 0.025);

const flat = { data: new Uint8ClampedArray(8 * 8 * 3).fill(128), width: 8, height: 8, channels: 3 };
assert.equal(measureSharpness(flat), 0);
const stripes = { ...flat, data: flat.data.map((_, i) => (Math.floor(i / 3) % 2 ? 255 : 0)) };
assert.ok(measureSharpness(stripes) > 100);

// Dark frames: 야경 wins only when it is already within 0.010 of the top.
const garden = { ...scores, 식물: 0.262, 야경: 0.257 };
assert.deepEqual(chooseScene(garden, null, false, { dark: 0.3 }), { scene: "식물", scenes: ["식물"] });
assert.equal(chooseScene(garden, null, false, { dark: 0.7 }).scene, "야경");
assert.equal(chooseScene({ ...scores, 노을: 0.27, 야경: 0.25 }, null, false, { dark: 0.8 }).scene, "노을");
assert.equal(chooseScene({ ...scores, 인물: 0.27, 야경: 0.265 }, { area: 0.2 }, false, { dark: 0.8 }).scene, "인물");
const padded = { data: new Uint8ClampedArray([123, 117, 104, 10, 10, 10, 200, 200, 200, 20, 20, 20]), channels: 3 };
assert.equal(measureDarkness(padded), 2 / 3);
console.log("scene selection passed");
