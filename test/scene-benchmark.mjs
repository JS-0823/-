// Run with Transformers.js 3.5.2 installed and the photo copies in a local directory.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import * as hf from "@huggingface/transformers";
import { createSceneAnalyzer } from "../studio/scene-model.mjs";

const photoDir = process.argv[2];
if (!photoDir) throw new Error("Usage: node test/scene-benchmark.mjs <photo-directory>");
if (process.env.PHOTO_MODEL_DIR) {
  hf.env.localModelPath = process.env.PHOTO_MODEL_DIR;
  hf.env.allowRemoteModels = false;
}
const fixtures = JSON.parse(await readFile(new URL("./scene-fixtures.json", import.meta.url), "utf8"));
const analyze = createSceneAnalyzer(hf, {
  device: "cpu", session_options: { intraOpNumThreads: 3, interOpNumThreads: 1 },
});
const counts = () => ({ primary: 0, personTP: 0, personFP: 0, personFN: 0, personTN: 0, combinations: 0 });
const v18 = counts();
const v19 = counts();
const milliseconds = [];
let combinationCount = 0;

function record(metric, photo, result) {
  if (photo.primary.includes(result.scene)) metric.primary++;
  if (photo.person !== null) {
    const present = result.scenes.includes("인물");
    if (present) metric[photo.person ? "personTP" : "personFP"]++;
    else metric[photo.person ? "personFN" : "personTN"]++;
  }
  if (photo.tags.length && photo.tags.every(tag => result.scenes.includes(tag))) metric.combinations++;
}

for (const photo of fixtures) {
  let raw = await hf.RawImage.read(join(photoDir, photo.id + ".jpg"));
  const scale = Math.min(1, 640 / Math.max(raw.width, raw.height));
  raw = await raw.resize(Math.max(1, Math.round(raw.width * scale)), Math.max(1, Math.round(raw.height * scale)));
  const start = performance.now();
  const result = await analyze(raw);
  if (result.partial) throw new Error("Person detector unavailable");
  milliseconds.push(Math.round(performance.now() - start));
  if (photo.tags.length) combinationCount++;
  record(v18, photo, photo.v18);
  record(v19, photo, result);

  const missed = photo.tags.filter(tag => !result.scenes.includes(tag));
  const unexpectedPerson = photo.person !== null && photo.person !== result.scenes.includes("인물");
  if (missed.length || unexpectedPerson || !photo.primary.includes(result.scene)) {
    console.log(JSON.stringify({ photo: photo.id, missed, unexpectedPerson, result }));
  }
}

const warm = milliseconds.slice(1).sort((a, b) => a - b);
console.log(JSON.stringify({
  photos: fixtures.length, combinationCount, v18, v19,
  milliseconds: { initial: milliseconds[0], median: warm[Math.floor(warm.length / 2)], p95: warm[Math.ceil(warm.length * 0.95) - 1] },
}, null, 2));
