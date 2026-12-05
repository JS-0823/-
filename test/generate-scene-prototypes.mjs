// Run in this checkout with @huggingface/transformers@3.5.2 installed and Node 22+.
import { AutoTokenizer, CLIPTextModelWithProjection, env } from "@huggingface/transformers";
import { writeFile } from "node:fs/promises";
import { SCENE_MODEL_OPTIONS } from "../studio/scene-model.mjs";

const prompts = {
  음식: ["a close-up photo of a plated meal, prepared food or a dessert", "a photo of food dishes served on a dining table", "a food photography shot focused on a meal"],
  인물: ["a portrait photo of a person with a visible face", "a photo of a group of people posing for a picture", "a candid photo focused on a person or a human face"],
  풍경: ["a wide photo of a natural landscape, mountains and valleys", "a scenic view of countryside, a forest or a mountain lake"],
  바다: ["a coastal photo of the sea, shore or a beach", "a seascape photo with ocean waves or turquoise salt water"],
  노을: ["a photo of a sunset or sunrise with warm light on the horizon", "a landscape with an orange or pink sunset sky at dusk"],
  야경: ["a night cityscape with glowing buildings and lights", "a photo taken outdoors at night under a dark sky with artificial lights", "an urban skyline at twilight with illuminated buildings and deep blue sky"],
  건축물: ["an exterior photo of a building showing its architecture", "a city street or skyline with prominent buildings", "a photo of a monument, temple or historic structure"],
  동물: ["a photo focused on a pet, dog or cat", "a photo of a wild animal or a bird"],
  식물: ["a close-up photo focused on flowers, leaves or plants", "a photograph of a flower garden or potted plants"],
  실내: ["a photo mainly showing an indoor room and its furniture", "a photograph of the interior of a house, cafe or restaurant"],
  여행: ["a vacation photo of tourists visiting a famous landmark", "a travel snapshot of visitors sightseeing at a monument or on a scenic hike", "a tourism photo of a recognizable tourist attraction"],
  기타: ["a close-up photo of a manufactured object or a product", "a photo of a vehicle, sign, document or other everyday object", "a photo of a plain wall or an abstract texture"],
  personCrop: ["a cropped photo of a human person standing, walking or sitting", "a photo of a human figure with a head and body, a pedestrian", "a photo of a person with visible clothing or a human silhouette"],
  backgroundCrop: ["a close-up photo of rocks, trees or vegetation with no human subjects", "a crop of a building, street, railing, parked car or window", "a blurry close-up of a light, reflection, shadow or inanimate object"],

};

const name = "Xenova/clip-vit-base-patch32";
const options = {
  ...SCENE_MODEL_OPTIONS.clip, device: "cpu", session_options: { intraOpNumThreads: 3, interOpNumThreads: 1 },
};
if (process.env.PHOTO_MODEL_DIR) {
  env.localModelPath = process.env.PHOTO_MODEL_DIR;
  env.allowRemoteModels = false;
}
const tokenizer = await AutoTokenizer.from_pretrained(name, options);
const model = await CLIPTextModelWithProjection.from_pretrained(name, options);
const lines = Object.entries(prompts);
const prototypes = [];
try {
  for (const [tag, texts] of lines) {
    const { text_embeds } = await model(tokenizer(texts, { padding: true, truncation: true }));
    const mean = new Float64Array(text_embeds.dims[1]);
    for (const embedding of text_embeds) {
      const norm = Math.hypot(...embedding.data);
      embedding.data.forEach((value, index) => { mean[index] += value / (norm * texts.length); });
    }
    const bytes = Buffer.alloc(mean.length * 2);
    mean.forEach((value, index) => bytes.writeInt16LE(Math.round(value * 4096), index * 2));
    prototypes.push(`  // ${texts.join(" | ")}
  ${JSON.stringify(tag)}: ${JSON.stringify(bytes.toString("base64"))},`);
  }
} finally {
  await model.dispose();
}

const output = [
  "// Mean CLIP q8 text embeddings encoded as signed 16-bit integers.",
  "// Regenerate with test/generate-scene-prototypes.mjs.",
  "export const SCENE_PROTOTYPES = {",
  ...prototypes,
  "};",
  "",
].join(String.fromCharCode(10));
await writeFile(new URL("../studio/scene-prototypes.mjs", import.meta.url), output);
