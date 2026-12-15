// Robustness benchmark for distant people, blurry night scenes and unusual
// compositions. Run with Transformers.js 3.5.2 installed:
//   node test/scene-hard-benchmark.mjs <fixtures.json> <photo-directory>
// Each fixture is read from <id>.jpg. Variants made by
// test/make-stress-variants.py are read from <id>~<variant>.jpg and scored
// with the same labels. An empty primary list or person: null is not scored.
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import * as hf from "@huggingface/transformers";
import { createSceneAnalyzer } from "../studio/scene-model.mjs";

const [fixturePath, photoDir] = process.argv.slice(2);
if (!fixturePath || !photoDir) throw new Error("Usage: node test/scene-hard-benchmark.mjs <fixtures.json> <photo-directory>");
if (process.env.PHOTO_MODEL_DIR) {
  hf.env.localModelPath = process.env.PHOTO_MODEL_DIR;
  hf.env.allowRemoteModels = false;
}
const fixtures = JSON.parse(await readFile(resolve(fixturePath), "utf8"));
const files = new Set(await readdir(photoDir));
const threads = Number(process.env.PHOTO_THREADS || 1);
const analyze = createSceneAnalyzer(hf, {
  device: "cpu", session_options: { intraOpNumThreads: threads, interOpNumThreads: 1 },
  trace: Boolean(process.env.PHOTO_TRACE),
});
const traces = [];

const groups = {};
const metric = () => ({ photos: 0, primary: 0, primaryScored: 0, personTP: 0, personFN: 0, personFP: 0, personTN: 0, tags: 0, tagsScored: 0 });
function bucket(name) { return groups[name] ??= metric(); }
function record(names, photo, result) {
  for (const name of names) {
    const row = bucket(name);
    row.photos++;
    if (photo.primary.length) {
      row.primaryScored++;
      if (photo.primary.includes(result.scene)) row.primary++;
    }
    if (photo.person !== null) {
      const present = result.scenes.includes("인물");
      row[photo.person ? (present ? "personTP" : "personFN") : (present ? "personFP" : "personTN")]++;
    }
    if (photo.tags.length) {
      row.tagsScored++;
      if (photo.tags.every(tag => result.scenes.includes(tag))) row.tags++;
    }
  }
}

const milliseconds = [];
const verbose = process.env.PHOTO_VERBOSE === "1";
for (const photo of fixtures) {
  const variants = [...files].filter(name => name === photo.id + ".jpg" || name.startsWith(photo.id + "~"));
  for (const name of variants.sort()) {
    const variant = name.includes("~") ? name.slice(name.indexOf("~") + 1, -4) : "original";
    let raw = await hf.RawImage.read(join(photoDir, name));
    const scale = Math.min(1, 640 / Math.max(raw.width, raw.height));
    raw = await raw.resize(Math.max(1, Math.round(raw.width * scale)), Math.max(1, Math.round(raw.height * scale)));
    const start = performance.now();
    const result = await analyze(raw);
    milliseconds.push(Math.round(performance.now() - start));
    if (process.env.PHOTO_TRACE) traces.push({ id: photo.id, variant, primary: photo.primary, person: photo.person, tags: photo.tags, trace: result.trace, personArea: result.personArea, sharpness: result.sharpness ?? null });
    const group = photo.id.split("-")[0];
    record(["all", "variant:" + variant, "group:" + group], photo, result);
    const wrongPrimary = photo.primary.length && !photo.primary.includes(result.scene);
    const wrongPerson = photo.person !== null && photo.person !== result.scenes.includes("인물");
    const missed = photo.tags.filter(tag => !result.scenes.includes(tag));
    if (verbose || wrongPrimary || wrongPerson || missed.length) {
      console.log(JSON.stringify({ photo: photo.id, variant, wrongPrimary: Boolean(wrongPrimary), wrongPerson, missed, scene: result.scene, scenes: result.scenes }));
    }
  }
}

if (process.env.PHOTO_TRACE) {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(process.env.PHOTO_TRACE, JSON.stringify(traces));
}
const sorted = milliseconds.slice(1).sort((a, b) => a - b);
console.log(JSON.stringify({
  groups,
  milliseconds: { median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.ceil(sorted.length * 0.95) - 1] },
}, null, 1));
