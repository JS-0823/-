"use strict";

// Global measurements track tone and color. A separate maximum counts tiny lamps.
const DIAG_HI = 0.96;
const DIAG_SH = 0.04;
const DIAG_POINT = 0.82;
const CARD_ORDER = ["노출", "휘도", "하이라이트", "그림자", "대비", "밝기", "블랙포인트", "채도", "생동감", "따뜻함", "색조", "선명도", "명료도", "노이즈 감소", "비네트"];

const SCENE_STYLES = {"인물":[["인물","인물 피부"],["portraitSoft","부드러운 인물"],["portraitBright","화사한 인물"]],"풍경":[["청량","밝고 청량"],["landNatural","선명한 풍경"],["landSoft","감성 풍경"]],"바다":[["seaClear","청량한 바다"],["seaBlue","푸른 바다"],["seaSoft","부드러운 바다"]],"노을":[["노을","따뜻한 노을"],["sunSoft","은은한 노을"],["sunRich","깊은 노을"]],"야경":[["야경","야경"],["nightClear","선명한 야경"],["nightSoft","은은한 야경"]],"건축물":[["archClear","선명한 건축"],["archNeutral","깔끔한 건축"],["archMood","감성 건축"]],"동물":[["petClear","생생한 동물"],["petSoft","부드러운 동물"],["petWarm","따뜻한 동물"]],"식물":[["plantFresh","싱그러운 식물"],["plantClear","선명한 식물"],["plantSoft","은은한 식물"]],"실내":[["roomClear","깔끔한 실내"],["roomBright","밝은 실내"],["roomWarm","따뜻한 실내"]]};
SCENE_STYLES["여행"] = [["travelMood", "감성 여행"], ["travelBright", "밝은 여행"], ["travelClear", "선명한 여행"]];
SCENE_STYLES["음식"] = [["음식", "음식 생동"], ["음식청량", "깔끔한 음식"], ["음식온기", "따뜻한 음식"]];
const FAMILY_LABEL = {
travelMood:"감성 여행",travelBright:"밝은 여행",travelClear:"선명한 여행",safeBright:"밝고 부드럽게",safeClear:"깔끔하고 선명하게",safeWarm:"은은하고 따뜻하게",
"portraitSoft":"부드러운 인물",
"portraitBright":"화사한 인물",
"landNatural":"선명한 풍경",
"landSoft":"감성 풍경",
"seaClear":"청량한 바다",
"seaBlue":"푸른 바다",
"seaSoft":"부드러운 바다",
"sunSoft":"은은한 노을",
"sunRich":"깊은 노을",
"nightClear":"선명한 야경",
"nightSoft":"은은한 야경",
"archClear":"선명한 건축",
"archNeutral":"깔끔한 건축",
"archMood":"감성 건축",
"petClear":"생생한 동물",
"petSoft":"부드러운 동물",
"petWarm":"따뜻한 동물",
"plantFresh":"싱그러운 식물",
"plantClear":"선명한 식물",
"plantSoft":"은은한 식물",
"roomClear":"깔끔한 실내",
"roomBright":"밝은 실내",
"roomWarm":"따뜻한 실내",
  "음식청량": "깔끔한 음식",
  "음식온기": "따뜻한 음식",
  "필름": "필름",
  "시네마틱": "시네마틱",
  "청량": "밝고 청량",
  "노을": "따뜻한 노을",
  "야경": "야경",
  "인물": "인물 피부",
  "음식": "음식 생동",
};

function diagnoseCanvas(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return diagnoseDownscale(canvas.width, canvas.height, image.data);
}

function diagnoseDownscale(width, height, rgba) {
  const long = Math.max(width, height);
  if (long <= 256) return diagnosePixels(width, height, rgba);
  const scale = 256 / long;
  const dw = Math.max(1, Math.round(width * scale));
  const dh = Math.max(1, Math.round(height * scale));
  const out = new Uint8ClampedArray(dw * dh * 4);
  let bright = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const lum = (rgba[i] * 0.2126 + rgba[i + 1] * 0.7152 + rgba[i + 2] * 0.0722) / 255;
      if (lum > DIAG_POINT) bright++;
    }
  }
  // Sample the center of each cell for tone. The separate full-resolution pass
  // avoids both losing tiny lamps and inflating their share via max pooling.
  for (let y = 0; y < dh; y += 1) {
    const row = Math.floor((y + 0.5) * height / dh) * width;
    for (let x = 0; x < dw; x += 1) {
      const i = (row + Math.floor((x + 0.5) * width / dw)) * 4;
      out.set(rgba.subarray(i, i + 4), (y * dw + x) * 4);
    }
  }
  return diagnosePixels(dw, dh, out, bright / (width * height));
}

function diagnosePixels(width, height, rgba, pointFraction) {
  const count = width * height;
  const hist = new Uint32Array(256);
  let neutralCount = 0;
  let neutralRB = 0;
  let neutralGM = 0;
  let shadowTexture = 0;
  let shadowSamples = 0;
  let sum = 0;
  let sum2 = 0;
  let hi = 0;
  let sh = 0;
  let points = 0;
  let satSum = 0;
  let rb = 0;
  let gm = 0;
  let skin = 0;
  let upper = 0;
  let blueSky = 0;
  let warmSky = 0;
  let topSum = 0;
  let topN = 0;
  let botSum = 0;
  let botN = 0;
  const topCut = height * 0.3;
  const botCut = height * 0.5;
  const skyCut = height * 0.5;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const r = rgba[i] / 255;
      const g = rgba[i + 1] / 255;
      const b = rgba[i + 2] / 255;
      const yv = r * 0.2126 + g * 0.7152 + b * 0.0722;
      hist[Math.round(yv * 255)]++;
      if (x > 0 && y > 0 && yv > 0.04 && yv < 0.35) {
        const left = i - 4;
        const up = i - width * 4;
        const diff = (Math.abs(rgba[left] - rgba[i]) + Math.abs(rgba[up] - rgba[i]) +
          Math.abs(rgba[left + 1] - rgba[i + 1]) + Math.abs(rgba[up + 1] - rgba[i + 1])) / 1020;
        if (diff < 0.08) {
          shadowTexture += diff;
          shadowSamples++;
        }
      }
      sum += yv;
      sum2 += yv * yv;
      if (yv > DIAG_HI) hi += 1;
      if (yv < DIAG_SH) sh += 1;
      if (yv > DIAG_POINT) points += 1;
      const maxc = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minc = r < g ? (r < b ? r : b) : (g < b ? g : b);
      satSum += maxc === 0 ? 0 : (maxc - minc) / maxc;
      if (yv > 0.32 && yv < 0.92 && maxc - minc < 0.16) {
        neutralRB += r - b;
        neutralGM += g - (r + b) / 2;
        neutralCount++;
      }
      rb += r - b;
      gm += g - (r + b) / 2;
      if (isSkin(r, g, b)) skin += 1;
      if (y < skyCut) {
        upper += 1;
        if (isBlueSky(r, g, b, yv, maxc, minc)) blueSky += 1;
        if (isWarmSky(r, g, b, yv)) warmSky += 1;
      }
      if (y < topCut) { topSum += yv; topN += 1; }
      if (y >= botCut) { botSum += yv; botN += 1; }
    }
  }

  const mean = sum / count;
  const median = tonePercentile(hist, count, 0.5);
  const std = Math.sqrt(Math.max(0, sum2 / count - mean * mean));
  const sat = satSum / count;
  const rbM = rb / count;
  const gmM = gm / count;
  const skinR = skin / count;
  const blueR = upper ? blueSky / upper : 0;
  const warmR = upper ? warmSky / upper : 0;
  const hiClip = hi / count;
  const shCrush = sh / count;
  const point = pointFraction ?? points / count;
  const topMean = topN ? topSum / topN : mean;
  const botMean = botN ? botSum / botN : mean;
  const night = median < 0.26 && mean < 0.32 && point > 0.003 && point < 0.15;
  const p10 = tonePercentile(hist, count, 0.1);
  const p90 = tonePercentile(hist, count, 0.9);
  const backlight = (topMean > 0.55 && topMean - botMean > 0.22 ||
    p90 > 0.79 && p10 < 0.20 && hiClip > 0.025) && !night;
  const warm = rbM > 0.08;
  const cool = rbM < -0.08;
  const sunset = !night && (warmR > 0.1 || (warm && warmR > 0.05));
  const flat = std < 0.07;
  const diag = {
    mean: mean, median: median, hiClip: hiClip, shCrush: shCrush, std: std, sat: sat,
    rb: rbM, gm: gmM, blueSky: blueR, warmSky: warmR, skin: skinR, point: point,
    night, backlight, sunset, warm, cool, flat, p10, p90,
    neutralShare: neutralCount / count,
    neutralRB: neutralCount ? neutralRB / neutralCount : 0,
    neutralGM: neutralCount ? neutralGM / neutralCount : 0,
    shadowTexture: shadowSamples > count * 0.03 ? shadowTexture / shadowSamples : 0,

  };
  diag.labels = diagnosisLabels(diag);
  return diag;
}

function diagnosisLabels(d) {
  const labels = [];
  if(d.scene) labels.push(d.scene==="노을"?"노을 하늘":d.scene);
  if(d.scenes) for(const scene of d.scenes) if(scene!==d.scene && labels.length<3 && !labels.includes(scene)) labels.push(scene);
  function add(flag, text) { if (flag && labels.length < 5 && !labels.includes(text)) labels.push(text); }
  add(d.night, "야간");
  add(d.backlight, "역광");
  add(d.scene === "노을", "노을 하늘");
  add(d.scene === "풍경" && d.blueSky > 0.12, "푸른 하늘");
  add(d.hiClip > 0.08, "하이라이트 날아감");
  add(d.shCrush > 0.12, "그림자 묻힘");
  add(d.scene === "인물", "인물");
  add(d.mean < 0.32 && !d.night, "노출 부족");
  add(d.mean > 0.72 && !d.backlight, "노출 과다");
  add(d.flat, "대비 낮음");
  add(d.std > 0.28, "대비 높음");
  add(d.warm && !d.sunset, "색이 따뜻함");
  add(d.cool, "색이 차가움");
  add(d.sat < 0.12, "색이 옅음");
  if (!labels.length) labels.push("평범한 장면");
  return labels;
}

function isBlueSky(r, g, b, yv, maxc, minc) {
  return b > r + 0.06 && b > 0.45 && g > r * 0.75 && yv > 0.4 && (maxc - minc) > 0.12;
}

function isWarmSky(r, g, b, yv) {
  if (isSkin(r, g, b)) return false;
  return yv > 0.45 && r > 0.55 && r > b + 0.18 && g > b && g < r;
}

function isSkin(r, g, b) {
  const R = r * 255;
  const G = g * 255;
  const B = b * 255;
  const y = 0.299 * R + 0.587 * G + 0.114 * B;
  const cb = 128 - 0.168736 * R - 0.331264 * G + 0.5 * B;
  const cr = 128 + 0.5 * R - 0.418688 * G - 0.081312 * B;
  return y > 80 && y < 240 && cb > 77 && cb < 127 && cr > 133 && cr < 173;
}

function tonePercentile(hist, count, fraction) {
  let total = 0;
  for (let i = 0; i < hist.length; i++) {
    total += hist[i];
    if (total >= count * fraction) return i / 255;
  }
  return 1;
}

function recommendCandidates(diag, counts) {
  const prefs = counts || {};
  const preference = family => Math.min(6, 2.5 * Math.log1p(Math.max(0, Number(prefs[family]) || 0)));
  const options = { adaptive: true, protectSkin: hasPerson(diag) };
  const neutral = {
    id: "자연스럽게",
    label: "자연스럽게",
    sub: "뉴트럴",
    family: "뉴트럴",
    values: neutralValues(diag),
    filter: "",
    score: 1000,
    options,
  };
  const styles = familyScores(diag).map(function (row) {
    return {
      id: row[0],
      label: FAMILY_LABEL[row[0]],
      sub: "추천",
      family: row[0],
      values: familyValues(row[0], diag),
      filter: "",
      score: row[1],
      options,
    };
  });
  styles.sort(function (a, b) {
    const byPref = (prefs[b.family] || 0) - (prefs[a.family] || 0);
    if (!diag.scene && !diag.night && byPref) return byPref;
    return (b.score + preference(b.family)) - (a.score + preference(a.family));
  });
  return [neutral].concat(styles);
}

function hasPerson(d) {
  return d.scene === "인물" || Boolean(d.scenes?.includes("인물") && (d.personArea ?? 1) >= 0.018);
}

function familyScores(d) {
  const scene = d.scene;
  const person = hasPerson(d);
  const ids = SCENE_STYLES[scene]?.map(row => row[0]) || ["safeBright", "safeClear", "safeWarm"];
  if (!scene && d.night) ids.splice(0, 3, "야경", "nightSoft", "nightClear");
  if (person && ["여행", "풍경", "바다", "건축물"].includes(scene)) {
    ids.splice(1, 1, d.backlight || d.median < 0.45 ? "portraitBright" : "인물");
  }
  if (person && ["음식", "실내", "노을", "야경"].includes(scene)) {
    ids[2] = d.backlight ? "portraitBright" : "portraitSoft";
  }
  if (scene === "야경" && d.scenes?.includes("건축물")) ids[1] = "archClear";
  const scores = ids.map((id, index) => {
    let score = 100 - index * 6;
    if (["nightSoft", "portraitSoft", "sunSoft", "seaSoft", "safeBright"].includes(id)) {
      if (d.hiClip > 0.035 || d.sat > 0.52 || d.shadowTexture > 0.025) score += 10;
    }
    if (["portraitBright", "roomBright", "음식청량", "travelBright"].includes(id) &&
        (d.backlight || d.median < 0.38)) score += 14;
    return [id, score];
  });
  return scores;
}

function neutralValues(d) {
  const v = emptyAdjust();
  const night = d.night || d.scene === "야경";
  const sunset = d.scene === "노을";
  const person = hasPerson(d);
  const median = d.median ?? d.mean;
  const p90 = d.p90 ?? d.mean;
  if (night) {
    v["노출"] = median < 0.13 ? 3 : 0;
    v["그림자"] = median < 0.24 ? 8 : 3;
    v["하이라이트"] = p90 > 0.70 || d.point > 0.012 ? -24 : -8;
    v["노이즈 감소"] = clampNum(11 + (d.shadowTexture || 0) * 360, 11, 26);
  } else {
    const target = person ? 0.43 : 0.38;
    const headroom = clampNum((0.99 - p90) / 0.28, 0.10, 1);
    if (median < target && !sunset) {
      v["노출"] = clampNum((target - median) * 70 * headroom, 0, 19);
      v["휘도"] = clampNum((target - median) * (d.backlight ? 55 : 32), 0, 16);
    }
    if (median > 0.67 && p90 > 0.9) v["노출"] = clampNum((0.67 - median) * 50, -12, 0);
    v["그림자"] = clampNum(Math.max(0, 0.17 - (d.p10 ?? 0.17)) * 85, 0, sunset ? 6 : 15);
    if (d.backlight && !sunset) v["그림자"] = Math.max(v["그림자"], person ? 30 : 18);
  }
  if (p90 > 0.82 || d.hiClip > 0.02) {
    v["하이라이트"] = Math.min(v["하이라이트"], -clampNum((p90 - 0.80) * 85 + d.hiClip * 85, 4, 34));
  }
  if (d.std < 0.12 && !night) v["대비"] = clampNum((0.12 - d.std) * 70, 0, 8);
  if (d.neutralShare > 0.16 && !sunset && !night) {
    v["따뜻함"] = clampNum(-(d.neutralRB || 0) * 125, -12, 12);
    v["색조"] = clampNum((d.neutralGM || 0) * 135, -10, 10);
  }
  if (d.sat < 0.23) v["생동감"] = clampNum((0.23 - d.sat) * 30, 0, 6);
  return roundAdjust(v);
}

// Distinct creative looks, applied on top of exposure and white-balance correction.
const SCENE_LOOKS={
"safeBright":[-10,-3,8,0,0,-4,12],"safeClear":[12,3,12,-4,12,10,3],"safeWarm":[-8,-6,6,15,2,-4,5],
"음식":[10,6,17,6,10,6,3],"음식청량":[5,-3,10,-10,10,5,10],"음식온기":[-8,2,10,17,4,-3,5],
"인물":[-8,-5,6,4,-4,-5,7],"portraitSoft":[-20,-10,3,9,-10,-12,5],"portraitBright":[-5,2,13,-3,0,-2,16],
"청량":[4,3,20,-16,8,5,12],"landNatural":[18,5,18,0,18,14,0],"landSoft":[-12,-8,8,13,2,-5,5],
"seaClear":[4,2,18,-10,8,5,12],"seaBlue":[13,5,20,-17,10,8,0],"seaSoft":[-14,-6,8,-3,0,-6,7],
"노을":[4,3,13,12,4,3,0],"sunSoft":[-14,-4,8,10,0,-6,5],"sunRich":[10,5,16,18,5,6,-4],
"야경":[10,0,12,0,8,5,0],"nightClear":[18,3,15,-8,14,10,0],"nightSoft":[-10,-6,6,8,0,-5,3],
"archClear":[18,0,6,-3,18,16,0],"archNeutral":[4,-5,5,0,8,4,9],"archMood":[-10,-10,5,15,5,-3,3],
"petClear":[12,3,14,0,16,10,3],"petSoft":[-14,-6,6,2,0,-8,9],"petWarm":[2,2,10,18,6,2,4],
"plantFresh":[6,4,22,-8,8,5,9],"plantClear":[18,5,16,0,16,12,0],"plantSoft":[-12,-6,8,12,0,-5,5],
"roomClear":[6,-5,6,-8,10,6,5],"roomBright":[-8,0,10,0,4,0,16],"roomWarm":[-12,-3,8,20,2,-4,5],
"travelMood":[-12,-7,10,14,2,-4,5],"travelBright":[-6,2,15,-7,4,0,16],"travelClear":[16,5,20,-2,15,12,2]
};
function familyValues(id, d) {
  const values = neutralValues(d);
  const look = SCENE_LOOKS[id];
  const keys = ["대비", "채도", "생동감", "따뜻함", "선명도", "명료도", "밝기"];
  keys.forEach((key, i) => { values[key] += look[i]; });

  const person = hasPerson(d);
  const night = d.night || d.scene === "야경";
  const colorHeadroom = clampNum((0.70 - d.sat) / 0.34, 0.28, 1);
  values["채도"] *= values["채도"] > 0 ? colorHeadroom : 1;
  values["생동감"] *= colorHeadroom;
  if (d.p90 > 0.85 || d.hiClip > 0.025) {
    values["밝기"] = Math.min(values["밝기"], 7);
    values["하이라이트"] = Math.min(values["하이라이트"], -12);
  }
  if (d.backlight) {
    values["대비"] = Math.min(values["대비"], 6);
    if (person) values["그림자"] = Math.max(values["그림자"], 30);
  }
  if (id === "portraitBright" && !night) {
    values["휘도"] += 7;
    values["그림자"] += 4;
  }
  if (person) {
    values["선명도"] = Math.min(values["선명도"], 6);
    values["명료도"] = Math.min(values["명료도"], 4);
    values["채도"] = Math.min(values["채도"], 4);
  }
  if (night) {
    values["노이즈 감소"] += id === "nightSoft" ? 20 : 7;
    values["밝기"] = Math.min(values["밝기"], 4);
    values["대비"] = Math.min(values["대비"], d.median < 0.12 ? 4 : 12);
    values["선명도"] = Math.min(values["선명도"], 8);
    values["명료도"] = Math.min(values["명료도"], 7);
    if (id === "archClear") {
      values["따뜻함"] -= 13;
      values["색조"] -= 7;
      values["하이라이트"] -= 8;
      values["휘도"] += 9;
      values["그림자"] += 8;
      values["밝기"] = 2;
    }
    if (id === "nightSoft") {
      values["그림자"] += 7;
      if (d.median < 0.12) {
        values["대비"] = Math.max(values["대비"], -4);
        values["밝기"] = 0;
      }
    }
  }
  return roundAdjust(values);
}

function emptyAdjust() {
  return {
    "노출": 0, "휘도": 0, "하이라이트": 0, "그림자": 0, "대비": 0, "밝기": 0, "블랙포인트": 0,
    "채도": 0, "생동감": 0, "따뜻함": 0, "색조": 0, "선명도": 0, "명료도": 0, "노이즈 감소": 0, "비네트": 0,
  };
}

function roundAdjust(values) {
  const out = emptyAdjust();
  const keys = Object.keys(values);
  for (let i = 0; i < keys.length; i += 1) out[keys[i]] = clampNum(Math.round(values[keys[i]] || 0), -100, 100);
  return out;
}

function clampNum(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

// The worker receives a small in-memory RGBA frame. Only runtime/model downloads use the network.
let sceneWorker;
let currentSceneRequest;
let sceneRequestId = 0;
let sceneWarmupStarted = false;
let sceneModelsAreReady = false;
let sceneReadyInfo = null;
let lastSceneProgress = null;
let sceneMonitor = null;
const SCENE_WAIT_MS = 120_000;

function deferSceneWarmup(connection) {
  if (!connection) return false;
  if (connection.saveData) return true;
  const effective = String(connection.effectiveType || "");
  if (effective === "slow-2g" || effective === "2g" || effective === "3g") return true;
  if (connection.type === "cellular") return true;
  return false;
}

function setSceneMonitor(monitor) {
  sceneMonitor = monitor;
  if (lastSceneProgress && sceneMonitor) sceneMonitor.progress(lastSceneProgress);
  if (sceneReadyInfo && sceneMonitor) sceneMonitor.ready(sceneReadyInfo);
}

function sceneModelsReady() {
  return sceneModelsAreReady;
}

function requestPersistentStorage() {
  const storage = typeof navigator === "undefined" ? null : navigator.storage;
  if (!storage || typeof storage.persist !== "function") return Promise.resolve(false);
  return storage.persist().then(granted => {
    try { document.documentElement.dataset.storagePersist = granted ? "granted" : "denied"; } catch (e) { /* ignore */ }
    return granted;
  }).catch(() => false);
}

function deliverSceneMessage(data) {
  if (!data || data.type === "progress") {
    if (data) {
      lastSceneProgress = data;
      if (sceneMonitor) sceneMonitor.progress(data);
    }
    return;
  }
  if (data.type === "ready") {
    sceneModelsAreReady = true;
    sceneReadyInfo = data;
    if (sceneMonitor) sceneMonitor.ready(data);
    return;
  }
  if (data.type === "warmup-error") {
    console.warn("Scene model warmup failed", data.error);
    sceneWarmupStarted = false;
    // Offline or a blocked CDN: drop the stale "모델 받는 중" bar.
    lastSceneProgress = null;
    if (sceneMonitor && typeof sceneMonitor.failed === "function") sceneMonitor.failed(data.error);
    return;
  }
  if (data.id !== currentSceneRequest?.id) return;
  const request = finishSceneRequest();
  if (data.error) request.reject(new Error(data.error));
  else request.resolve(data.result);
}

function ensureSceneWorker() {
  if (sceneWorker) return sceneWorker;
  sceneWorker = new Worker("./studio/scene-worker.mjs", { type: "module" });
  sceneWorker.onmessage = ({ data }) => deliverSceneMessage(data);
  sceneWorker.onerror = (event) => resetSceneWorker(new Error(event.message || "Local analysis worker failed"));
  return sceneWorker;
}

function scheduleSceneWarmup() {
  if (typeof window === "undefined" || typeof Worker === "undefined") return;
  const kick = () => {
    requestPersistentStorage();
    if (deferSceneWarmup(navigator.connection)) return;
    if (sceneWarmupStarted) return;
    const start = () => {
      if (sceneWarmupStarted || deferSceneWarmup(navigator.connection)) return;
      sceneWarmupStarted = true;
      ensureSceneWorker().postMessage({ type: "warmup" });
    };
    const ready = navigator.serviceWorker?.ready;
    if (ready && typeof ready.then === "function") {
      Promise.race([
        ready,
        new Promise(resolve => { window.setTimeout(resolve, 4000); }),
      ]).then(start, start);
    } else start();
  };
  const idle = () => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => kick(), { timeout: 2000 });
    else window.setTimeout(kick, 700);
  };
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
  const connection = navigator.connection;
  if (connection && typeof connection.addEventListener === "function") {
    connection.addEventListener("change", () => { if (!deferSceneWarmup(connection)) idle(); });
  }
}

function finishSceneRequest() {
  const request = currentSceneRequest;
  currentSceneRequest = null;
  if (request) clearTimeout(request.timeout);
  return request;
}

function resetSceneWorker(error) {
  sceneWorker?.terminate();
  sceneWorker = null;
  sceneWarmupStarted = false;
  sceneModelsAreReady = false;
  sceneReadyInfo = null;
  finishSceneRequest()?.reject(error);
}

function recognizeLocalScene(canvas) {
  ensureSceneWorker();
  requestPersistentStorage();
  finishSceneRequest()?.resolve(null);
  const scale = Math.min(1, 640 / Math.max(canvas.width, canvas.height));
  const frame = document.createElement("canvas");
  frame.width = Math.max(1, Math.round(canvas.width * scale));
  frame.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = frame.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, frame.width, frame.height);
  const { data, width, height } = ctx.getImageData(0, 0, frame.width, frame.height);
  return new Promise((resolve, reject) => {
    const id = ++sceneRequestId;
    const timeout = setTimeout(() => resetSceneWorker(new Error("Local analysis timed out")), SCENE_WAIT_MS);
    currentSceneRequest = { id, resolve, reject, timeout };
    try {
      sceneWorker.postMessage({ id, data, width, height }, [data.buffer]);
    } catch (error) {
      resetSceneWorker(error);
    }
  });
}

if (typeof window !== "undefined" && typeof document !== "undefined") scheduleSceneWarmup();
