"use strict";

/*
  사진 진단 — 규칙만 사용한다. 입력은 긴 변 약 256px로 줄인 RGBA.
  채널은 0..1. 임계값은 아래 상수에 모아 두었다.

  밝기: 평균(mean)과 중앙값(median). 야간은 중앙값이 낮고 점광이 조금 있을 때.
  날아간 하이라이트: 휘도 > 0.96 인 픽셀 비율. 묻힌 그림자: 휘도 < 0.04.
  대비: 휘도 표준편차. 낮으면 평면적인 사진.
  채도: (max-min)/max 의 평균.
  색 캐스트: R-B 평균(양수면 따뜻함), G-(R+B)/2 평균(양수면 녹색, 음수면 마젠타).
  하늘: 위쪽 절반에서 파랑/청록 픽셀 비율. 노을은 위쪽에서 밝고 따뜻한 하늘.
  피부: YCbCr에서 Y>80, 77<Cb<127, 133<Cr<173 (0..255 기준).
  역광: 위 30% 평균이 아래 50%보다 0.22 이상 밝고, 위가 0.55보다 밝을 때.
  점광: 휘도 > 0.82. 야간은 중앙값 < 0.26, 평균 < 0.32, 점광 비율 0.3%~15%.
  256px로 줄일 때는 칸마다 가장 밝은 픽셀을 남긴다. 평균을 내면 작은 불빛이 사라진다.
  노을 하늘은 위쪽의 밝고 따뜻한 픽셀이고, 피부색(YCbCr)은 하늘로 세지 않는다.
*/

const DIAG_HI = 0.96;
const DIAG_SH = 0.04;
const DIAG_POINT = 0.82;
const CARD_ORDER = ["노출", "휘도", "하이라이트", "그림자", "대비", "밝기", "블랙포인트", "채도", "생동감", "따뜻함", "색조", "선명도", "명료도", "노이즈 감소", "비네트"];

const SCENE_STYLES = {"인물":[["인물","인물 피부"],["portraitSoft","부드러운 인물"],["portraitBright","화사한 인물"]],"풍경":[["청량","밝고 청량"],["landNatural","선명한 풍경"],["landSoft","감성 풍경"]],"바다":[["seaClear","청량한 바다"],["seaBlue","푸른 바다"],["seaSoft","부드러운 바다"]],"노을":[["노을","따뜻한 노을"],["sunSoft","은은한 노을"],["sunRich","깊은 노을"]],"야경":[["야경","야경"],["nightClear","선명한 야경"],["nightSoft","은은한 야경"]],"건축물":[["archClear","선명한 건축"],["archNeutral","깔끔한 건축"],["archMood","감성 건축"]],"동물":[["petClear","생생한 동물"],["petSoft","부드러운 동물"],["petWarm","따뜻한 동물"]],"식물":[["plantFresh","싱그러운 식물"],["plantClear","선명한 식물"],["plantSoft","은은한 식물"]],"실내":[["roomClear","깔끔한 실내"],["roomBright","밝은 실내"],["roomWarm","따뜻한 실내"]]};
const SCENE_ADJUST = {"portraitSoft":[-8,-4,5,4,-6,-6,5],"portraitBright":[-4,2,8,0,-3,-3,10],"landNatural":[12,4,15,0,14,12,0],"landSoft":[-8,-5,8,5,2,-3,4],"seaClear":[8,3,18,-12,10,8,5],"seaBlue":[12,6,20,-18,8,8,0],"seaSoft":[-6,-3,10,-7,2,-2,6],"sunSoft":[-8,2,10,12,0,-4,3],"sunRich":[10,6,20,22,5,6,-3],"nightClear":[12,0,8,0,10,8,0],"nightSoft":[-5,-4,5,3,0,-4,3],"archClear":[14,0,5,0,16,14,0],"archNeutral":[6,-3,4,0,10,6,4],"archMood":[12,-8,5,8,8,8,-3],"petClear":[8,3,12,0,14,10,3],"petSoft":[-6,-3,6,3,2,-4,5],"petWarm":[4,2,10,10,8,4,3],"plantFresh":[6,4,20,-3,8,6,4],"plantClear":[12,5,15,0,14,10,0],"plantSoft":[-6,-4,8,4,2,-3,5],"roomClear":[5,-3,5,0,8,5,5],"roomBright":[-4,0,8,0,4,0,12],"roomWarm":[-3,0,8,12,3,0,6]};
SCENE_STYLES["여행"]=[["travelMood","감성 여행"],["travelBright","밝은 여행"],["travelClear","선명한 여행"]];
SCENE_ADJUST.travelMood=[-5,0,10,5,4,0,6];
SCENE_ADJUST.travelBright=[-8,0,8,0,3,0,10];
SCENE_ADJUST.travelClear=[5,3,12,0,10,6,5];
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
  for (let y = 0; y < dh; y += 1) {
    const y0 = Math.floor(y * height / dh);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * height / dh));
    for (let x = 0; x < dw; x += 1) {
      const x0 = Math.floor(x * width / dw);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * width / dw));
      let best = -1;
      let br = 0;
      let bg = 0;
      let bb = 0;
      for (let yy = y0; yy < y1; yy += 1) {
        for (let xx = x0; xx < x1; xx += 1) {
          const i = (yy * width + xx) * 4;
          const lum = rgba[i] * 0.2126 + rgba[i + 1] * 0.7152 + rgba[i + 2] * 0.114;
          if (lum >= best) {
            best = lum;
            br = rgba[i];
            bg = rgba[i + 1];
            bb = rgba[i + 2];
          }
        }
      }
      const o = (y * dw + x) * 4;
      out[o] = br;
      out[o + 1] = bg;
      out[o + 2] = bb;
      out[o + 3] = 255;
    }
  }
  return diagnosePixels(dw, dh, out);
}

function diagnosePixels(width, height, rgba) {
  const count = width * height;
  const lums = new Float32Array(count);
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
      const idx = y * width + x;
      lums[idx] = yv;
      sum += yv;
      sum2 += yv * yv;
      if (yv > DIAG_HI) hi += 1;
      if (yv < DIAG_SH) sh += 1;
      if (yv > DIAG_POINT) points += 1;
      const maxc = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minc = r < g ? (r < b ? r : b) : (g < b ? g : b);
      satSum += maxc === 0 ? 0 : (maxc - minc) / maxc;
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
  const median = medianOf(lums);
  const std = Math.sqrt(Math.max(0, sum2 / count - mean * mean));
  const sat = satSum / count;
  const rbM = rb / count;
  const gmM = gm / count;
  const skinR = skin / count;
  const blueR = upper ? blueSky / upper : 0;
  const warmR = upper ? warmSky / upper : 0;
  const hiClip = hi / count;
  const shCrush = sh / count;
  const point = points / count;
  const topMean = topN ? topSum / topN : mean;
  const botMean = botN ? botSum / botN : mean;
  const night = median < 0.26 && mean < 0.32 && point > 0.003 && point < 0.15;
  const backlight = topMean > 0.55 && topMean - botMean > 0.22 && !night;
  const warm = rbM > 0.08;
  const cool = rbM < -0.08;
  const sunset = !night && (warmR > 0.1 || (warm && warmR > 0.05));
  const flat = std < 0.07;
  const diag = {
    mean: mean, median: median, hiClip: hiClip, shCrush: shCrush, std: std, sat: sat,
    rb: rbM, gm: gmM, blueSky: blueR, warmSky: warmR, skin: skinR, point: point,
    night: night, backlight: backlight, sunset: sunset, warm: warm, cool: cool, flat: flat,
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

function medianOf(values) {
  const copy = Array.prototype.slice.call(values);
  copy.sort(function (a, b) { return a - b; });
  const mid = copy.length >> 1;
  if (!copy.length) return 0;
  if (copy.length % 2) return copy[mid];
  return (copy[mid - 1] + copy[mid]) / 2;
}

function recommendCandidates(diag, counts) {
  const prefs = counts || {};
  const neutral = {
    id: "자연스럽게",
    label: "자연스럽게",
    sub: "뉴트럴",
    family: "뉴트럴",
    values: neutralValues(diag),
    filter: "",
    score: 1000,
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
    };
  });
  styles.sort(function (a, b) {
    const byPref = (prefs[b.family] || 0) - (prefs[a.family] || 0);
    if (diag.scene && a.score !== b.score) return b.score - a.score;
    if (byPref) return byPref;
    return b.score - a.score;
  });
  return [neutral].concat(styles);
}

function familyScores(d) {
  if(d.scenes?.includes("인물") && ["여행","풍경","바다","건축물"].includes(d.scene)) return [["travelMood",110],["portraitBright",100],["travelClear",90]];
  if(!d.scene) return [["safeBright",100],["safeClear",90],["safeWarm",80]];
  if (SCENE_STYLES[d.scene]) return SCENE_STYLES[d.scene].map((row,i)=>[row[0],110-i*10]);
  if (d.scene === "음식") return [["음식",110],["음식청량",100],["음식온기",90]];
  const scores = [];
  if (d.night) scores.push(["야경", 90]);
  if (d.scene === "노을") scores.push(["노을", 100]);
  if (d.scene === "인물") scores.push(["인물", 100]);
  if (["풍경","바다","식물"].includes(d.scene)) scores.push(["청량", 90]);
  if (d.scene === "음식") scores.push(["음식", 110]);
  if (d.backlight || d.std > 0.2) scores.push(["시네마틱", d.backlight ? 72 : 52]);
  scores.push(["필름", 42]);
  scores.sort(function (a, b) { return b[1] - a[1]; });
  const picked = [];
  for (let i = 0; i < scores.length && picked.length < 4; i += 1) {
    if (!picked.some(function (row) { return row[0] === scores[i][0]; })) picked.push(scores[i]);
  }
  if (picked.length < 2 && !picked.some(function (row) { return row[0] === "시네마틱"; })) picked.push(["시네마틱", 30]);
  if (picked.length < 2 && !picked.some(function (row) { return row[0] === "필름"; })) picked.push(["필름", 28]);
  return picked.slice(0, 4);
}

function neutralValues(d) {
  const v = emptyAdjust();
  if (!d.night && d.mean < 0.42) v["노출"] = clampNum((0.46 - d.mean) * 70, 0, 22);
  else if (d.mean > 0.64) v["노출"] = clampNum((0.64 - d.mean) * 55, -18, 0);
  else if (d.night && d.median < 0.1) v["노출"] = 4;
  if (d.hiClip > 0.02) v["하이라이트"] = clampNum(-Math.max(6, d.hiClip * 180), -40, -6);
  if (d.shCrush > 0.05) v["그림자"] = clampNum(Math.max(6, d.shCrush * 140), 6, 28);
  else if (!d.night && d.mean < 0.4) v["그림자"] = clampNum((0.4 - d.mean) * 36, 0, 16);
  if (d.std < 0.12) v["대비"] = clampNum((0.12 - d.std) * 90, 0, 12);
  if (d.rb > 0.04) v["따뜻함"] = clampNum(-d.rb * 70, -16, 0);
  else if (d.rb < -0.04) v["따뜻함"] = clampNum(-d.rb * 70, 0, 16);
  if (d.gm > 0.03) v["색조"] = clampNum(d.gm * 60, 0, 12);
  else if (d.gm < -0.03) v["색조"] = clampNum(d.gm * 60, -12, 0);
  if (d.sat < 0.25) v["생동감"] = clampNum((0.25 - d.sat) * 36, 0, 10);
  if (!d.night && d.mean < 0.45) v["휘도"] = clampNum((0.45 - d.mean) * 22, 0, 12);
  return roundAdjust(v);
}

// Distinct creative looks, applied on top of exposure and white-balance correction.
const LOOKS_V18={
"safeBright":[-10,-3,8,0,0,-4,12],"safeClear":[12,3,12,-4,12,10,3],"safeWarm":[-8,-6,6,15,2,-4,5],
"음식":[12,8,24,7,12,8,3],"음식청량":[5,-3,10,-10,10,5,10],"음식온기":[-8,2,14,20,4,-3,5],
"인물":[-8,-5,6,4,-4,-5,7],"portraitSoft":[-20,-10,3,9,-10,-12,5],"portraitBright":[-5,2,13,-3,0,-2,16],
"청량":[4,3,20,-16,8,5,12],"landNatural":[18,5,18,0,18,14,0],"landSoft":[-12,-8,8,13,2,-5,5],
"seaClear":[4,2,18,-10,8,5,12],"seaBlue":[16,7,24,-22,12,10,0],"seaSoft":[-14,-6,8,-3,0,-6,7],
"노을":[4,5,20,25,5,3,0],"sunSoft":[-14,-4,8,10,0,-6,5],"sunRich":[18,8,25,32,8,10,-4],
"야경":[10,0,12,0,8,5,0],"nightClear":[18,3,15,-8,14,10,0],"nightSoft":[-10,-6,6,8,0,-5,3],
"archClear":[18,0,6,-3,18,16,0],"archNeutral":[4,-5,5,0,8,4,9],"archMood":[-10,-10,5,15,5,-3,3],
"petClear":[12,3,14,0,16,10,3],"petSoft":[-14,-6,6,2,0,-8,9],"petWarm":[2,2,10,18,6,2,4],
"plantFresh":[6,4,22,-8,8,5,9],"plantClear":[18,5,16,0,16,12,0],"plantSoft":[-12,-6,8,12,0,-5,5],
"roomClear":[6,-5,6,-8,10,6,5],"roomBright":[-8,0,10,0,4,0,16],"roomWarm":[-12,-3,8,20,2,-4,5],
"travelMood":[-12,-7,10,14,2,-4,5],"travelBright":[-6,2,15,-7,4,0,16],"travelClear":[16,5,20,-2,15,12,2]
};
function familyValues(id,d){
 const v=neutralValues(d), look=LOOKS_V18[id]||LOOKS_V18.safeBright;
 const keys=["대비","채도","생동감","따뜻함","선명도","명료도","밝기"];
 keys.forEach((k,i)=>v[k]+=look[i]);
 const person=d.scene==="인물"||d.scenes?.includes("인물");
 const night=d.night||d.scene==="야경";
 if(d.sat>.5){v["채도"]=Math.min(v["채도"],4);v["생동감"]=Math.min(v["생동감"],14);}
 if(d.hiClip>.04||d.backlight){v["하이라이트"]=Math.min(v["하이라이트"],-22);v["밝기"]=Math.min(v["밝기"],12);}
 if(d.backlight){v["그림자"]=Math.max(v["그림자"],person?32:24);v["대비"]=Math.min(v["대비"],8);}
 if(person){v["선명도"]=Math.min(v["선명도"],8);v["명료도"]=Math.min(v["명료도"],5);v["채도"]=Math.min(v["채도"],5);}
 if(night){v["노이즈 감소"]=id==="nightSoft"?28:18;v["하이라이트"]=Math.min(v["하이라이트"],-35);v["밝기"]=Math.min(v["밝기"],5);}
 return roundAdjust(v);
}

function softExposure(d, cap) {
  if (d.night) return 0;
  if (d.mean < 0.4) return clampNum((0.45 - d.mean) * 40, 0, cap);
  if (d.mean > 0.7) return clampNum((0.66 - d.mean) * 30, -cap, 0);
  return 0;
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

let scenePipeline;
async function recognizeLocalScene(canvas) {
  if (!scenePipeline) scenePipeline = import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2").then(async m => {
    m.env.allowLocalModels = false;
    m.env.useBrowserCache = true;
    return m.pipeline("zero-shot-image-classification","Xenova/clip-vit-base-patch32",{device:"wasm",dtype:"q8"});
  }).catch(e=>{scenePipeline=null;throw e;});
  const classify=await scenePipeline;
  const labels={"a photograph of food or a meal on a dining table":"음식","a portrait photograph of a person or group of people":"인물","an outdoor landscape with mountains or countryside":"풍경","an ocean beach or seascape":"바다","a sunset sky over a landscape":"노을","a city or outdoor scene at night":"야경","a building or architecture":"건축물","a pet or animal":"동물","flowers or plants":"식물","an indoor room or interior":"실내","a tourist travel photograph at a landmark monument or theme park":"여행","an unrelated object or other scene":"기타"};
  const input=canvas.toDataURL("image/jpeg",0.85);
  const rows=await classify(input,Object.keys(labels));
  const best=rows[0];
  if(!best) return {scene:null,scenes:[]};
  const scenes=[...new Set(rows.filter(r=>r.score>=0.12 && r.score>=best.score*0.45 && labels[r.label]!=="기타").map(r=>labels[r.label]))].slice(0,3);
  let scene=best.score>=0.23 && labels[best.label]!=="기타"?labels[best.label]:null;
  // Independent presence check: a small person need not win the scene classification.
  if(!scenes.includes("인물")) {
    try {const positive="a photograph containing at least one visible human person, even small in the background"; const negative="a photograph with no visible human person"; const p=await classify(input,[positive,negative]); if(p.find(r=>r.label===positive)?.score>=0.82) scenes.push("인물");} catch(e){console.warn("Local presence check failed",e);}
  }
  if(!scene && scenes.includes("인물")) scene="인물";
  if(scenes.includes("여행") && scenes.includes("인물")) scene="여행";
  return {scene,scenes:scene?[scene,...scenes.filter(x=>x!==scene)].slice(0,3):[]};
}
