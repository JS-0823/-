"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({});
vm.runInContext(readFileSync(join(__dirname, "../studio/diagnose.js"), "utf8"), context);
const { diagnoseDownscale, diagnosisLabels, recommendCandidates } = context;

function photo(width, height, pixel) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data.set([...pixel(x, y, width, height), 255], (y * width + x) * 4);
    }
  }
  return diagnoseDownscale(width, height, data);
}

const dark = photo(640, 400, (x, y) => (x * 13 + y * 7) % 47 === 0 ? [255, 240, 210] : [8, 10, 18]);
assert.ok(dark.night, "small lamps survive downsampling");
assert.ok(Math.abs(dark.point - 1 / 47) < 0.0005, "lamp fraction is not inflated");
assert.ok(dark.mean < 0.08, "small light sources do not bias exposure estimates");
assert.ok(recommendCandidates(dark)[0].values["노출"] <= 8);
assert.ok(recommendCandidates(dark)[1].values["노이즈 감소"] > 0);

const backlit = photo(80, 80, (x, y, w, h) => y < h * 0.32 ? [245, 248, 255] : [28, 26, 24]);
assert.ok(backlit.labels.includes("역광"));
assert.ok(backlit.labels.includes("하이라이트 날아감"));
const neutral = recommendCandidates(backlit)[0];
assert.ok(neutral.values["하이라이트"] < 0);
assert.ok(neutral.values["그림자"] > 10);

const skinLikeColor = photo(48, 48, () => [210, 160, 130]);
assert.ok(!skinLikeColor.labels.includes("인물"), "a skin-colored object is not evidence of a human");
assert.ok(!skinLikeColor.labels.includes("노을 하늘"), "a warm subject alone is not a sunset");
assert.ok(recommendCandidates(skinLikeColor, { safeWarm: 9 })[1].id === "safeWarm");

const sunset = { ...skinLikeColor, scene: "노을", scenes: ["노을", "바다"] };
assert.ok(diagnosisLabels(sunset).includes("노을 하늘"));
assert.ok(diagnosisLabels(sunset).includes("바다"));
assert.ok(recommendCandidates(sunset).some(row => row.id === "sunRich"));
assert.equal(recommendCandidates(sunset)[0].values["따뜻함"], 0);

const mixedFood = { ...backlit, scene: "음식", scenes: ["음식", "인물"] };
const mixed = recommendCandidates(mixedFood);
assert.ok(mixed.some(row => row.id === "portraitBright"));
assert.ok(mixed.every(row => row.options.protectSkin));
assert.ok(mixed[1].values["그림자"] >= 30);
assert.ok(recommendCandidates({ ...dark, scene: "야경", scenes: ["야경", "건축물"] }).some(row => row.id === "archClear"));

for (const scene of ["음식", "인물", "풍경", "바다", "노을", "야경", "건축물", "동물", "식물", "실내", "여행", null]) {
  const rows = recommendCandidates({ ...backlit, scene, scenes: scene ? [scene] : [] });
  assert.equal(rows.length, 4, String(scene));
  assert.equal(rows[0].id, "자연스럽게");
  assert.equal(new Set(rows.map(row => JSON.stringify(row.values))).size, 4);
  assert.ok(rows.every(row => Object.values(row.values).every(v => Number.isFinite(v) && Math.abs(v) <= 100)));
}
console.log("studio diagnosis and recommendations passed");

const distantPerson = { ...sunset, scenes: ["노을", "바다", "인물"], personArea: 0.002 };
assert.ok(diagnosisLabels(distantPerson).includes("인물"));
assert.ok(recommendCandidates(distantPerson).some(row => row.id === "sunRich"));
assert.ok(!recommendCandidates(distantPerson).some(row => row.options.protectSkin));

const { deferSceneWarmup } = context;
assert.equal(deferSceneWarmup(undefined), false);
assert.equal(deferSceneWarmup({ effectiveType: "4g", type: "wifi" }), false);
assert.equal(deferSceneWarmup({ effectiveType: "4g" }), false);
assert.equal(deferSceneWarmup({ saveData: true, type: "wifi" }), true);
assert.equal(deferSceneWarmup({ effectiveType: "4g", type: "cellular" }), true);
assert.equal(deferSceneWarmup({ effectiveType: "3g", type: "wifi" }), true);
assert.equal(deferSceneWarmup({ effectiveType: "2g" }), true);
assert.equal(deferSceneWarmup({ effectiveType: "slow-2g" }), true);
console.log("warmup deferral passed");

{
  const { deliverSceneMessage, setSceneMonitor } = context;
  const seen = [];
  setSceneMonitor({ progress: () => seen.push("progress"), ready: () => seen.push("ready"), failed: () => seen.push("failed") });
  deliverSceneMessage({ type: "progress", phase: "download" });
  deliverSceneMessage({ type: "warmup-error", error: "offline" });
  assert.deepEqual(seen, ["progress", "failed"]);
  // A monitor attached after the failure must not replay the stale download bar.
  const late = [];
  setSceneMonitor({ progress: () => late.push("progress"), ready: () => late.push("ready") });
  assert.deepEqual(late, []);
  console.log("warmup failure hides progress passed");
}
