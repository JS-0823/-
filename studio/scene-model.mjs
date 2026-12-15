import { SCENE_PROTOTYPES } from "./scene-prototypes.mjs";

const CLIP = "Xenova/clip-vit-base-patch32";
const YOLOS = "Xenova/yolos-tiny";
export const SCENE_MODEL_OPTIONS = {
  clip: { revision: "6b7c523703ae26e39be4b03774966f8571c7f523", dtype: "q8" },
  person: { revision: "4c9a10a995f309a4183e74e0f5e9963418e7462d", dtype: "q8" },
};

export function createSceneAnalyzer({ AutoProcessor, CLIPVisionModelWithProjection, RawImage, pipeline }, options) {
  let visionLoad;
  let detectorLoad;
  const prototypes = Object.fromEntries(Object.entries(SCENE_PROTOTYPES).map(([name, encoded]) => {
    const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
    const vector = new DataView(bytes.buffer);
    return [name, Float32Array.from({ length: bytes.length / 2 }, (_, i) => vector.getInt16(i * 2, true) / 4096)];
  }));

  function loadConfig(spec) {
    const config = { ...spec };
    if (options.device) config.device = options.device;
    if (options.session_options) config.session_options = options.session_options;
    if (typeof options.progress_callback === "function") config.progress_callback = options.progress_callback;
    return config;
  }

  function vision() {
    if (!visionLoad) {
      visionLoad = (async () => {
        const config = loadConfig({ ...SCENE_MODEL_OPTIONS.clip, ...options.clip });
        const processor = await AutoProcessor.from_pretrained(CLIP, config);
        const model = await CLIPVisionModelWithProjection.from_pretrained(CLIP, config);
        return { processor, model };
      })().catch(error => { visionLoad = null; throw error; });
    }
    return visionLoad;
  }

  function detector() {
    if (!detectorLoad) {
      detectorLoad = pipeline("object-detection", YOLOS, loadConfig({ ...SCENE_MODEL_OPTIONS.person, ...options.person }))
        .then(model => {
          // Bound the detector's attention matrix on panoramas and high-resolution photos.
          model.processor.image_processor.size = { shortest_edge: 320, longest_edge: 480 };
          return model;
        })
        .catch(error => { detectorLoad = null; throw error; });
    }
    return detectorLoad;
  }

  async function embed(raw) {
    const { model, processor } = await vision();
    const { image_embeds } = await model(await processor(raw));
    return normalized(image_embeds.data);
  }

  async function describe(raw, superseded = () => false) {
    // The person model downloads alongside the vision embedding. Skipping it
    // changes who gets an 인물 tag, so it still runs for every photo.
    const detectorPromise = detector();
    const padded = await letterbox(raw, RawImage);
    const sharpness = measureSharpness(padded);
    const dark = measureDarkness(padded);
    const full = await embed(padded);
    if (superseded()) return null;
    const aspect = Math.min(raw.width, raw.height) / Math.max(raw.width, raw.height);
    const center = aspect < 0.91 ? await embed(raw) : full;
    const scores = {};
    for (const [name, reference] of Object.entries(prototypes)) {
      scores[name] = dot(full, reference) * 0.75 + dot(center, reference) * 0.25;
    }
    if (superseded()) return null;

    let person = null;
    let partial = false;
    try {
      const detect = await detectorPromise;
      if (superseded()) return null;
      const rows = await detect(raw, { threshold: 0.60, percentage: true });
      if (superseded()) return null;
      person = await verifyPerson(raw, rows, scores, embed, prototypes, superseded);
    } catch (error) {
      partial = true;
      console.warn("Local person detection unavailable", error);
    }
    const result = { ...chooseScene(scores, person, partial, { sharpness, dark }), personArea: person?.area || 0, partial };
    result.sharpness = sharpness;
    if (options.trace) result.trace = { scores, personFound: Boolean(person), sharpness, dark };
    return result;
  }

  describe.prepare = function prepare() {
    return Promise.all([vision(), detector()]).then(() => undefined);
  };

  return describe;
}

async function letterbox(raw, RawImage) {
  const edge = 224;
  const scale = edge / Math.max(raw.width, raw.height);
  const width = Math.max(1, Math.round(raw.width * scale));
  const height = Math.max(1, Math.round(raw.height * scale));
  const resized = (await raw.resize(width, height)).rgb();
  if (width === edge && height === edge) return resized;
  const pixels = new Uint8ClampedArray(edge * edge * 3);
  for (let i = 0; i < pixels.length; i += 3) pixels.set([123, 117, 104], i);
  const x = Math.floor((edge - width) / 2);
  const y = Math.floor((edge - height) / 2);
  for (let row = 0; row < height; row++) {
    pixels.set(resized.data.subarray(row * width * 3, (row + 1) * width * 3), ((row + y) * edge + x) * 3);
  }
  return new RawImage(pixels, edge, edge, 3);
}

// Mean absolute Laplacian of the 224px letterboxed frame, on a 0-255 scale.
// The flat padding contributes zero, so only photo pixels are counted.
export function measureSharpness(image) {
  const { data, width, height, channels } = image;
  const luma = new Float32Array(width * height);
  for (let i = 0, p = 0; i < luma.length; i++, p += channels) {
    luma[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }
  let total = 0;
  let counted = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const value = Math.abs(4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - width] - luma[i + width]);
      if (value === 0 && luma[i] === luma[i - 1] && luma[i] === luma[i - width]) continue;
      total += value;
      counted++;
    }
  }
  return counted ? total / counted : 0;
}

// Share of photo pixels darker than luma 50 in the letterboxed frame. The
// grey padding (123, 117, 104) is not counted.
export function measureDarkness(image) {
  const { data, channels } = image;
  let dark = 0;
  let counted = 0;
  for (let p = 0; p < data.length; p += channels) {
    if (data[p] === 123 && data[p + 1] === 117 && data[p + 2] === 104) continue;
    counted++;
    if (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2] < 50) dark++;
  }
  return counted ? dark / counted : 0;
}

function normalized(vector) {
  const norm = Math.hypot(...vector);
  return Float32Array.from(vector, value => value / norm);
}

function dot(a, b) {
  let value = 0;
  for (let i = 0; i < a.length; i++) value += a[i] * b[i];
  return value;
}

async function verifyPerson(raw, detections, scores, embed, prototypes, superseded) {
  const boxes = detections.filter(row => row.label === "person").sort((a, b) => b.score - a.score);
  // A confident, large box is sufficient. Tiny figures and ambiguous night
  // lights get a separate check on a crop of the original scene.
  const verified = [];
  for (const { score, box } of boxes) {
    if (verified.length >= 3) break;
    if (superseded()) break;
    const width = box.xmax - box.xmin;
    const height = box.ymax - box.ymin;
    const area = width * height;
    if (area >= 0.035 && score >= 0.84) {
      return { area };
    }
    if (height < 0.018 || area < 0.0002) continue;
    if (verified.some(existing => Math.abs(existing.xmin - box.xmin) < width * 0.55 &&
        Math.abs(existing.ymin - box.ymin) < height * 0.55)) continue;
    verified.push(box);
    const x = raw.width;
    const y = raw.height;
    const crop = await raw.crop([
      Math.floor((box.xmin - width * 0.45) * x),
      Math.floor((box.ymin - height * 0.25) * y),
      Math.ceil((box.xmax + width * 0.45) * x),
      Math.ceil((box.ymax + height * 0.25) * y),
    ]);
    const image = await embed(crop);
    const evidence = dot(image, prototypes.personCrop) - dot(image, prototypes.backgroundCrop);
    const minimum = scores.실내 > scores.풍경 && area < 0.003 ? 0.030 : 0.016;
    if (evidence > minimum || evidence > 0.004 && score > 0.95 && scores.인물 > 0.23) return { area };
  }
  return null;
}

const RELATED = {
  음식: [["실내", 0.040, 0.226]],
  인물: [["음식", 0.024, 0.203], ["실내", 0.028, 0.212]],
  풍경: [["노을", 0.027, 0.236]],
  바다: [["노을", 0.027, 0.222], ["여행", 0.015, 0.235]],
  노을: [["바다", 0.054, 0.222], ["풍경", 0.032, 0.229]],
  야경: [["건축물", 0.052, 0.226]],
  건축물: [["야경", 0.012, 0.235]],
  실내: [["음식", 0.020, 0.199]],
  여행: [["건축물", 0.064, 0.218], ["풍경", 0.027, 0.227]],
};

// Defocus and hand shake pull CLIP toward the "plain wall or abstract
// texture" description of 기타. On soft photos that pull is discounted so the
// subject that is still recognisable wins; sharp photos are unchanged.
export const DARK_NIGHT = { dark: 0.62, gap: 0.010, min: 0.215 };
export const SOFT_FOCUS = { sharp: 12, soft: 5, discount: 0.025 };

export function softOtherDiscount(sharpness, tuning = SOFT_FOCUS) {
  if (!(sharpness > 0)) return 0;
  const softness = (tuning.sharp - sharpness) / (tuning.sharp - tuning.soft);
  return Math.max(0, Math.min(1, softness)) * tuning.discount;
}

export function chooseScene(rawScores, person, partial = false, context = {}) {
  const discount = softOtherDiscount(context.sharpness, context.tuning);
  const scores = discount ? { ...rawScores, 기타: rawScores.기타 - discount } : rawScores;
  const ranked = Object.entries(scores).filter(([key]) => key !== "personCrop" && key !== "backgroundCrop")
    .sort((a, b) => b[1] - a[1]);
  const [first, score] = ranked[0];
  // Similarities are relative measurements. A close tie with "other" does
  // not justify a subject-specific correction.
  let scene = first !== "기타" && score >= 0.213 && score >= scores.기타 + 0.006 ? first : null;
  if (scene === "인물" && !person && !partial) {
    const [next, value] = ranked[1];
    scene = next !== "기타" && value > 0.227 && score - value < 0.024 ? next : null;
  }
  if (!scene && person?.area > 0.047) scene = "인물";
  if (scene === "실내" && person && scores.음식 >= 0.200 &&
      scores.음식 >= scores.실내 - 0.010) scene = "음식";
  if (scene === "건축물" && scores.야경 >= 0.235 &&
      scores.야경 >= scores.건축물 - 0.010) scene = "야경";
  // Mostly dark frames: blurred city lights or a lit garden at night score
  // close to 야경 but lose to 기타 or 식물. Darkness alone decides nothing;
  // 야경 must already be near the top.
  const night = context.nightTuning || DARK_NIGHT;
  if (scene !== "야경" && scene !== "인물" && context.dark >= night.dark &&
      scores.야경 >= night.min && scores.야경 >= score - night.gap) scene = "야경";
  const scenes = scene ? [scene] : [];
  if (person && scene !== "인물") scenes.push("인물");
  for (const [label, gap, min] of RELATED[scene] || []) {
    if (scenes.length >= 3) break;
    if (scene === "실내" && label === "음식" && !person) continue;
    if (scores[label] >= min && scores[label] >= scores[scene] - gap) scenes.push(label);
  }
  return { scene, scenes };
}
