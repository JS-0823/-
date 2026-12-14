"use strict";

(function () {

const PREVIEW_EDGE = 1600;
const EXPORT_EDGE = 4096;
const TASTE_KEY = "studio-taste-v1";

const previewPinEl = document.getElementById("preview-pin");
const stageEl = document.getElementById("stage");
const viewEl = document.getElementById("view");
const origEl = document.getElementById("orig");
const handleEl = document.getElementById("handle");
const fileEl = document.getElementById("studio-file");
const emptyEl = document.getElementById("empty");
const statusEl = document.getElementById("status");
const holdHintEl = document.getElementById("holdhint");
const diagnosisEl = document.getElementById("diagnosis");
const candidatesEl = document.getElementById("candidates");
const upgradeEl = document.getElementById("model-upgrade");
const modelProgressEl = document.getElementById("model-progress");
const modelProgressLabel = document.getElementById("model-progress-label");
const modelProgressPct = document.getElementById("model-progress-pct");
const modelProgressBar = document.getElementById("model-progress-bar");
const modelProgressNote = document.getElementById("model-progress-note");
const candActionsEl = document.getElementById("cand-actions");
const favBtn = document.getElementById("fav");
const prefResetBtn = document.getElementById("pref-reset");
const favForm = document.getElementById("fav-form");
const favNameEl = document.getElementById("fav-name");
const moreStylesEl = document.getElementById("more-styles");
const cardSaveBtn = document.getElementById("card-save");
const chipsEl = document.getElementById("chips");
const toolsEl = document.getElementById("tools");
const strengthEl = document.getElementById("strength");
const strengthOut = document.getElementById("strength-out");
const splitBtn = document.getElementById("split");
const detailsEl = document.getElementById("studio-details");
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
  options: { adaptive: true },
  chip: "",
  split: false,
  splitX: 0.5,
  holding: false,
  preview: null,
  full: null,
  exporting: false,
  diag: null,
  family: "",
  candidates: [],
  lookTouched: false,
  analyzing: false,
  pendingUpgrade: null,
};

buildChips();
buildSliders();
syncControls();

let selectionVersion=0;
fileEl.addEventListener("change", async function () {
  const file = fileEl.files && fileEl.files[0];
  if (!file) return;
  const version=++selectionVersion;
  try { await loadFile(file,version); }
  finally { if(version===selectionVersion) fileEl.value=""; }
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
  if (state.applied) {
    state.base = Object.assign(blankValues(), state.applied.values);
    state.filter = state.applied.filter || "";
  } else if (state.chip === "자동" && state.preview) state.base = analyzeCanvas(state.preview);
  else if (state.chip && STUDIO_LOOKS[state.chip]) applyLook(state.chip, false);
  else state.base = blankValues();
  scheduleRender();
});

favBtn.addEventListener("click", function () {
  favForm.hidden = false;
  favNameEl.value = nextFavoriteName();
  favNameEl.focus();
});

favForm.addEventListener("submit", function (event) {
  event.preventDefault();
  saveFavorite(favNameEl.value);
  favForm.hidden = true;
});

prefResetBtn.addEventListener("click", function () {
  localStorage.removeItem(TASTE_KEY);
  favForm.hidden = true;
  if (state.preview) renderCandidates();
  setMessage("취향 기록을 지웠어요.");
});

cardSaveBtn.addEventListener("click", function () { saveCardImage(); });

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
  if (state.preview) placePreview();
});

let pinFrame = 0;
function updatePreviewPin() {
  pinFrame = 0;
  const y = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
  const t = Math.min(1, y / 140);
  document.documentElement.style.setProperty("--preview-t", t.toFixed(3));
  if (state.preview) placePreview();
}
window.addEventListener("scroll", function () {
  if (pinFrame) return;
  pinFrame = window.requestAnimationFrame(updatePreviewPin);
}, { passive: true });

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
  engine.render(effectiveValues(), { ...state.options, mono: state.filter.indexOf("모노") >= 0 });
  paintSliders();
  paintRecipe();
  syncOrig();
}

async function loadFile(file, version) {
  const photoStarted = performance.now();
  setMessage("");
  statusEl.hidden = false;
  statusEl.textContent = "사진을 열고 있어요.";
  try {
    const full = await decodeOriented(file, Math.min(EXPORT_EDGE, engine.maxTexture || EXPORT_EDGE));
    if(version!==selectionVersion)return;
    const previewSize = fitSize(full.width, full.height, PREVIEW_EDGE);
    const preview = scaleCanvas(full, previewSize.w, previewSize.h);
    state.full = full;
    state.preview = preview;
    state.overrides = {};
    state.base = blankValues();
    state.filter = "";
    state.options = { adaptive: true };
    state.chip = "";
    state.lookTouched = false;
    state.pendingUpgrade = null;
    state.strength = 100;
    state.split = false;
    strengthEl.value = "100";
    strengthOut.textContent = "100";
    splitBtn.classList.remove("on");
    splitBtn.setAttribute("aria-pressed", "false");
    if (upgradeEl) upgradeEl.hidden = true;
    reveal();
    origEl.width = preview.width;
    origEl.height = preview.height;
    origEl.getContext("2d").drawImage(preview, 0, 0, preview.width, preview.height);
    engine.setSource(preview);
    state.diag = diagnoseCanvas(preview);
    state.family = "";
    state.applied = null;
    renderDiagnosis();
    renderCandidates();
    markChips();
    scheduleRender();
    statusEl.hidden = true;
    const timing = {
      recommendationsMs: Math.round(performance.now() - photoStarted),
      modelMs: 0,
      upgraded: "pending",
    };
    window.__photoTimings = window.__photoTimings || [];
    window.__photoTimings.push(timing);
    try { performance.mark("studio-recommendations"); } catch (e) { /* ignore */ }
    const currentDiag = state.diag;
    const isCurrent = () => state.diag === currentDiag;
    state.analyzing = true;
    if (sceneModelsReady()) showModelProgress({ phase: "analyze", firstDownload: false, percent: null, loaded: 0, total: 0 });
    Promise.resolve().then(() => recognizeLocalScene(preview)).then(result => {
      if (!isCurrent()) return;
      state.analyzing = false;
      timing.modelMs = Math.round(performance.now() - photoStarted);
      hideModelProgress();
      if (!result) return;
      if (state.lookTouched) {
        state.pendingUpgrade = result;
        timing.upgraded = "held";
        if (upgradeEl) upgradeEl.hidden = false;
        return;
      }
      timing.upgraded = "applied";
      applySceneUpgrade(currentDiag, result, false);
    }).catch(error => {
      if (!isCurrent()) return;
      state.analyzing = false;
      timing.modelMs = Math.round(performance.now() - photoStarted);
      timing.upgraded = "fallback";
      hideModelProgress();
      console.warn("Local scene analysis unavailable", error);
      renderDiagnosis();
      setAnalysisNote("기본 분석으로 추천했어요");
    });
    window.requestAnimationFrame(function () { placePreview(); });
  } catch (e) {
    if (version !== selectionVersion) return;
    statusEl.hidden = false;
    statusEl.textContent = "이미지를 열지 못했어요. JPG나 PNG로 다시 골라 주세요.";
    console.warn("Photo load failed",e);
  }
}

function reveal() {
  if (emptyEl) emptyEl.hidden = true;
  if (previewPinEl) previewPinEl.hidden = false;
  stageEl.hidden = false;
  holdHintEl.hidden = false;
  diagnosisEl.hidden = false;
  candidatesEl.hidden = false;
  candActionsEl.hidden = false;
  toolsEl.hidden = false;
  moreStylesEl.hidden = false;
  detailsEl.hidden = false;
  recipeBox.hidden = false;
  if (saveRow) saveRow.hidden = true;
  if (saveBtn) saveBtn.disabled = false;
}

async function decodeOriented(file, maxEdge) {
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (e) {
    try { bitmap = await createImageBitmap(file); }
    catch (_) {
      const url=URL.createObjectURL(file);
      try {
        const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=url;});
        const size=fitSize(img.naturalWidth,img.naturalHeight,maxEdge);
        return scaleCanvas(img,size.w,size.h);
      } finally { URL.revokeObjectURL(url); }
    }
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

function placePreview() {
  if (!state.preview || !stageEl) return;
  const imgW = state.preview.width;
  const imgH = state.preview.height;
  const boxW = stageEl.clientWidth;
  const boxH = stageEl.clientHeight;
  if (!imgW || !imgH || !boxW || !boxH) return;
  const scale = Math.min(boxW / imgW, boxH / imgH);
  const cssW = Math.max(1, Math.round(imgW * scale));
  const cssH = Math.max(1, Math.round(imgH * scale));
  const left = Math.round((boxW - cssW) / 2);
  const top = Math.round((boxH - cssH) / 2);
  [viewEl, origEl].forEach(function (canvas) {
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.style.left = left + "px";
    canvas.style.top = top + "px";
  });
  handleEl.style.left = Math.round(left + cssW * state.splitX) + "px";
  handleEl.style.top = top + "px";
  handleEl.style.height = cssH + "px";
  handleEl.style.bottom = "auto";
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

function restoreScroll(y) {
  window.scrollTo(0, y);
  window.requestAnimationFrame(function () { window.scrollTo(0, y); });
}

function selectChip(id) {
  state.lookTouched = true;
  const y = window.scrollY || document.documentElement.scrollTop || 0;
  state.overrides = {};
  state.strength = 100;
  strengthEl.value = "100";
  strengthOut.textContent = "100";
  state.family = "";
  clearCandidateMark();
  if (id === "자동") {
    state.chip = "자동";
    state.filter = "";
    state.options = {};
    state.base = state.preview ? analyzeCanvas(state.preview) : blankValues();
    state.applied = { values: Object.assign(blankValues(), state.base), filter: "" };
  } else {
    applyLook(id, true);
    state.applied = { values: Object.assign(blankValues(), state.base), filter: state.filter };
    bumpFamily(styleFamilyForLook(id));
  }
  markChips();
  scheduleRender();
  restoreScroll(y);
}

function applyLook(id, setChip) {
  const look = STUDIO_LOOKS[id];
  if (!look) return;
  state.base = blankValues();
  const keys = Object.keys(look.values);
  for (let i = 0; i < keys.length; i += 1) state.base[keys[i]] = look.values[keys[i]];
  state.filter = look.filter || "";
  state.options = {};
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
  if (!active || !active.parentElement) return;
  const row = active.parentElement;
  const left = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
  row.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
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
    input.min = key === "노이즈 감소" ? "0" : "-100";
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
  const values = effectiveValues();
  const rows = cardRows(values, state.filter);
  if (!rows.length) {
    recipeEl.innerHTML = "<li><span class=\"k\">조정 없음</span><span class=\"v\">0</span></li>";
    return;
  }
  recipeEl.innerHTML = rows.map(function (row) {
    return "<li><span class=\"k\">" + row.key + "</span><span class=\"v\">" + row.value + "</span></li>";
  }).join("");
}

function cardRows(values, filter) {
  const rows = [];
  for (let i = 0; i < CARD_ORDER.length; i += 1) {
    const key = CARD_ORDER[i];
    const n = values[key] || 0;
    if (n) rows.push({ key: key, value: formatNumber(n) });
  }
  if (filter) rows.push({ key: "필터", value: filter });
  return rows;
}

function recipeText(values, filter) {
  const rows = cardRows(values, filter);
  if (!rows.length) return "조정 없음";
  return rows.map(function (row) { return row.key + " " + row.value; }).join("\n");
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
  placePreview();
}

function syncControls() {
  strengthOut.textContent = String(state.strength);
  syncOrig();
}

function moveSplit(event) {
  const rect = viewEl.getBoundingClientRect();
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
    engine.render(effectiveValues(), { ...state.options, mono: state.filter.indexOf("모노") >= 0 });
    const blob = await engine.toBlob(0.92);
    engine.setSource(state.preview);
    scheduleRender();
    if (!blob) throw new Error("blob");
    const file = new File([blob], "studio.jpg", { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "보정한 사진" });
        bumpFamily(state.family);
        setMessage("공유 시트를 열었어요. 원본은 그대로이고, 새 사진으로 저장하면 돼요.");
        return;
      } catch (e) {
        if (e && e.name === "AbortError") {
          setMessage("저장을 취소했어요. 원본은 그대로예요.");
          return;
        }
      }
    }
    bumpFamily(state.family);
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

function setAnalysisNote(text) {
  const prior = diagnosisEl.querySelector(".analysis-note");
  if (prior) prior.remove();
  if (!text) return;
  const note = document.createElement("span");
  note.className = "chip analysis-note";
  note.textContent = text;
  diagnosisEl.prepend(note);
}

function applySceneUpgrade(diag, result, holdLook) {
  diag.scene = result.scene;
  diag.scenes = result.scenes;
  diag.personArea = result.personArea;
  diag.labels = diagnosisLabels(diag);
  renderDiagnosis();
  if (result.partial) setAnalysisNote("장면 분석 적용 · 인물 감지 제한");
  else if (!result.scene) setAnalysisNote("기본 보정 추천");
  renderCandidates({ animate: true, keepId: holdLook ? state.chip : "" });
}

function renderDiagnosis() {
  diagnosisEl.innerHTML = "";
  const labels = state.diag && state.diag.labels ? state.diag.labels : [];
  for (let i = 0; i < labels.length; i += 1) {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = labels[i];
    diagnosisEl.appendChild(chip);
  }
}

function renderCandidates(options) {
  if (!state.diag || !state.preview) return;
  const keepId = options && options.keepId;
  const prefs = loadPrefs();
  const previous = state.candidates || [];
  let generated = recommendCandidates(state.diag, prefs.counts);
  if (keepId) {
    const kept = previous.find(function (row) { return row.id === keepId && !row.favorite; });
    if (kept) {
      const index = generated.findIndex(function (row) { return row.id === keepId; });
      if (index >= 0) generated[index] = kept;
      else generated.splice(1, 0, kept);
    }
  }
  const favorites = prefs.favorites.map(function (fav) {
    return {
      id: "fav:" + fav.id,
      label: fav.name,
      sub: "취향",
      family: fav.family || "취향",
      values: fav.values,
      filter: fav.filter || "",
      options: fav.options,
      favorite: true,
    };
  });
  state.candidates = [generated[0]].concat(favorites).concat(generated.slice(1));
  const source = thumbSource();
  candidatesEl.innerHTML = "";
  for (let i = 0; i < state.candidates.length; i += 1) {
    const cand = state.candidates[i];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cand" + (state.chip === cand.id ? " on" : "");
    button.dataset.id = cand.id;
    button.dataset.family = cand.family;
    const shot = document.createElement("canvas");
    paintThumb(source, cand, shot);
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = cand.label;
    const sub = document.createElement("span");
    sub.className = "sub";
    sub.textContent = cand.sub;
    button.appendChild(shot);
    button.appendChild(name);
    button.appendChild(sub);
    button.addEventListener("click", function () { selectCandidate(cand); });
    candidatesEl.appendChild(button);
  }
  if (options && options.animate) pulseRecommendations();
}

function pulseRecommendations() {
  const nodes = [diagnosisEl, candidatesEl];
  for (let i = 0; i < nodes.length; i += 1) {
    nodes[i].classList.remove("rec-swap");
    void nodes[i].offsetWidth;
    nodes[i].classList.add("rec-swap");
  }
}

function selectCandidate(cand) {
  state.lookTouched = true;
  const y = window.scrollY || document.documentElement.scrollTop || 0;
  state.overrides = {};
  state.base = Object.assign(blankValues(), cand.values);
  state.filter = cand.filter || "";
  state.options = cand.options || {};
  state.chip = cand.id;
  state.family = cand.family && cand.family !== "뉴트럴" && cand.family !== "취향" ? cand.family : "";
  state.applied = { values: Object.assign(blankValues(), state.base), filter: state.filter };
  state.strength = 100;
  strengthEl.value = "100";
  strengthOut.textContent = "100";
  if (state.family) bumpFamily(state.family);
  markChips();
  if (state.diag) renderCandidates();
  else markCandidate();
  scheduleRender();
  restoreScroll(y);
}

function markCandidate() {
  const nodes = candidatesEl.querySelectorAll(".cand");
  for (let i = 0; i < nodes.length; i += 1) nodes[i].classList.toggle("on", nodes[i].dataset.id === state.chip);
}

function clearCandidateMark() {
  const nodes = candidatesEl.querySelectorAll(".cand");
  for (let i = 0; i < nodes.length; i += 1) nodes[i].classList.remove("on");
}

let thumbEngine = null;
let thumbBound = 0;

function thumbSource() {
  const size = fitSize(state.preview.width, state.preview.height, 168);
  const canvas = scaleCanvas(state.preview, size.w, size.h);
  state.thumbStamp = (state.thumbStamp || 0) + 1;
  return canvas;
}

function paintThumb(source, cand, target) {
  if (!thumbEngine) thumbEngine = createStudioEngine(document.createElement("canvas"));
  if (thumbBound !== state.thumbStamp) {
    thumbEngine.setSource(source);
    thumbBound = state.thumbStamp;
  }
  thumbEngine.render(cand.values, { ...cand.options, mono: (cand.filter || "").indexOf("모노") >= 0 });
  thumbEngine.copyFrame(target);
}

function styleFamilyForLook(id) {
  if (id.indexOf("필름") >= 0) return "필름";
  if (id === "시네마틱") return "시네마틱";
  if (id === "청량" || id === "바다 청량" || id === "파랑 하늘 강조") return "청량";
  if (id === "노을 강조" || id === "골든아워" || id === "따뜻한 감성") return "노을";
  if (id === "야경 네온") return "야경";
  if (id === "인물 뽀사시") return "인물";
  if (id === "음식 맛있게") return "음식";
  return "";
}

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(TASTE_KEY) || "");
    if (!raw || typeof raw !== "object") return { counts: {}, favorites: [] };
    return {
      counts: raw.counts && typeof raw.counts === "object" ? raw.counts : {},
      favorites: Array.isArray(raw.favorites) ? raw.favorites : [],
    };
  } catch (e) {
    return { counts: {}, favorites: [] };
  }
}

function savePrefs(prefs) {
  localStorage.setItem(TASTE_KEY, JSON.stringify({ counts: prefs.counts || {}, favorites: prefs.favorites || [] }));
}

function bumpFamily(family) {
  if (!family || family === "뉴트럴" || family === "취향") return;
  const prefs = loadPrefs();
  prefs.counts[family] = (prefs.counts[family] || 0) + 1;
  savePrefs(prefs);
}

function nextFavoriteName() {
  const prefs = loadPrefs();
  return "내 보정 " + (prefs.favorites.length + 1);
}

function saveFavorite(rawName) {
  const name = (rawName || "").trim().slice(0, 16) || nextFavoriteName();
  const prefs = loadPrefs();
  prefs.favorites.unshift({
    id: String(Date.now()),
    name: name,
    family: state.family || "취향",
    values: effectiveValues(),
    filter: state.filter || "",
    options: state.options,
  });
  prefs.favorites = prefs.favorites.slice(0, 8);
  savePrefs(prefs);
  if (state.family) bumpFamily(state.family);
  renderCandidates();
  setMessage("「" + name + "」을 후보 앞에 넣었어요.");
}

function saveCardImage() {
  const rows = cardRows(effectiveValues(), state.filter);
  const lines = rows.length ? rows.map(function (row) { return row.key + "  " + row.value; }) : ["조정 없음"];
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 130 + lines.length * 48 + 80;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#161616";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#f6f5f2";
  ctx.font = "700 34px sans-serif";
  ctx.fillText("사진앱 입력용 값", 40, 64);
  ctx.font = "600 28px sans-serif";
  for (let i = 0; i < lines.length; i += 1) ctx.fillText(lines[i], 40, 124 + i * 48);
  ctx.fillStyle = "#bdbbb4";
  ctx.font = "400 22px sans-serif";
  ctx.fillText("사진앱 결과는 조금 다를 수 있어요.", 40, canvas.height - 36);
  canvas.toBlob(function (blob) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "photo-values.jpg";
    link.click();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    setMessage("값 카드를 이미지로 저장했어요.");
  }, "image/jpeg", 0.92);
}

function formatMB(bytes) {
  const mb = (Number(bytes) || 0) / (1024 * 1024);
  return (mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)) + "MB";
}

function showModelProgress(info) {
  if (!modelProgressEl) return;
  const phase = info.phase || "prepare";
  const determinate = info.percent != null && info.percent < 100 && phase !== "analyze";
  modelProgressEl.hidden = false;
  modelProgressEl.dataset.phase = phase;
  modelProgressEl.classList.toggle("is-busy", !determinate);
  const labels = { download: "모델 받는 중", prepare: "모델 준비 중", analyze: "사진 분석 중" };
  modelProgressLabel.textContent = labels[phase] || labels.prepare;
  if (phase === "download" && info.total >= 1048576 && info.percent != null) {
    modelProgressPct.textContent = info.percent + "% · " + formatMB(info.loaded) + "/" + formatMB(info.total);
  } else if (determinate) {
    modelProgressPct.textContent = info.percent + "%";
  } else if (phase === "download" && info.loaded >= 1048576) {
    modelProgressPct.textContent = formatMB(info.loaded);
  } else {
    modelProgressPct.textContent = "";
  }
  modelProgressBar.style.width = determinate ? info.percent + "%" : "";
  if (modelProgressNote) modelProgressNote.hidden = !(phase === "download" && info.firstDownload);
}

function hideModelProgress() {
  if (modelProgressEl) modelProgressEl.hidden = true;
}

if (upgradeEl) {
  upgradeEl.addEventListener("click", function () {
    if (!state.pendingUpgrade || !state.diag) return;
    const result = state.pendingUpgrade;
    state.pendingUpgrade = null;
    upgradeEl.hidden = true;
    applySceneUpgrade(state.diag, result, true);
  });
}

setSceneMonitor({
  progress: function (info) {
    if (state.analyzing || !sceneModelsReady()) showModelProgress(info);
  },
  ready: function (info) {
    try {
      document.documentElement.dataset.modelCache = info.cached ? "hit" : "miss";
      document.documentElement.dataset.modelBytes = String(info.bytes || 0);
    } catch (e) { /* ignore */ }
    if (!state.analyzing) hideModelProgress();
  },
  failed: function () {
    if (!state.analyzing) hideModelProgress();
  },
});

})();

