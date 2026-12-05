import { createSceneAnalyzer } from "./scene-model.mjs";

let runtime;
let pending;
let running = false;

self.onmessage = ({ data }) => {
  pending = data;
  if (!running) void runQueue();
};

async function runQueue() {
  running = true;
  while (pending) {
    const job = pending;
    pending = null;
    try {
      runtime ??= import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2")
        .then(module => {
          module.env.allowLocalModels = false;
          module.env.useBrowserCache = true;
          module.env.backends.onnx.wasm.numThreads = 1;
          return { RawImage: module.RawImage, analyze: createSceneAnalyzer(module, { device: "wasm" }) };
        }).catch(error => { runtime = null; throw error; });
      const { RawImage, analyze } = await runtime;
      if (pending) continue;
      const image = new RawImage(job.data, job.width, job.height, 4);
      const result = await analyze(image, () => Boolean(pending));
      if (result && !pending) self.postMessage({ id: job.id, result });
    } catch (error) {
      if (!pending) self.postMessage({ id: job.id, error: String(error) });
    }
  }
  running = false;
}
