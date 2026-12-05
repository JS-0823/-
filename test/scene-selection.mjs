import assert from "node:assert/strict";
import { chooseScene } from "../studio/scene-model.mjs";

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
console.log("scene selection passed");
