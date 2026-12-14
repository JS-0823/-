import { createSceneAnalyzer } from "./scene-model.mjs";

const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2";
const WEIGHTS = [
  "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/6b7c523703ae26e39be4b03774966f8571c7f523/onnx/vision_model_quantized.onnx",
  "https://huggingface.co/Xenova/yolos-tiny/resolve/4c9a10a995f309a4183e74e0f5e9963418e7462d/onnx/model_quantized.onnx",
];

let runtime;
let pending;
let running = false;
let warmupStarted = false;
let probePromise = null;
let weightsWereCached = false;
let reportedReady = false;
let analyzing = false;
let sawWeights = false;
const files = new Map();
let lastPost = 0;

self.onmessage = ({ data }) => {
  if (data?.type === "warmup") {
    void warmup();
    return;
  }
  pending = data;
  if (!running) void runQueue();
};

function configureRuntime(module) {
  module.env.allowLocalModels = false;
  module.env.useBrowserCache = true;
  const wasm = module.env.backends.onnx.wasm;
  // GitHub Pages cannot send COOP/COEP, so cross-origin isolation is off and
  // SharedArrayBuffer is unavailable. More than one WASM thread then fails.
  wasm.numThreads = 1;
  if (self.crossOriginIsolated && (navigator.hardwareConcurrency || 1) > 1) {
    wasm.numThreads = Math.min(4, navigator.hardwareConcurrency);
  }
  return module;
}

function loadRuntime() {
  if (!runtime) {
    const loading = import(TRANSFORMERS)
      .then(module => {
        configureRuntime(module);
        const analyze = createSceneAnalyzer(module, { device: "wasm", progress_callback: onProgress });
        return { RawImage: module.RawImage, analyze };
      })
      .catch(error => {
        if (runtime === loading) runtime = null;
        throw error;
      });
    runtime = loading;
  }
  return runtime;
}

async function weightsCached() {
  if (typeof caches === "undefined") return false;
  try {
    const cache = await caches.open("transformers-cache");
    const hits = await Promise.all(WEIGHTS.map(url => cache.match(url)));
    return hits.every(Boolean);
  } catch (error) {
    return false;
  }
}

function snapshot() {
  let loaded = 0;
  let quoted = 0;
  let bigKnown = 0;
  for (const row of files.values()) {
    loaded += row.loaded || 0;
    if ((row.total || 0) >= 1_000_000) {
      bigKnown += 1;
      quoted += row.total;
    }
  }
  // Wait until both weight files report a size. Quoting the 9.7MB detector
  // alone made the bar look finished before the vision model started.
  const percent = bigKnown >= 2 && quoted > 0
    ? Math.max(0, Math.min(100, Math.round(loaded / quoted * 100)))
    : null;
  let phase = "download";
  if (analyzing) phase = "analyze";
  else if (weightsWereCached || (sawWeights && percent === 100)) phase = "prepare";
  return {
    type: "progress",
    phase,
    loaded,
    total: bigKnown >= 2 ? quoted : 0,
    percent,
    firstDownload: !weightsWereCached,
  };
}

function postProgress(force) {
  const now = Date.now();
  if (!force && now - lastPost < 150) return;
  lastPost = now;
  self.postMessage(snapshot());
}

function onProgress(info) {
  const file = info && (info.file || info.name);
  if (!file || info.status === "initiate" || info.status === "ready") {
    if (info?.status === "ready") postProgress(true);
    return;
  }
  const prev = files.get(file) || { loaded: 0, total: 0 };
  if ((info.total || prev.total || 0) > 5_000_000) sawWeights = true;
  if (info.status === "progress") {
    files.set(file, { loaded: info.loaded || prev.loaded, total: info.total || prev.total });
  } else if (info.status === "done") {
    const total = prev.total || prev.loaded;
    files.set(file, { loaded: total, total });
  }
  postProgress(info.status === "done");
}

function markReady() {
  if (reportedReady) return;
  reportedReady = true;
  const snap = snapshot();
  self.postMessage({ type: "ready", cached: weightsWereCached, bytes: snap.loaded, total: snap.total });
}

function announce() {
  if (!probePromise) {
    probePromise = weightsCached().then(cached => {
      weightsWereCached = cached;
      postProgress(true);
    }).catch(() => {
      weightsWereCached = false;
      postProgress(true);
    });
  }
  return probePromise;
}

async function ensureModels(analyze) {
  await announce();
  await analyze.prepare();
  postProgress(true);
  markReady();
}

async function warmup() {
  if (warmupStarted) return;
  warmupStarted = true;
  try {
    await announce();
    const { analyze } = await loadRuntime();
    await ensureModels(analyze);
  } catch (error) {
    warmupStarted = false;
    self.postMessage({ type: "warmup-error", error: String(error) });
  }
}

async function runQueue() {
  running = true;
  while (pending) {
    const job = pending;
    pending = null;
    try {
      await announce();
      const { RawImage, analyze } = await loadRuntime();
      await ensureModels(analyze);
      if (pending) continue;
      analyzing = true;
      postProgress(true);
      const image = new RawImage(job.data, job.width, job.height, 4);
      const result = await analyze(image, () => Boolean(pending));
      analyzing = false;
      if (result && !pending) self.postMessage({ id: job.id, result });
    } catch (error) {
      analyzing = false;
      if (!pending) self.postMessage({ id: job.id, error: String(error) });
    }
  }
  running = false;
}
