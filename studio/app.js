"use strict";

const PREVIEW_EDGE = 1600;
const EXPORT_EDGE = 4096;

const stageEl = document.getElementById("stage");
const viewEl = document.getElementById("view");
const origEl = document.getElementById("orig");
const handleEl = document.getElementById("handle");
const fileEl = document.getElementById("file");
const statusEl = document.getElementById("status");
const holdHintEl = document.getElementById("holdhint");
const chipsEl = document.getElementById("chips");
const toolsEl = document.getElementById("tools");
const strengthEl = document.getElementById("strength");
const strengthOut = document.getElementById("strength-out");
const splitBtn = document.getElementById("split");
const detailsEl = document.getElementById("details");
const slidersEl = document.getElementById("sliders");
const resetBtn = document.getElementById("reset");
const recipeBox = document.getElementById("recipe-box");
const recipeEl = document.getElementById("recipe");
const copyBtn = document.getElementById("copy");
const saveRow = document.getElementById("save-row");
const saveBtn = document.getElementById("save");
const messageEl = document.getElementById("message");

const engine = createStudioEngine(viewEl);
stageEl.dataset.engine = engine.kind;

const state = {
  base: blankValues(),
  overrides: {},
  strength: 100,
  filter: "",
  chip: "",
  split: false,
  splitX: 0.5,
  holding: false,
  preview: null,
  full: null,
  exporting: false,
};

buildChips();
buildSliders();
syncControls();

fileEl.addEventListener("change", function () {
  const file = fileEl.files && fileEl.files[0];
  fileEl.value = "";
  if (file) loadFile(file);
});

strengthEl.addEventListener("input", function () {
  state.strength = Number(strengthEl.value);
  strengthOut.textContent = String(state.strength);
  scheduleRender();
});

splitBtn.addEventListener("click", function () {
  state.split = !state.split;
  splitBtn.setAttribute("aria-pressed", state.split ? "true" : "false");
  splitBtn.classList.toggle("on", state.split);
  syncOrig();
});

resetBtn.addEventListener("click", function () {
  state.overrides = {};
  state.strength = 100;
  strengthEl.value = "100";
  strengthOut.textContent = "100";
  if (state.chip === "자동" && state.preview) state.base = analyzeCanvas(state.preview);
  else if (state.chip && STUDIO_LOOKS[state.chip]) applyLook(state.chip, false);
  else state.base = blankValues();
  scheduleRender();
});

copyBtn.addEventListener("click", function () {
  const text = recipeText(effectiveValues(), state.filter);
  const done = function () { setMessage("값을 복사했어요. 사진 앱 슬라이더에 그대로 넣으면 돼요."); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
  } else {
    fallbackCopy(text);
    done();
  }
});

saveBtn.addEventListener("click", function () {
  if (!state.full || state.exporting) return;
  exportJpeg();
});

let holdTimer = 0;
stageEl.addEventListener("pointerdown", function (event) {
  if (event.target.closest && event.target.closest(".handle")) return;
  if (!state.preview) return;
  const startX = event.clientX;
  const startY = event.clientY;
  holdTimer = window.setTimeout(function () {
    state.holding = true;
    syncOrig();
  }, 160);
  function move(e) {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 12) end();
  }
  function end() {
    window.clearTimeout(holdTimer);
    stageEl.removeEventListener("pointermove", move);
    stageEl.removeEventListener("pointerup", end);
    stageEl.removeEventListener("pointercancel", end);
    if (state.holding) {
      state.holding = false;
      syncOrig();
    }
  }
  stageEl.addEventListener("pointermove", move);
  stageEl.addEventListener("pointerup", end);
  stageEl.addEventListener("pointercancel", end);
});

let dragging = false;
handleEl.addEventListener("pointerdown", function (event) {
  dragging = true;
  handleEl.setPointerCapture(event.pointerId);
  moveSplit(event);
  event.preventDefault();
});
handleEl.addEventListener("pointermove", function (event) {
  if (!dragging) return;
  moveSplit(event);
});
handleEl.addEventListener("pointerup", function () { dragging = false; });
handleEl.addEventListener("pointercancel", function () { dragging = false; });

window.addEventListener("resize", function () {
  if (state.preview) layoutStage(state.preview.width, state.preview.height);
});

let raf = 0;
function scheduleRender() {
  if (raf) return;
  raf = window.requestAnimationFrame(function () {
    raf = 0;
    draw();
  });
}

function draw() {
  if (!state.preview) return;
  engine.render(effectiveValues(), { mono: state.filter.indexOf("모노") >= 0 });
  paintSliders();
  paintRecipe();
  syncOrig();
}

async function loadFile(file) {
  setMessage("");
  statusEl.textContent = "사진을 열고 있어요.";
  try {
    const full = await decodeOriented(file, Math.min(EXPORT_EDGE, engine.maxTexture || EXPORT_EDGE));
    const previewSize = fitSize(full.width, full.height, PREVIEW_EDGE);
    const preview = scaleCanvas(full, previewSize.w, previewSize.h);
    state.full = full;
    state.preview = preview;
    state.overrides = {};
    state.base = blankValues();
    state.filter = "";
    state.chip = "";
    state.strength = 100;
    state.split = false;
    strengthEl.value = "100";
    strengthOut.textContent = "100";
    splitBtn.classList.remove("on");
    splitBtn.setAttribute("aria-pressed", "false");
    reveal();
    layoutStage(preview.width, preview.height);
    origEl.width = preview.width;
    origEl.height = preview.height;
    origEl.getContext("2d").drawImage(preview, 0, 0, preview.width, preview.height);
    engine.setSource(preview);
    markChips();
    scheduleRender();
    statusEl.textContent = "룩을 고르거나 세부 조정으로 값을 바꿔 보세요.";
  } catch (e) {
    statusEl.textContent = "이미지를 열지 못했어요. JPG나 PNG로 다시 골라 주세요.";
  }
}

function reveal() {
  stageEl.hidden = false;
  holdHintEl.hidden = false;
  chipsEl.hidden = false;
  toolsEl.hidden = false;
  detailsEl.hidden = false;
  recipeBox.hidden = false;
  saveRow.hidden = false;
}

async function decodeOriented(file, maxEdge) {
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (e) {
    bitmap = await createImageBitmap(file);
  }
  const size = fitSize(bitmap.width, bitmap.height, maxEdge);
  const full = scaleCanvas(bitmap, size.w, size.h);
  if (bitmap.close) bitmap.close();
  return full;
}

function scaleCanvas(source, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

function fitSize(width, height, maxEdge) {
  const longEdge = Math.max(width, height);
  if (longEdge <= maxEdge) return { w: width, h: height };
  const scale = maxEdge / longEdge;
  return { w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)) };
}

function layoutStage(width, height) {
  const parent = stageEl.parentElement.clientWidth || 360;
  let cssW = parent;
  let cssH = cssW * (height / width);
  const maxH = Math.min(window.innerHeight * 0.42, 420);
  if (cssH > maxH) {
    cssH = maxH;
    cssW = cssH * (width / height);
  }
  stageEl.style.width = Math.round(cssW) + "px";
  stageEl.style.height = Math.round(cssH) + "px";
}

function blankValues() {
  const values = {};
  for (let i = 0; i < STUDIO_SLIDERS.length; i += 1) values[STUDIO_SLIDERS[i]] = 0;
  return values;
}

function effectiveValues() {
  const values = {};
  const scale = state.strength / 100;
  for (let i = 0; i < STUDIO_SLIDERS.length; i += 1) {
    const key = STUDIO_SLIDERS[i];
    if (Object.prototype.hasOwnProperty.call(state.overrides, key)) values[key] = clampSlider(state.overrides[key]);
    else values[key] = clampSlider(Math.round((state.base[key] || 0) * scale));
  }
  return values;
}

function clampSlider(n) { return Math.max(-100, Math.min(100, n)); }

function buildChips() {
  const auto = document.createElement("button");
  auto.type = "button";
  auto.className = "chip";
  auto.dataset.id = "자동";
  auto.setAttribute("role", "radio");
  auto.innerHTML = "자동<small>" + STUDIO_VIBE["자동"] + "</small>";
  auto.addEventListener("click", function () { selectChip("자동"); });
  chipsEl.appendChild(auto);
  for (let i = 0; i < STUDIO_ORDER.length; i += 1) {
    const id = STUDIO_ORDER[i];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.dataset.id = id;
    button.setAttribute("role", "radio");
    button.innerHTML = id + "<small>" + (STUDIO_VIBE[id] || "") + "</small>";
    button.addEventListener("click", function () { selectChip(id); });
    chipsEl.appendChild(button);
  }
}

function selectChip(id) {
  state.overrides = {};
  state.strength = 100;
  strengthEl.value = "100";
  strengthOut.textContent = "100";
  if (id === "자동") {
    state.chip = "자동";
    state.filter = "";
    state.base = state.preview ? analyzeCanvas(state.preview) : blankValues();
  } else {
    applyLook(id, true);
  }
  markChips();
  scheduleRender();
}

function applyLook(id, setChip) {
  const look = STUDIO_LOOKS[id];
  if (!look) return;
  state.base = blankValues();
  const keys = Object.keys(look.values);
  for (let i = 0; i < keys.length; i += 1) state.base[keys[i]] = look.values[keys[i]];
  state.filter = look.filter || "";
  if (setChip) state.chip = id;
}

function markChips() {
  const chips = chipsEl.querySelectorAll(".chip");
  let active = null;
  for (let i = 0; i < chips.length; i += 1) {
    const on = chips[i].dataset.id === state.chip;
    chips[i].classList.toggle("on", on);
    chips[i].setAttribute("aria-checked", on ? "true" : "false");
    if (on) active = chips[i];
  }
  if (active && active.scrollIntoView) active.scrollIntoView({ inline: "center", block: "nearest" });
}

function buildSliders() {
  for (let i = 0; i < STUDIO_SLIDERS.length; i += 1) {
    const key = STUDIO_SLIDERS[i];
    const label = document.createElement("label");
    label.className = "slider";
    const name = document.createElement("span");
    name.textContent = key;
    const output = document.createElement("output");
    output.textContent = "0";
    const input = document.createElement("input");
    input.type = "range";
    input.min = "-100";
    input.max = "100";
    input.value = "0";
    input.dataset.key = key;
    input.addEventListener("input", function () {
      state.overrides[key] = clampSlider(Number(input.value));
      output.textContent = formatNumber(state.overrides[key]);
      scheduleRender();
    });
    label.appendChild(name);
    label.appendChild(output);
    label.appendChild(input);
    slidersEl.appendChild(label);
  }
}

function paintSliders() {
  const values = effectiveValues();
  const inputs = slidersEl.querySelectorAll("input");
  for (let i = 0; i < inputs.length; i += 1) {
    const key = inputs[i].dataset.key;
    if (document.activeElement === inputs[i]) continue;
    inputs[i].value = String(values[key]);
    inputs[i].previousSibling.textContent = formatNumber(values[key]);
  }
}

function paintRecipe() {
  recipeEl.textContent = recipeText(effectiveValues(), state.filter);
}

function recipeText(values, filter) {
  const parts = [];
  for (let i = 0; i < STUDIO_SLIDERS.length; i += 1) {
    const key = STUDIO_SLIDERS[i];
    const n = values[key] || 0;
    if (n) parts.push(key + " " + formatNumber(n));
  }
  if (filter) parts.push("필터 " + filter);
  return parts.length ? parts.join(" · ") : "조정 없음";
}

function formatNumber(n) { return n > 0 ? "+" + n : String(n); }

function syncOrig() {
  if (state.holding) {
    origEl.style.opacity = "1";
    origEl.style.clipPath = "none";
  } else if (state.split) {
    origEl.style.opacity = "1";
    const cut = ((1 - state.splitX) * 100).toFixed(2);
    origEl.style.clipPath = "inset(0 " + cut + "% 0 0)";
  } else {
    origEl.style.opacity = "0";
    origEl.style.clipPath = "none";
  }
  handleEl.hidden = !state.split;
  handleEl.style.left = (state.splitX * 100) + "%";
}

function syncControls() {
  strengthOut.textContent = String(state.strength);
  syncOrig();
}

function moveSplit(event) {
  const rect = stageEl.getBoundingClientRect();
  const x = (event.clientX - rect.left) / Math.max(rect.width, 1);
  state.splitX = Math.max(0.06, Math.min(0.94, x));
  if (!state.split) {
    state.split = true;
    splitBtn.classList.add("on");
    splitBtn.setAttribute("aria-pressed", "true");
  }
  syncOrig();
}

function analyzeCanvas(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const width = canvas.width;
  const height = canvas.height;
  const data = ctx.getImageData(0, 0, width, height).data;
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / 9000)));
  let count = 0;
  let sum = 0;
  let sum2 = 0;
  let hi = 0;
  let sh = 0;
  let sat = 0;
  let cast = 0;
  let green = 0;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const yv = r * 0.2126 + g * 0.7152 + b * 0.0722;
      sum += yv;
      sum2 += yv * yv;
      count += 1;
      if (yv > 0.92) hi += 1;
      if (yv < 0.06) sh += 1;
      const maxc = Math.max(r, g, b);
      const minc = Math.min(r, g, b);
      sat += maxc === 0 ? 0 : (maxc - minc) / maxc;
      cast += r - b;
      green += g - (r + b) / 2;
    }
  }
  const mean = sum / count;
  const std = Math.sqrt(Math.max(0, sum2 / count - mean * mean));
  const satM = sat / count;
  const castM = cast / count;
  const greenM = green / count;
  const hiR = hi / count;
  const shR = sh / count;
  const values = blankValues();
  if (mean < 0.45) values["노출"] = clampSlider(Math.round((0.45 - mean) * 90));
  else if (mean > 0.66) values["노출"] = clampSlider(Math.round((0.66 - mean) * 80));
  if (hiR > 0.035) values["하이라이트"] = clampSlider(Math.round(-Math.max(8, (hiR - 0.035) * 240)));
  if (shR > 0.06) values["그림자"] = clampSlider(Math.round(Math.max(8, (shR - 0.06) * 200)));
  if (std < 0.14) values["대비"] = clampSlider(Math.round((0.14 - std) * 140));
  else if (std > 0.28) values["대비"] = clampSlider(Math.round((0.28 - std) * 90));
  if (mean < 0.5 && shR > 0.04) values["휘도"] = clampSlider(Math.round(10 + (0.5 - mean) * 30));
  if (satM < 0.32) values["생동감"] = clampSlider(Math.round((0.32 - satM) * 70));
  else if (satM > 0.62) values["생동감"] = clampSlider(Math.round((0.62 - satM) * 40));
  if (castM > 0.05) values["따뜻함"] = clampSlider(Math.round(-castM * 90));
  else if (castM < -0.05) values["따뜻함"] = clampSlider(Math.round(-castM * 90));
  if (greenM > 0.035) values["색조"] = clampSlider(Math.round(greenM * 80));
  else if (greenM < -0.035) values["색조"] = clampSlider(Math.round(greenM * 80));
  values["노출"] = clampNamed(values["노출"], -24, 28);
  values["하이라이트"] = clampNamed(values["하이라이트"], -42, 0);
  values["그림자"] = clampNamed(values["그림자"], 0, 36);
  values["대비"] = clampNamed(values["대비"], -16, 18);
  values["휘도"] = clampNamed(values["휘도"], 0, 22);
  values["생동감"] = clampNamed(values["생동감"], -12, 20);
  values["따뜻함"] = clampNamed(values["따뜻함"], -18, 18);
  values["색조"] = clampNamed(values["색조"], -14, 14);
  return values;
}

function clampNamed(n, min, max) {
  if (!n) return 0;
  return Math.max(min, Math.min(max, n));
}

async function exportJpeg() {
  state.exporting = true;
  saveBtn.disabled = true;
  setMessage("새 JPEG를 만들고 있어요. 원본은 그대로예요.");
  try {
    engine.setSource(state.full);
    engine.render(effectiveValues(), { mono: state.filter.indexOf("모노") >= 0 });
    const blob = await engine.toBlob(0.92);
    engine.setSource(state.preview);
    scheduleRender();
    if (!blob) throw new Error("blob");
    const file = new File([blob], "studio.jpg", { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "보정한 사진" });
        setMessage("공유 시트를 열었어요. 원본은 그대로이고, 새 사진으로 저장하면 돼요.");
        return;
      } catch (e) {
        if (e && e.name === "AbortError") {
          setMessage("저장을 취소했어요. 원본은 그대로예요.");
          return;
        }
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "studio.jpg";
    link.click();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
    setMessage("새 JPEG를 내려받았어요. 원본 파일은 바꾸지 않았어요.");
  } catch (e) {
    engine.setSource(state.preview);
    scheduleRender();
    setMessage("저장하지 못했어요. 다시 시도해 주세요. 원본은 그대로예요.");
  } finally {
    state.exporting = false;
    saveBtn.disabled = false;
  }
}

function fallbackCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  document.body.appendChild(area);
  area.select();
  try { document.execCommand("copy"); } catch (e) { /* ignore */ }
  area.remove();
}

function setMessage(text) { messageEl.textContent = text; }

if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(function () {});
  });
}
