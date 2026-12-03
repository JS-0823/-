"use strict";

const SLIDER_ORDER = ["노출","휘도","하이라이트","그림자","대비","밝기","블랙포인트","채도","생동감","따뜻함","색조","선명도","명료도","노이즈 감소","비네트"];
const MOODS = ["역광","야경","애니 느낌","따뜻한 연말","겨울 인물","여름 청량","별 사진"];
const STORAGE_KEY = "iphone-photo-looks-v1";

const RECIPES = [
  { id: "역광", title: "역광 살리기 (PHOTO TIP 55)", credit: "더찌", values: { 휘도: 100, 그림자: 85, 대비: -56, 밝기: 100, 블랙포인트: 30, 생동감: 20, 따뜻함: -21 } },
  { id: "야경", title: "밤 야경 밝히기 (도쿄의 밤)", credit: "더찌", values: { 휘도: 18, 하이라이트: -100, 그림자: 47, 밝기: 60, 따뜻함: 100 }, filter: "선명하게" },
  { id: "애니 느낌", title: "일본 애니 느낌 초여름 (가마쿠라)", credit: "더찌", values: { 하이라이트: -56, 대비: -21, 밝기: 21, 따뜻함: -17, 색조: -35 }, filter: "선명하게" },
  { id: "따뜻한 연말", title: "연말 따뜻한 톤", credit: "더찌", values: { 노출: -25, 휘도: 50, 하이라이트: 20, 그림자: 75, 대비: -25, 밝기: -34, 채도: 16, 생동감: 50, 따뜻함: 81, 색조: 56 }, filter: "선명하게(따뜻한) 15" },
  { id: "겨울 인물", title: "겨울왕국 인물편", credit: "더찌", values: { 노출: -12, 휘도: 42, 하이라이트: 26, 그림자: 59, 대비: -33, 밝기: 19, 블랙포인트: 9, 채도: -20, 생동감: 34, 따뜻함: -37 }, filter: "선명하게(차가운) 100" },
  { id: "여름 청량", title: "여름 청량 청춘영화", credit: "더찌", values: { 하이라이트: -16, 그림자: 63, 대비: -27, 밝기: 68, 블랙포인트: -9, 생동감: 15, 따뜻함: -46, 색조: -88 } },
  { id: "별 사진", title: "별 사진 (ProRAW 야간)", credit: "제가 만든 값 (더찌 레시피 아님)", values: { 그림자: 10, 대비: 15, 블랙포인트: 10, "노이즈 감소": 10 } },
];

const OUR_CHIPS = ["필름","시네마틱","몽환적","청량","따뜻한 감성","흑백","레트로","무디한","파스텔","노을 강조"];
const MORE_CHIPS = ["필름 쿨톤","필름 웜톤","코닥 느낌","일본 감성","뉴욕 도시","아날로그 흑백","하이키","로우키","파랑 하늘 강조","블루아워","골든아워","야경 네온","음식 맛있게","드론 항공 선명하게","바다 청량","인물 뽀사시"];

const OUR_PRESETS = [
  { id: "필름", title: "필름", credit: "추천 보정값", kind: "preset", values: { 휘도: 10, 하이라이트: -20, 그림자: 25, 대비: -25, 밝기: 5, 블랙포인트: 15, 채도: -15, 생동감: 10, 따뜻함: 12, 색조: 8 } },
  { id: "시네마틱", title: "시네마틱", credit: "추천 보정값", kind: "preset", values: { 노출: -10, 하이라이트: -30, 그림자: 15, 대비: 18, 밝기: -8, 블랙포인트: -8, 채도: -8, 생동감: 15, 따뜻함: 15, 색조: 18, 명료도: 8, 비네트: 20 } },
  { id: "몽환적", title: "몽환적", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -15, 그림자: 40, 대비: -40, 밝기: 15, 블랙포인트: 25, 채도: -10, 생동감: 20, 따뜻함: -8, 색조: -15, 선명도: -15, 명료도: -15 } },
  { id: "청량", title: "청량", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -15, 그림자: 40, 대비: -15, 밝기: 25, 블랙포인트: -5, 생동감: 20, 따뜻함: -40, 색조: -60 } },
  { id: "따뜻한 감성", title: "따뜻한 감성", credit: "추천 보정값", kind: "preset", values: { 휘도: 15, 하이라이트: 5, 그림자: 30, 대비: -15, 밝기: -5, 채도: 10, 생동감: 30, 따뜻함: 45, 색조: 25 } },
  { id: "흑백", title: "흑백", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -10, 그림자: 15, 대비: 15, 밝기: 5, 채도: -100, 생동감: -20, 명료도: 10 }, filter: "모노" },
  { id: "레트로", title: "레트로", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -10, 그림자: 20, 대비: -30, 블랙포인트: 20, 채도: -20, 생동감: 15, 따뜻함: 35, 색조: 20, 비네트: 15 } },
  { id: "무디한", title: "무디한", credit: "추천 보정값", kind: "preset", values: { 노출: -20, 하이라이트: -25, 그림자: -8, 대비: 12, 밝기: -15, 블랙포인트: -10, 채도: -20, 생동감: -8, 따뜻함: -10, 비네트: 25 } },
  { id: "파스텔", title: "파스텔", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -25, 그림자: 35, 대비: -35, 밝기: 20, 블랙포인트: 20, 채도: -25, 생동감: 25, 따뜻함: 15, 색조: 20, 선명도: -10 } },
  { id: "노을 강조", title: "노을 강조", credit: "추천 보정값", kind: "preset", values: { 휘도: 15, 하이라이트: -20, 그림자: 35, 대비: -10, 밝기: 10, 채도: 15, 생동감: 35, 따뜻함: 55, 색조: 20 } },
  { id: "필름 쿨톤", title: "필름 쿨톤", credit: "추천 보정값", kind: "preset", values: { 휘도: 8, 하이라이트: -18, 그림자: 22, 대비: -22, 블랙포인트: 12, 채도: -18, 생동감: 8, 따뜻함: -16, 색조: -12 } },
  { id: "필름 웜톤", title: "필름 웜톤", credit: "추천 보정값", kind: "preset", values: { 휘도: 10, 하이라이트: -15, 그림자: 25, 대비: -22, 블랙포인트: 14, 채도: -12, 생동감: 12, 따뜻함: 28, 색조: 14 } },
  { id: "코닥 느낌", title: "코닥 느낌", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -12, 그림자: 20, 대비: -18, 블랙포인트: 18, 채도: -8, 생동감: 18, 따뜻함: 32, 색조: 16 } },
  { id: "일본 감성", title: "일본 감성", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -30, 대비: -18, 밝기: 18, 블랙포인트: 8, 채도: -8, 생동감: 12, 따뜻함: -12, 색조: -28, 선명도: -5 } },
  { id: "뉴욕 도시", title: "뉴욕 도시", credit: "추천 보정값", kind: "preset", values: { 노출: -8, 하이라이트: -25, 그림자: 10, 대비: 22, 밝기: -5, 블랙포인트: -12, 채도: -10, 생동감: 12, 따뜻함: -8, 명료도: 15, 비네트: 18 } },
  { id: "아날로그 흑백", title: "아날로그 흑백", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -15, 그림자: 20, 대비: 20, 블랙포인트: 18, 채도: -100, 생동감: -30, 명료도: 8, 비네트: 12 }, filter: "모노" },
  { id: "하이키", title: "하이키", credit: "추천 보정값", kind: "preset", values: { 노출: 15, 휘도: 25, 하이라이트: -10, 그림자: 45, 대비: -30, 밝기: 30, 블랙포인트: 25, 채도: -10, 생동감: 8 } },
  { id: "로우키", title: "로우키", credit: "추천 보정값", kind: "preset", values: { 노출: -25, 하이라이트: -35, 그림자: -15, 대비: 18, 밝기: -20, 블랙포인트: -20, 채도: -15, 생동감: -10, 따뜻함: -5, 비네트: 30 } },
  { id: "파랑 하늘 강조", title: "파랑 하늘 강조", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -20, 그림자: 15, 대비: 8, 밝기: 8, 생동감: 25, 따뜻함: -30, 색조: -45, 명료도: 8 } },
  { id: "블루아워", title: "블루아워", credit: "추천 보정값", kind: "preset", values: { 노출: -10, 하이라이트: -20, 그림자: 20, 대비: 8, 밝기: -8, 채도: 8, 생동감: 20, 따뜻함: -45, 색조: -25, 비네트: 10 } },
  { id: "골든아워", title: "골든아워", credit: "추천 보정값", kind: "preset", values: { 휘도: 12, 하이라이트: -15, 그림자: 25, 대비: -8, 밝기: 8, 채도: 10, 생동감: 28, 따뜻함: 50, 색조: 18 } },
  { id: "야경 네온", title: "야경 네온", credit: "추천 보정값", kind: "preset", values: { 휘도: 15, 하이라이트: -80, 그림자: 35, 대비: 10, 밝기: 20, 채도: 15, 생동감: 30, 따뜻함: -15, 색조: 20, 명료도: 8 } },
  { id: "음식 맛있게", title: "음식 맛있게", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -10, 그림자: 15, 대비: 10, 밝기: 8, 채도: 20, 생동감: 35, 따뜻함: 25, 색조: 10, 선명도: 15, 명료도: 12 } },
  { id: "드론 항공 선명하게", title: "드론 항공 선명하게", credit: "추천 보정값", kind: "preset", values: { 노출: -5, 하이라이트: -25, 그림자: 20, 대비: 15, 밝기: 5, 생동감: 15, 따뜻함: -8, 선명도: 20, 명료도: 25 } },
  { id: "바다 청량", title: "바다 청량", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -18, 그림자: 30, 대비: -8, 밝기: 20, 블랙포인트: -5, 생동감: 22, 따뜻함: -35, 색조: -70, 명료도: 8 } },
  { id: "인물 뽀사시", title: "인물 뽀사시", credit: "추천 보정값", kind: "preset", values: { 하이라이트: -8, 그림자: 35, 대비: -30, 밝기: 15, 블랙포인트: 22, 채도: -5, 생동감: 15, 따뜻함: 12, 색조: 8, 선명도: -20, 명료도: -20 } },
];

const MOOD_KEYS = [
  { id: "필름", keys: ["필름느낌","필름","필카","후지"] },
  { id: "시네마틱", keys: ["시네마틱","시네마","영화처럼","영화"] },
  { id: "몽환적", keys: ["몽환적","몽환","뽀샤시","환상","꿈결"] },
  { id: "청량", keys: ["청량한","청량","시원한","시원","쿨톤"] },
  { id: "따뜻한 감성", keys: ["따뜻한 감성","따뜻함","따뜻한","웜톤","포근","온기"] },
  { id: "흑백", keys: ["흑백사진","흑백","모노크롬","모노","블랙앤화이트"] },
  { id: "레트로", keys: ["레트로","빈티지","복고","세피아","옛날"] },
  { id: "무디한", keys: ["무디한","무디","무드","멜랑콜리","다크한","다크"] },
  { id: "파스텔", keys: ["파스텔","연한","라이트톤"] },
  { id: "노을 강조", keys: ["노을 강조","노을빛","노을","석양","일몰","선셋"] },
  { id: "필름 쿨톤", keys: ["필름 쿨톤","필름쿨톤","쿨톤필름"] },
  { id: "필름 웜톤", keys: ["필름 웜톤","필름웜톤","웜톤필름"] },
  { id: "코닥 느낌", keys: ["코닥 느낌","코닥느낌","코닥","포르트라"] },
  { id: "일본 감성", keys: ["일본 감성","일본감성","재팬감성"] },
  { id: "뉴욕 도시", keys: ["뉴욕 도시","뉴욕도시","뉴욕"] },
  { id: "아날로그 흑백", keys: ["아날로그 흑백","아날로그흑백","필름흑백"] },
  { id: "하이키", keys: ["하이키톤","하이키"] },
  { id: "로우키", keys: ["로우키톤","로우키"] },
  { id: "파랑 하늘 강조", keys: ["파랑 하늘 강조","파란하늘","푸른하늘","하늘강조"] },
  { id: "블루아워", keys: ["블루아워"] },
  { id: "골든아워", keys: ["골든아워","골든아워톤"] },
  { id: "야경 네온", keys: ["야경 네온","야경네온","네온"] },
  { id: "음식 맛있게", keys: ["음식 맛있게","음식사진","먹스타"] },
  { id: "드론 항공 선명하게", keys: ["드론 항공 선명하게","드론항공","항공샷","드론"] },
  { id: "바다 청량", keys: ["바다 청량","바다청량","바다"] },
  { id: "인물 뽀사시", keys: ["인물 뽀사시","인물뽀사시","뽀사시"] },
];

function fmt(n) { return n > 0 ? "+" + n : String(n); }
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
function unit(n, lo, hi) { return clamp((n - lo) / (hi - lo), 0, 1); }
function recipeById(id) { return RECIPES.find((r) => r.id === id) || RECIPES[0]; }

function itemsFromValues(values, filter) {
  const items = [];
  for (const label of SLIDER_ORDER) {
    const n = values[label];
    if (n !== undefined && n !== 0) items.push({ key: label, label, value: fmt(n) });
  }
  if (filter) items.push({ key: "필터", label: "필터", value: filter });
  return items;
}
function summaryLine(items) { return items.map((i) => i.label + " " + i.value).join(" · "); }

function isHeicLike(file) {
  const name = (file.name || "").toLowerCase();
  const type = (file.type || "").toLowerCase();
  return name.endsWith(".heic") || name.endsWith(".heif") || name.endsWith(".dng") || type.includes("heic") || type.includes("heif") || type.includes("dng");
}

function quantile(sorted, p) {
  if (sorted.length === 0) return 0;
  const i = clamp(Math.round(p * (sorted.length - 1)), 0, sorted.length - 1);
  return sorted[i] || 0;
}

function regionMean(luma, width, height, x0, y0, x1, y1) {
  const left = Math.max(0, Math.min(width, x0));
  const right = Math.max(0, Math.min(width, x1));
  const top = Math.max(0, Math.min(height, y0));
  const bottom = Math.max(0, Math.min(height, y1));
  let sum = 0, count = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      sum += luma[y * width + x] || 0;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 0;
}

function statLabels(s) {
  const labels = [];
  if (s.isNight) labels.push("야간");
  else if (s.mean < 0.4) labels.push("어두운 편");
  else if (s.mean < 0.58) labels.push("보통 밝기");
  else if (s.mean < 0.75) labels.push("밝은 편");
  else labels.push("매우 밝음");
  if (s.isBacklight) labels.push("역광");
  else if (s.backlight >= 0.12) labels.push("역광 경향");
  if (s.temp > 0.12) labels.push("따뜻한 톤");
  else if (s.temp < -0.06) labels.push("차가운 톤");
  else labels.push("중간 톤");
  if (s.isCyan) labels.push("청록 기운");
  else if (s.isBlue) labels.push("푸른 기운");
  if (s.sat > 0.55) labels.push("채도가 높은 편");
  else if (s.sat < 0.22) labels.push("채도가 낮은 편");
  if (s.highlight > 2) labels.push("하이라이트가 날아간 편");
  if (s.shadow > 6) labels.push("그림자가 뭉개진 편");
  if (s.range > 0.7) labels.push("대비가 큰 편");
  else if (s.range < 0.18) labels.push("대비가 낮은 편");
  return labels;
}

function analyzeSource(source, width, height) {
  const maxSide = 256;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const cw = Math.max(1, Math.round(width * scale));
  const ch = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("decode");
  ctx.drawImage(source, 0, 0, cw, ch);
  const data = ctx.getImageData(0, 0, cw, ch).data;
  const n = cw * ch;
  const luma = new Array(n);
  let sumR = 0, sumG = 0, sumB = 0, lumaSum = 0, shadowCount = 0, highlightCount = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = data[o] || 0, g = data[o + 1] || 0, b = data[o + 2] || 0;
    const y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    luma[i] = y; lumaSum += y; sumR += r; sumG += g; sumB += b;
    if (y < 8 / 255) shadowCount += 1;
    if (y > 247 / 255) highlightCount += 1;
  }
  const mean = lumaSum / n;
  const sorted = luma.slice().sort((a, b) => a - b);
  const p5 = quantile(sorted, 0.05);
  const p95 = quantile(sorted, 0.95);
  const p99 = quantile(sorted, 0.99);
  const top = regionMean(luma, cw, ch, 0, 0, cw, Math.max(1, Math.round(ch * 0.33)));
  const bottom = regionMean(luma, cw, ch, 0, Math.round(ch * 0.67), cw, ch);
  const cx0 = Math.round(cw * 0.3), cx1 = Math.round(cw * 0.7);
  const cy0 = Math.round(ch * 0.3), cy1 = Math.round(ch * 0.7);
  const center = regionMean(luma, cw, ch, cx0, cy0, cx1, cy1);
  let edgeSum = 0, edgeCount = 0;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (x < cx0 || x >= cx1 || y < cy0 || y >= cy1) { edgeSum += luma[y * cw + x] || 0; edgeCount += 1; }
    }
  }
  const edge = edgeCount > 0 ? edgeSum / edgeCount : mean;
  const backlight = Math.max(0, top - bottom, edge - center);
  const isBacklight = (top - bottom >= 0.16 || edge - center >= 0.12) && center < 0.42 && (top >= 0.38 || edge >= 0.38);
  const mr = sumR / n, mg = sumG / n, mb = sumB / n;
  const temp = (mr - mb) / 255;
  const tint = (mg - (mr + mb) / 2) / 255;
  let satSum = 0, satCount = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = data[o] || 0, g = data[o + 1] || 0, b = data[o + 2] || 0;
    const y = luma[i] || 0;
    if (y <= 0.08) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx > 8) { satSum += (mx - mn) / mx; satCount += 1; }
  }
  const sat = satCount > 0 ? satSum / satCount : 0;
  const sparkThr = Math.max(0.48, mean + 0.22);
  let point = 0;
  if (mean < 0.36) {
    let spark = 0;
    for (let i = 0; i < n; i++) if ((luma[i] || 0) > sparkThr) spark += 1;
    point = (spark / n) * 100;
  }
  const isNight = mean < 0.34 && p95 < 0.5 && top < 0.42 && !isBacklight;
  const blueDom = (mb - mr) / 255;
  const cyanDom = ((mb + mg) / 2 - mr) / 255;
  const isBlue = blueDom > 0.06 && temp < -0.02;
  const isCyan = cyanDom > 0.08 && mb > mr;
  const base = { mean, p5, p95, p99, range: p95 - p5, shadow: (shadowCount / n) * 100, highlight: (highlightCount / n) * 100, top, bottom, center, edge, backlight, isBacklight, temp, tint, sat, point, isNight, blueDom, cyanDom, isBlue, isCyan };
  return Object.assign({}, base, { labels: statLabels(base) });
}

function reasonFor(id, s) {
  if (id === "별 사진") {
    if (s.isNight && s.isBlue) return "어두운 푸른 밤하늘이라 별 사진 값에 맞아요.";
    if (s.isNight) return "어두운 야간 장면이라 별 사진 값도 참고해 보세요.";
    return "어두운 장면이라 별 사진 값을 함께 봤어요.";
  }
  if (id === "야경") {
    if (s.isNight && s.point > 0.2) return "어두운 장면에 밝은 불빛이 있어 야경 레시피를 골랐어요.";
    if (s.isNight) return "어두운 밤 장면이라 야경 레시피도 가깝습니다.";
    return "어두운 편이라 야경 레시피도 참고해 보세요.";
  }
  if (id === "역광") {
    if (s.isBacklight) return "배경이 밝고 피사체가 어두워 역광을 살리는 값이 맞아요.";
    return "위가 아래보다 밝아 역광 레시피도 참고해 보세요.";
  }
  if (id === "따뜻한 연말") {
    if (s.temp > 0.12) return "따뜻한 색감이라 연말 톤 레시피를 골랐어요.";
    return "색이 중립에 가까워 따뜻한 톤도 참고해 보세요.";
  }
  if (id === "겨울 인물") {
    if (s.sat < 0.25 && s.temp < 0) return "밝고 차가운 저채도라 겨울 인물 톤이 맞아요.";
    if (s.temp < 0) return "차가운 톤이라 겨울 인물 값도 가깝습니다.";
    return "채도가 낮아 겨울 인물 톤도 참고해 보세요.";
  }
  if (id === "여름 청량") {
    if (s.isCyan || (s.isBlue && !s.isNight)) return "푸른 청록 기운이 있어 여름 청량 값에 맞아요.";
    if (s.isBlue && s.isNight) return "푸른 기운이 있어 청량한 값도 함께 봤어요.";
    return "차가운 톤이라 여름 청량 값도 참고해 보세요.";
  }
  if (s.isNight) return "대비를 살짝 낮추는 값이라 함께 참고해 보세요.";
  return "낮의 살짝 차가운 톤이라 가마쿠라 애니 느낌에 가까워요.";
}

function rankRecipes(s) {
  const night = s.isNight ? 1 : 0, day = 1 - night;
  const cool = unit(-s.temp, 0, 0.2), warm = unit(s.temp, 0, 0.2);
  const blue = unit(s.blueDom, 0, 0.12), cyan = unit(s.cyanDom, 0, 0.15);
  const pale = unit(0.28 - s.sat, 0, 0.2), vivid = unit(s.sat, 0.4, 0.65);
  const bright = unit(s.mean, 0.5, 0.75), dim = unit(0.4 - s.mean, 0, 0.25);
  const back = s.isBacklight ? 1 : clamp(s.backlight / 0.3, 0, 0.3);
  let stars = 0;
  if (s.isNight) {
    stars = 52 + 18 * cool + 22 * blue + (s.p95 < 0.42 ? 12 : 0) - 28 * warm - 35 * back;
    if (s.p99 - s.mean < 0.22) stars += 16;
    if (s.highlight < 0.5) stars += 4;
    if (s.isBlue) stars += 8;
  } else stars = 4 * dim;
  let city = 0;
  if (s.isNight) {
    city = 44 + (s.p99 > 0.45 ? 16 : 0) + 18 * warm + (s.point > 0.2 ? 12 : 0);
    if (s.p99 - s.p95 > 0.08) city += 16;
    city -= 22 * blue; city -= 16 * back;
    if (s.isBlue && s.p99 - s.mean < 0.22) city -= 18;
  } else if (s.mean < 0.42) city = 18 + 12 * warm;
  let backlit = 10 + 40 * back;
  if (s.isBacklight) backlit += 55;
  if (s.isNight && !s.isBacklight) backlit -= 32;
  if (s.shadow > 4) backlit += 10;
  let yearend = 12 + 52 * warm + 10 * vivid + (s.mean > 0.3 && s.mean < 0.8 ? 10 : 0);
  if (s.isNight) yearend -= 28;
  if (s.isBacklight && warm > 0.5) yearend += 6;
  yearend -= 22 * cool;
  let winter = 10 + 28 * cool + 36 * pale + 16 * bright;
  if (s.mean > 0.6 && s.sat < 0.25) winter += 22;
  if (s.isNight) winter -= 32;
  winter -= 22 * cyan; winter -= 16 * warm; winter -= 10 * back;
  let summer = 10 + 22 * cool + 42 * cyan + 14 * blue + 16 * bright * day;
  if (day && s.isCyan && s.cyanDom > 0.22) summer += 26;
  else if (day && s.cyanDom > 0.16 && s.mean > 0.5) summer += 12;
  if (s.isNight) summer -= 50;
  if (s.sat < 0.2 && s.mean > 0.7) summer -= 28;
  summer -= 22 * warm;
  let anime = 16 + 22 * day + 12 * cool + (Math.abs(s.temp) < 0.18 ? 10 : 0);
  if (s.mean > 0.4 && s.mean < 0.75 && day === 1) anime += 26;
  if (day === 1 && s.mean > 0.4 && s.mean < 0.75 && s.cyanDom < 0.22) anime += 18;
  if (s.isNight) anime -= 32;
  if (s.isBacklight) anime -= 18;
  if (warm > 0.4) anime -= 16;
  if (s.sat < 0.18) anime -= 12;
  const scores = { 역광: backlit, 야경: city, "애니 느낌": anime, "따뜻한 연말": yearend, "겨울 인물": winter, "여름 청량": summer, "별 사진": stars };
  return MOODS.map((id) => ({ id, score: scores[id], reason: reasonFor(id, s) })).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id, "ko"));
}

function addValue(values, key, delta) { values[key] = (values[key] || 0) + delta; }

function adjustValues(baseValues, s, lookId) {
  const values = Object.assign({}, baseValues);
  if (s.mean > 0.62) {
    const d = s.mean - 0.62;
    addValue(values, "밝기", -Math.round(d * 80));
    addValue(values, "휘도", -Math.round(d * 50));
    addValue(values, "노출", -Math.round(d * 30));
  }
  if (s.mean < 0.28 && lookId !== "별 사진") addValue(values, "밝기", Math.round((0.28 - s.mean) * 40));
  if (s.mean > 0.45 && (values["밝기"] || 0) > 40) addValue(values, "밝기", -Math.round((s.mean - 0.45) * 70));
  if (s.mean > 0.45 && (values["휘도"] || 0) > 40) addValue(values, "휘도", -Math.round((s.mean - 0.45) * 50));
  if (s.highlight > 1 || s.p95 > 0.9) {
    const n = Math.round(Math.min(40, s.highlight * 4 + Math.max(0, s.p95 - 0.85) * 80));
    addValue(values, "하이라이트", -n);
  }
  if (s.shadow > 5 || s.p5 < 0.05) {
    const n = Math.round(Math.min(30, s.shadow * 1.5 + Math.max(0, 0.05 - s.p5) * 80));
    addValue(values, "그림자", n);
  }
  if (s.sat > 0.55) {
    const n = Math.round((s.sat - 0.55) * 50);
    addValue(values, "생동감", -n);
    addValue(values, "채도", -Math.round(n * 0.7));
  }
  if (s.temp > 0.15 && (values["따뜻함"] || 0) > 30) addValue(values, "따뜻함", -Math.round(Math.min(40, s.temp * 80)));
  if (s.temp < -0.1 && (values["따뜻함"] || 0) < -30) addValue(values, "따뜻함", Math.round(Math.min(25, -s.temp * 60)));
  if (s.range > 0.65 && (values["대비"] || 0) > -20) addValue(values, "대비", -Math.round((s.range - 0.65) * 40));
  if (lookId === "별 사진" && (values["블랙포인트"] || 0) > 12) values["블랙포인트"] = 10;
  const out = {};
  for (const key of SLIDER_ORDER) {
    const n = Math.round(clamp(values[key] || 0, -100, 100));
    if (n !== 0) out[key] = n;
  }
  return out;
}

function cssFilterFromValues(values) {
  const brightness = clamp(1 + (values["밝기"] || 0) / 220 + (values["노출"] || 0) / 250 + (values["휘도"] || 0) / 400, 0.55, 1.7);
  const contrast = clamp(1 + (values["대비"] || 0) / 280, 0.6, 1.5);
  const saturate = clamp(1 + (values["채도"] || 0) / 180 + (values["생동감"] || 0) / 250, 0.5, 1.7);
  const warm = values["따뜻함"] || 0;
  const hue = (values["색조"] || 0) * 0.3 + (warm < 0 ? warm * 0.25 : 0);
  const sepia = clamp(Math.max(0, warm) / 280, 0, 0.35);
  return "brightness(" + brightness.toFixed(3) + ") contrast(" + contrast.toFixed(3) + ") saturate(" + saturate.toFixed(3) + ") sepia(" + sepia.toFixed(3) + ") hue-rotate(" + hue.toFixed(1) + "deg)";
}

async function decodeImage(file) {
  const previewUrl = URL.createObjectURL(file);
  try {
    if (typeof createImageBitmap === "function") {
      const bmp = await createImageBitmap(file);
      return { source: bmp, previewUrl, width: bmp.width, height: bmp.height, close: function () { bmp.close(); } };
    }
  } catch (e) { /* fall through */ }
  const img = await new Promise(function (resolve, reject) {
    const el = new Image();
    el.onload = function () { resolve(el); };
    el.onerror = function () { reject(new Error("decode")); };
    el.src = previewUrl;
  });
  return { source: img, previewUrl, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height, close: function () {} };
}

function presetById(id) { return OUR_PRESETS.find((look) => look.id === id); }
function deozToLook(recipe) {
  return { id: recipe.id, title: recipe.title, credit: recipe.credit === "더찌" ? "더찌" : "추천 보정값", values: Object.assign({}, recipe.values), filter: recipe.filter, kind: "deoz" };
}

function matchOurMoods(query) {
  const q = query.trim().toLowerCase().replace(/\s+/g, "");
  if (!q) return [];
  const hits = [];
  for (const row of MOOD_KEYS) {
    for (const key of row.keys) {
      const k = key.toLowerCase().replace(/\s+/g, "");
      const at = q.indexOf(k);
      if (at >= 0) hits.push({ id: row.id, len: k.length, at });
    }
  }
  hits.sort((a, b) => b.len - a.len || a.at - b.at);
  const ids = [];
  for (const hit of hits) if (!ids.includes(hit.id)) ids.push(hit.id);
  return ids;
}

function buildFreeLook(query) {
  const q = query.replace(/\s+/g, "");
  const values = { 그림자: 20, 대비: -15, 생동감: 15, 따뜻함: 8 };
  if (/따뜻|웜|골든|온기|포근/.test(q)) { values["따뜻함"] = 40; values["색조"] = 15; values["생동감"] = 25; }
  if (/차갑|쿨|파란|블루|시원|차가운/.test(q)) { values["따뜻함"] = -35; values["색조"] = -40; }
  if (/어둡|다크|밤|무드/.test(q)) { values["노출"] = -15; values["밝기"] = -10; values["비네트"] = 20; }
  if (/밝|화사|맑/.test(q)) { values["밝기"] = 20; values["휘도"] = 15; }
  if (/소프트|몽환|뽀샤|흐릿|부드러운/.test(q)) { values["대비"] = -35; values["블랙포인트"] = 20; values["선명도"] = -12; }
  if (/선명|또렷|대비/.test(q)) { values["대비"] = 15; values["명료도"] = 15; }
  return { id: "free:" + query, title: query.trim() || "감성", credit: "추천 보정값", kind: "preset", values };
}

function lookFromMoodText(query) {
  const text = query.trim();
  if (!text) return null;
  const matches = matchOurMoods(text);
  const first = matches[0];
  if (first) {
    const preset = presetById(first);
    if (preset) {
      if (text !== first) return Object.assign({}, preset, { title: text, values: Object.assign({}, preset.values) });
      return preset;
    }
  }
  return buildFreeLook(text);
}

function scorePreset(id, s) {
  const night = s.isNight ? 1 : 0, day = 1 - night;
  const cool = unit(-s.temp, 0, 0.2), warm = unit(s.temp, 0, 0.2);
  const cyan = unit(s.cyanDom, 0, 0.15), pale = unit(0.28 - s.sat, 0, 0.2);
  const bright = unit(s.mean, 0.5, 0.75), dim = unit(0.4 - s.mean, 0, 0.25);
  const back = s.isBacklight ? 1 : clamp(s.backlight / 0.3, 0, 0.3);
  const soft = unit(0.35 - s.range, 0, 0.25);
  const blue = unit(s.blueDom, 0, 0.12), vivid = unit(s.sat, 0.4, 0.65);
  if (id === "필름") return 18 + day * 12 + (s.isNight ? -8 : 0);
  if (id === "시네마틱") return 12 + dim * 16 + unit(s.range, 0.3, 0.6) * 16;
  if (id === "몽환적") return 10 + soft * 22 + day * 8 - night * 20;
  if (id === "청량") return 10 + cool * 22 + cyan * 30 + bright * day * 14 - night * 40 - warm * 20;
  if (id === "따뜻한 감성") return 12 + warm * 40 + (s.mean > 0.3 && s.mean < 0.8 ? 8 : 0) - night * 20 - cool * 18;
  if (id === "흑백") return 4 + (s.sat < 0.15 ? 22 : 0) - 8;
  if (id === "레트로") return 12 + warm * 16 + day * 8;
  if (id === "무디한") return 10 + dim * 24 + night * 10 - (s.isBlue && s.isNight ? 25 : 0);
  if (id === "파스텔") return 10 + bright * 16 + pale * 20 + soft * 10 - night * 25;
  if (id === "노을 강조") return 10 + back * 45 + warm * 28 + (s.isBacklight ? 20 : 0) - night * 15;
  if (id === "필름 쿨톤") return 14 + cool * 24 + day * 10 - night * 12 - warm * 16;
  if (id === "필름 웜톤") return 14 + warm * 24 + day * 10 - night * 12 - cool * 16;
  if (id === "코닥 느낌") return 12 + warm * 22 + day * 12 - night * 16;
  if (id === "일본 감성") return 12 + day * 16 + cool * 12 + (s.mean > 0.35 && s.mean < 0.75 ? 12 : 0) - night * 24;
  if (id === "뉴욕 도시") return 10 + unit(s.range, 0.3, 0.6) * 16 + dim * 10 - (s.isBlue && night ? 20 : 0);
  if (id === "아날로그 흑백") return 3 + (s.sat < 0.15 ? 18 : 0) - 10;
  if (id === "하이키") return 8 + bright * 32 + day * 12 + soft * 10 - night * 40;
  if (id === "로우키") return 8 + dim * 28 + night * 8 - (s.isBlue && night ? 28 : 0) - bright * 20;
  if (id === "파랑 하늘 강조") return 8 + day * 16 + cool * 20 + blue * 24 + (s.top > s.bottom ? 10 : 0) - night * 30;
  if (id === "블루아워") return 8 + cool * 24 + (s.mean > 0.22 && s.mean < 0.5 ? 16 : 0) - (s.isBlue && s.p95 < 0.42 ? 28 : 0);
  if (id === "골든아워") return 10 + warm * 36 + (s.isBacklight || s.temp > 0.1 ? 14 : 0) - night * 18 - cool * 16;
  if (id === "야경 네온") return (night ? 28 : 0) + (s.point > 0.2 ? 18 : 0) + (s.p99 > 0.45 ? 14 : 0) - (s.isBlue && s.p99 - s.mean < 0.22 ? 32 : 0);
  if (id === "음식 맛있게") return 8 + warm * 16 + day * 12 + vivid * 10 - night * 25;
  if (id === "드론 항공 선명하게") return 8 + day * 14 + unit(s.range, 0.25, 0.6) * 12 - night * 30;
  if (id === "바다 청량") return 8 + cool * 20 + cyan * 28 + day * 12 + bright * 8 - night * 40 - warm * 18;
  if (id === "인물 뽀사시") return 8 + day * 12 + soft * 16 + (s.mean > 0.4 ? 8 : 0) - night * 22;
  return 0;
}

function reasonForPreset(id, s) {
  if (id === "필름") return s ? "사진 결에 맞춰 필름처럼 살짝 바랜 값이에요." : "필름처럼 대비를 낮추고 흑을 살짝 올린 값이에요.";
  if (id === "시네마틱") return s ? "장면의 대비를 살려 영화처럼 맞춰 봤어요." : "대비와 비네트로 영화처럼 보이게 한 값이에요.";
  if (id === "몽환적") return s ? "부드러운 분위기로 몽환적으로 맞춰 봤어요." : "대비와 선명도를 낮춰 몽환적으로 한 값이에요.";
  if (id === "청량") return s && (s.isCyan || s.isBlue) ? "푸른 기운에 맞춰 청량한 값이에요." : "색을 차갑게 당겨 청량하게 한 값이에요.";
  if (id === "따뜻한 감성") return s && s.temp > 0.08 ? "따뜻한 색감이라 감성 톤이 잘 맞아요." : "따뜻하고 포근한 감성으로 맞춘 값이에요.";
  if (id === "흑백") return "채도를 낮춰 흑백(모노)으로 보는 값이에요.";
  if (id === "레트로") return "바랜 듯한 복고 느낌으로 맞춘 값이에요.";
  if (id === "무디한") return s && s.mean < 0.4 ? "어두운 장면에 맞춰 무드 있게 눌러 봤어요." : "노출을 낮추고 가장자리를 눌러 무드 있게 한 값이에요.";
  if (id === "파스텔") return "연하고 부드럽게 물들인 파스텔 값이에요.";
  if (id === "노을 강조") return s && (s.isBacklight || s.temp > 0.1) ? "노을과 따뜻한 빛을 살려 맞춰 봤어요." : "따뜻함과 생동감으로 노을을 살린 값이에요.";
  const table = {
    "필름 쿨톤": "차갑게 바랜 필름 결로 맞춘 값이에요.",
    "필름 웜톤": "따뜻하게 바랜 필름 결로 맞춘 값이에요.",
    "코닥 느낌": "코닥처럼 따뜻하고 살짝 바랜 값이에요.",
    "일본 감성": "살짝 서늘하고 부드러운 일본 감성 값이에요.",
    "뉴욕 도시": "대비를 살려 도시처럼 또렷하게 한 값이에요.",
    "아날로그 흑백": "흑을 살린 아날로그 흑백 값이에요.",
    "하이키": "밝고 화사하게 띄운 하이키 값이에요.",
    "로우키": "어둡고 깊이 있게 누른 로우키 값이에요.",
    "파랑 하늘 강조": "푸른 하늘을 차갑게 살린 값이에요.",
    "블루아워": "해 진 뒤의 푸른 빛으로 맞춘 값이에요.",
    "골든아워": "황금빛 저녁 햇살로 맞춰 봤어요.",
    "야경 네온": "밤의 네온 빛과 대비를 살린 값이에요.",
    "음식 맛있게": "따뜻하고 선명하게 음식이 맛있어 보이게 한 값이에요.",
    "드론 항공 선명하게": "명료도와 선명도로 항공 샷을 또렷하게 한 값이에요.",
    "바다 청량": "바다처럼 차갑고 맑게 당긴 값이에요.",
    "인물 뽀사시": "선명도를 낮춰 인물을 부드럽게 한 값이에요.",
  };
  return table[id] || "입력한 분위기에 맞춰 값을 만들었어요.";
}

function rankAllLooks(s) {
  const ranked = [];
  for (const rec of rankRecipes(s)) ranked.push({ look: deozToLook(recipeById(rec.id)), score: rec.score, reason: rec.reason });
  for (const preset of OUR_PRESETS) ranked.push({ look: preset, score: scorePreset(preset.id, s), reason: reasonForPreset(preset.id, s) });
  ranked.sort((a, b) => b.score - a.score || a.look.title.localeCompare(b.look.title, "ko"));
  return ranked;
}

function autoPick(s) {
  const ranked = rankAllLooks(s);
  const top = ranked[0];
  const rest = ranked.slice(1, 3);
  if (!top) return { look: deozToLook(recipeById("역광")), reason: "이 사진에 맞춰 값을 골랐어요.", alternates: [] };
  return { look: top.look, reason: top.reason, alternates: rest.map((row) => ({ look: row.look, reason: row.reason })) };
}

function resolveLook(moodText, stats, saved) {
  const text = moodText.trim();
  if (MOODS.indexOf(text) >= 0 || RECIPES.some((r) => r.title === text)) {
    const rec = RECIPES.find((r) => r.id === text || r.title === text) || recipeById("역광");
    const look = deozToLook(rec);
    const reason = stats ? reasonFor(rec.id, stats) : "더찌 레시피 값이에요.";
    const alternates = [];
    if (stats) {
      const auto = autoPick(stats);
      if (auto.look.id !== look.id) alternates.push(auto);
      alternates.push.apply(alternates, auto.alternates.filter((row) => row.look.id !== look.id).slice(0, 2 - alternates.length));
    }
    return { look, reason, alternates: alternates.slice(0, 2) };
  }
  if (text.indexOf("saved:") === 0) {
    const savedId = text.slice(6);
    const found = saved.find((row) => row.id === savedId);
    if (!found) return null;
    return { look: { id: "saved:" + found.id, title: found.name, credit: "내 레시피", values: Object.assign({}, found.values), filter: found.filter, kind: "saved" }, reason: "저장해 둔 레시피예요.", alternates: [] };
  }
  if (text) {
    const matched = matchOurMoods(text);
    let base = lookFromMoodText(text);
    if (stats && matched.length > 1) {
      let best = matched[0], bestScore = -999;
      for (const id of matched) {
        const sc = scorePreset(id, stats);
        if (sc > bestScore) { best = id; bestScore = sc; }
      }
      const preset = presetById(best);
      if (preset) base = Object.assign({}, preset, { title: text === best ? preset.title : text, values: Object.assign({}, preset.values) });
    }
    if (!base) return null;
    const reason = base.id.indexOf("free:") === 0 ? "입력한 분위기에 맞춰 값을 만들었어요." : reasonForPreset(base.id, stats);
    const alternates = [];
    if (stats) {
      const auto = autoPick(stats);
      if (auto.look.id !== base.id) alternates.push(auto);
      alternates.push.apply(alternates, auto.alternates.filter((row) => row.look.id !== base.id).slice(0, 2 - alternates.length));
    }
    return { look: base, reason, alternates: alternates.slice(0, 2) };
  }
  if (stats) return autoPick(stats);
  return null;
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set(), rows = [];
    for (const row of parsed) {
      if (!row || typeof row.id !== "string" || typeof row.name !== "string" || !row.values) continue;
      if (seen.has(row.id)) continue;
      seen.add(row.id); rows.push(row);
    }
    return rows;
  } catch (e) { return []; }
}
function writeSaved(rows) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); } catch (e) {} }

function lookBaseId(id) { const at = id.indexOf("__"); return at >= 0 ? id.slice(0, at) : id; }
function scaleValues(values, factor) {
  const out = {};
  for (const key of SLIDER_ORDER) {
    const n = Math.round(clamp((values[key] || 0) * factor, -100, 100));
    if (n !== 0) out[key] = n;
  }
  return out;
}
function scaleLook(look, factor, suffix) {
  const extra = suffix === "soft" ? "약하게" : "진하게";
  return { id: look.id + "__" + suffix, title: look.title + " · " + extra, credit: "추천 보정값", values: scaleValues(look.values, factor), filter: look.filter, kind: "preset" };
}
function isMonoLook(look) { return Boolean((look.filter && look.filter.indexOf("모노") >= 0) || lookBaseId(look.id).indexOf("흑백") >= 0); }

const VIBE = {"필름":"바랜 듯한 결","시네마틱":"영화 같은 대비","몽환적":"부드러운 몽환","청량":"차갑고 맑게","따뜻한 감성":"포근한 온기","흑백":"단정한 흑백","레트로":"바랜 복고","무디한":"낮춘 무드","파스텔":"연한 파스텔","노을 강조":"노을을 살린","필름 쿨톤":"차가운 필름","필름 웜톤":"따뜻한 필름","코닥 느낌":"코닥 같은 결","일본 감성":"서늘한 감성","뉴욕 도시":"또렷한 도시","아날로그 흑백":"깊은 흑백","하이키":"밝고 화사하게","로우키":"어둡고 깊게","파랑 하늘 강조":"푸른 하늘","블루아워":"해 진 뒤 푸른빛","골든아워":"황금빛 햇살","야경 네온":"네온이 살아나게","음식 맛있게":"맛있어 보이게","드론 항공 선명하게":"또렷한 항공","바다 청량":"맑은 바다빛","인물 뽀사시":"부드러운 인물","역광":"역광을 살려","야경":"밤 불빛을 살려","애니 느낌":"애니처럼 맑게","따뜻한 연말":"연말의 온기","겨울 인물":"차가운 인물","여름 청량":"여름처럼 맑게","별 사진":"밤하늘을 또렷하게"};
function vibeLine(look) {
  if (look.id.slice(-6) === "__soft") return "조금 약하게";
  if (look.id.slice(-8) === "__strong") return "조금 더 진하게";
  return VIBE[lookBaseId(look.id)] || look.credit;
}

function buildSuggestions(s, chosen, moodText) {
  const ranked = rankAllLooks(s);
  const items = [];
  const used = new Set();
  const add = function (look, vibe) {
    if (items.length >= 6 || used.has(look.id)) return;
    used.add(look.id);
    items.push({ look, vibe: vibe || vibeLine(look) });
  };
  const hasMood = Boolean(moodText.trim()) && Boolean(chosen);
  if (hasMood && chosen) { add(chosen, vibeLine(chosen)); add(scaleLook(chosen, 0.6, "soft")); add(scaleLook(chosen, 1.35, "strong")); }
  const top = ranked[0];
  if (top) {
    add(top.look, vibeLine(top.look));
    if (!hasMood) { add(scaleLook(top.look, 0.6, "soft")); add(scaleLook(top.look, 1.35, "strong")); }
  }
  for (const row of ranked) {
    if (isMonoLook(row.look) && s.sat >= 0.18 && !(chosen && isMonoLook(chosen))) continue;
    add(row.look, vibeLine(row.look));
    if (items.length >= 6) break;
  }
  return items;
}

function packValues(raw) {
  const out = {};
  for (const key of SLIDER_ORDER) {
    const n = Math.round(clamp(raw[key] || 0, -100, 100));
    if (n !== 0) out[key] = n;
  }
  return out;
}
function baseCorrection(s) {
  const v = {};
  if (s.mean < 0.32 && !s.isNight) { v["노출"] = (0.32 - s.mean) * 45; v["밝기"] = (0.32 - s.mean) * 65; }
  else if (s.mean > 0.62) { const d = s.mean - 0.62; v["밝기"] = -d * 80; v["휘도"] = -d * 50; v["노출"] = -d * 30; }
  if (s.highlight > 0.8 || s.p95 > 0.88) v["하이라이트"] = -Math.min(70, s.highlight * 5 + Math.max(0, s.p95 - 0.85) * 90);
  if (s.shadow > 5 || s.p5 < 0.06) v["그림자"] = Math.min(45, s.shadow * 1.8 + Math.max(0, 0.06 - s.p5) * 100);
  if (s.range > 0.68) v["대비"] = -(s.range - 0.68) * 50;
  else if (s.range < 0.2) v["대비"] = (0.2 - s.range) * 40;
  if (s.temp > 0.16) v["따뜻함"] = -Math.min(40, s.temp * 85);
  else if (s.temp < -0.12) v["따뜻함"] = Math.min(28, -s.temp * 70);
  if (s.sat > 0.55) { v["생동감"] = -(s.sat - 0.55) * 50; v["채도"] = -(s.sat - 0.55) * 35; }
  else if (s.sat < 0.2) v["생동감"] = (0.2 - s.sat) * 40;
  return v;
}
function bump(v, key, delta) { v[key] = (v[key] || 0) + delta; }

function designCameraLooks(s) {
  const a = Object.assign({}, baseCorrection(s));
  const b = Object.assign({}, baseCorrection(s));
  let nameA = "균형 있게 다듬기", nameB = "영화처럼 한 장면";
  let reasonA = (s.labels.slice(0, 2).join(", ") || "이 사진") + "이라 노출과 색을 고르게 맞춰 봤어요.";
  let reasonB = "같은 장면에 대비와 비네트를 더해 분위기를 살려 봤어요.";
  const starry = s.isNight && s.p95 < 0.5 && (s.isBlue || s.mean < 0.28);
  const cityNight = s.isNight && (s.point > 0.2 || s.p99 > 0.45);
  const sunset = (s.isBacklight || s.top > s.bottom + 0.12) && s.temp > 0.08;
  const backlit = s.isBacklight && !sunset;
  const sky = !s.isNight && (s.isBlue || s.isCyan) && s.top >= s.bottom;
  const highkey = s.mean > 0.7 && s.range < 0.35;
  const landscape = !s.isNight && s.range > 0.55 && s.mean > 0.4;
  if (starry) {
    a["노출"] = 0; a["밝기"] = 0; a["휘도"] = 0; a["그림자"] = Math.min(12, a["그림자"] || 0); a["대비"] = 14; a["블랙포인트"] = 8; a["노이즈 감소"] = 10; a["따뜻함"] = clamp(a["따뜻함"] || 0, -8, 8);
    nameA = "별이 또렷한 밤";
    reasonA = s.isBlue ? "어두운 푸른 밤하늘이라 밝기는 올리지 않고, 대비와 노이즈만 다듬었어요." : "어두운 밤이라 별이 묻히지 않게 노출은 두고 대비를 살짝 올렸어요.";
    b["노출"] = 0; b["밝기"] = 0; b["휘도"] = 0; b["그림자"] = 8; b["대비"] = 8; b["블랙포인트"] = 6; b["따뜻함"] = -14; b["색조"] = -10; b["노이즈 감소"] = 8;
    nameB = "차가운 밤공기"; reasonB = "같은 밤하늘인데, 색을 살짝 차갑게 눌러 공기가 맑아 보이게 했어요.";
  } else if (cityNight) {
    bump(a, "하이라이트", -40); if ((a["하이라이트"] || 0) > -55) a["하이라이트"] = -55;
    bump(a, "휘도", 12); bump(a, "밝기", 16); bump(a, "생동감", 18); bump(a, "색조", 12);
    nameA = "네온이 남는 밤"; reasonA = "어두운 장면에 밝은 불빛이 있어, 하이라이트는 누르고 네온 색을 살렸어요.";
    bump(b, "하이라이트", -30); bump(b, "밝기", 12); bump(b, "따뜻함", 28); bump(b, "생동감", 8);
    nameB = "따뜻한 가로등"; reasonB = "같은 밤인데, 가로등처럼 따뜻하게 밀어 거리를 포근하게 봤어요.";
  } else if (sunset) {
    if ((a["하이라이트"] || 0) > -22) a["하이라이트"] = -22;
    bump(a, "그림자", 18); bump(a, "생동감", 20); bump(a, "따뜻함", 28); bump(a, "색조", 14);
    nameA = "노을을 담아"; reasonA = s.isBacklight ? "배경이 밝고 피사체가 어두워, 그림자를 열고 노을 색을 남겼어요." : "위가 밝고 따뜻한 톤이라 하이라이트를 누르고 노을빛을 살렸어요.";
    if ((b["하이라이트"] || 0) > -16) b["하이라이트"] = -16;
    bump(b, "그림자", 28); bump(b, "대비", -18); bump(b, "생동감", 8); bump(b, "따뜻함", 16); bump(b, "선명도", -8);
    nameB = "잔잔한 석양"; reasonB = "같은 노을을 부드럽게, 대비를 낮춰 잔잔하게 남겼어요.";
  } else if (backlit) {
    bump(a, "그림자", 28); bump(a, "밝기", 16); bump(a, "대비", -18); if ((a["하이라이트"] || 0) > -25) a["하이라이트"] = -25;
    nameA = "역광 속 윤곽"; reasonA = "역광이라 피사체가 묻히지 않게 그림자를 열고 밝은 배경을 내렸어요.";
    bump(b, "그림자", 16); bump(b, "하이라이트", -18); bump(b, "명료도", 12); bump(b, "대비", 8);
    nameB = "빛나는 가장자리"; reasonB = "역광의 윤곽을 또렷하게, 명료도를 올려 가장자리 빛을 살렸어요.";
  } else if (sky) {
    if ((a["하이라이트"] || 0) > -20) a["하이라이트"] = -20;
    bump(a, "따뜻함", -22); bump(a, "색조", -28); bump(a, "생동감", 12); bump(a, "명료도", 10);
    nameA = "맑은 하늘 정리"; reasonA = s.isCyan ? "청록 기운이 있어 하늘을 더 맑고 차갑게 정리했어요." : "푸른 하늘이 밝아 하이라이트를 내리고 색을 차갑게 당겼어요.";
    bump(b, "하이라이트", -12); bump(b, "대비", -20); bump(b, "블랙포인트", 16); bump(b, "채도", -12); bump(b, "생동감", 10); bump(b, "선명도", -10);
    nameB = "부드러운 한낮"; reasonB = "같은 하늘인데, 대비를 낮춰 부드럽고 연하게 보이게 했어요.";
  } else if (highkey) {
    bump(a, "하이라이트", -12); bump(a, "그림자", 22); bump(a, "대비", -22); bump(a, "밝기", 12); bump(a, "블랙포인트", 18);
    nameA = "환한 여백"; reasonA = "전체적으로 밝고 대비가 낮아, 하이라이트만 다듬고 부드러운 빛을 남겼어요.";
    bump(b, "노출", -8); bump(b, "하이라이트", -18); bump(b, "대비", 10); bump(b, "명료도", 10);
    nameB = "빛을 눌러서"; reasonB = "너무 환한 장면을 조금 눌러, 결이 살도록 명료도를 올렸어요.";
  } else if (landscape) {
    if ((a["하이라이트"] || 0) > -18) a["하이라이트"] = -18;
    bump(a, "그림자", 10); bump(a, "선명도", 12); bump(a, "명료도", 18);
    nameA = "또렷한 풍경"; reasonA = "대비가 큰 장면이라 명료도를 올려 먼 풍경을 또렷하게 했어요.";
    bump(b, "하이라이트", -14); bump(b, "대비", -16); bump(b, "생동감", 8); bump(b, "선명도", -6); bump(b, "비네트", 12);
    nameB = "부드러운 풍경"; reasonB = "같은 풍경을 부드럽게, 대비를 낮추고 가장자리를 살짝 눌렀어요.";
  } else if (s.mean < 0.38 && !s.isNight) {
    bump(a, "그림자", 20); bump(a, "밝기", 14); bump(a, "따뜻함", 12);
    nameA = "그림자 속 온기"; reasonA = "어두운 편이라 그림자를 열고, 살짝 따뜻하게 온기를 남겼어요.";
    bump(b, "노출", -8); bump(b, "대비", 12); bump(b, "비네트", 18); bump(b, "채도", -10);
    nameB = "깊은 무드"; reasonB = "같은 어두운 장면을 더 눌러, 무드 있게 깊이를 줬어요.";
  } else if (s.temp > 0.1) {
    bump(a, "생동감", 12); bump(a, "따뜻함", 16); bump(a, "색조", 10); bump(a, "그림자", 8);
    nameA = "포근한 낮빛"; reasonA = "따뜻한 톤이라 온기를 살리고, 그림자를 살짝 열어 포근하게 했어요.";
    bump(b, "따뜻함", -12); bump(b, "대비", 10); bump(b, "명료도", 8); bump(b, "채도", -8);
    nameB = "또렷한 낮"; reasonB = "따뜻한 장면을 조금 차분하게, 대비를 올려 또렷하게 봤어요.";
  } else if (s.temp < -0.05) {
    bump(a, "따뜻함", -14); bump(a, "색조", -16); bump(a, "생동감", 10);
    nameA = "시원한 공기"; reasonA = "차가운 톤이라 색을 더 맑게 당기고, 생동감을 살짝 올렸어요.";
    bump(b, "따뜻함", 18); bump(b, "대비", -12); bump(b, "블랙포인트", 12); bump(b, "생동감", 8);
    nameB = "온기 더한 낮"; reasonB = "차가운 장면에 온기를 조금 더해, 부드럽게 보이게 했어요.";
  } else {
    bump(a, "그림자", 10); bump(a, "하이라이트", -8); bump(a, "생동감", 8);
    bump(b, "대비", 12); bump(b, "채도", -8); bump(b, "색조", 10); bump(b, "비네트", 16); bump(b, "명료도", 6);
  }
  return [
    { look: { id: "camera:1", title: nameA, credit: "CAMERA 추천", kind: "preset", values: packValues(a) }, reason: reasonA },
    { look: { id: "camera:2", title: nameB, credit: "CAMERA 추천", kind: "preset", values: packValues(b) }, reason: reasonB },
  ];
}

function savedCoreName(name) {
  return name.trim().replace(/^\s*⭐\s*/, "").replace(/^내\s+/, "").replace(/\s+\d+$/, "").trim() || "레시피";
}
function uniqueSavedName(base, saved) {
  const core = savedCoreName(base).slice(0, 16);
  const used = new Set(saved.map((row) => row.name));
  let n = 1, name = "내 " + core + " " + n;
  while (used.has(name)) { n += 1; name = "내 " + core + " " + n; }
  return name;
}
function labelSaved(saved) {
  const presetNames = new Set([].concat(OUR_CHIPS, MORE_CHIPS, MOODS, OUR_PRESETS.map((r) => r.title), RECIPES.map((r) => r.title)));
  const count = new Map();
  for (const row of saved) { const core = savedCoreName(row.name); count.set(core, (count.get(core) || 0) + 1); }
  const seq = new Map(), out = new Map();
  for (const row of saved) {
    const core = savedCoreName(row.name);
    const n = (seq.get(core) || 0) + 1;
    seq.set(core, n);
    const collide = (count.get(core) || 0) > 1 || presetNames.has(row.name) || presetNames.has(core);
    out.set(row.id, collide ? "⭐ 내 " + core + " " + n : "⭐ " + (row.name.indexOf("내 ") === 0 ? row.name : "내 " + row.name));
  }
  return out;
}


function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const state = {
  moodText: "",
  selectedChip: "",
  draft: "",
  browserMood: "역광",
  recDone: {},
  busy: false,
  error: null,
  saveNote: "",
  detail: "분석",
  detailsOpen: false,
  result: null,
  finished: false,
  saved: [],
  showMore: false,
  pickedId: "",
  previewMode: "후",
  previewFull: false,
  previewUrl: null,
};

const previewHold = { peeking: false, didHold: false, timer: null };

function derived() {
  const result = state.result;
  const resolved = resolveLook(state.moodText, result ? result.stats : null, state.saved);
  const suggestions = result ? buildSuggestions(result.stats, resolved && resolved.look ? resolved.look : null, state.moodText) : [];
  const cameraLooks = result ? designCameraLooks(result.stats) : [];
  const cameraPicked = cameraLooks.find((row) => row.look.id === state.pickedId);
  const suggestPicked = suggestions.find((row) => row.look.id === state.pickedId);
  const look = (cameraPicked && cameraPicked.look) || (suggestPicked && suggestPicked.look) || (resolved && resolved.look) || null;
  let appliedValues = {};
  if (look && result && look.kind !== "saved" && look.id.indexOf("camera:") !== 0) {
    appliedValues = adjustValues(look.values, result.stats, lookBaseId(look.id));
  } else if (look) {
    appliedValues = look.values;
  }
  const recItems = look ? itemsFromValues(appliedValues, look.filter) : [];
  const previewFilter = look ? cssFilterFromValues(appliedValues) : "";
  const mono = Boolean(look && look.filter && look.filter.indexOf("모노") >= 0);
  const browserRecipe = recipeById(state.browserMood);
  const compareRows = [];
  if (look) {
    for (const label of SLIDER_ORDER) {
      const original = look.values[label] || 0;
      const rec = appliedValues[label] || 0;
      if (original !== 0 || rec !== 0) compareRows.push([label, original === 0 ? "0" : fmt(original), rec === 0 ? "0" : fmt(rec)]);
    }
    if (look.filter) compareRows.push(["필터", look.filter, look.filter]);
  }
  const savedLabels = labelSaved(state.saved);
  const visibleMoods = state.showMore ? OUR_CHIPS.concat(MORE_CHIPS) : OUR_CHIPS;
  const chipItems = visibleMoods.map((id) => ({ id, label: id }))
    .concat([{ id: "__more__", label: state.showMore ? "접기" : "더보기" }])
    .concat(state.saved.map((row) => ({ id: "saved:" + row.id, label: savedLabels.get(row.id) || ("⭐ 내 " + row.name), saved: true })));
  const creditLine = look ? look.credit : "";
  const reason = cameraPicked ? cameraPicked.reason : suggestPicked ? suggestPicked.vibe : resolved ? resolved.reason : "";
  return { result, resolved, suggestions, cameraLooks, cameraPicked, suggestPicked, look, appliedValues, recItems, previewFilter, mono, browserRecipe, compareRows, chipItems, creditLine, reason };
}

function revokePreview() {
  if (state.previewUrl) { URL.revokeObjectURL(state.previewUrl); state.previewUrl = null; }
}

function clearPhoto() {
  revokePreview();
  state.result = null;
  state.error = null;
  state.recDone = {};
  state.finished = false;
  state.pickedId = "";
  state.previewMode = "후";
  state.previewFull = false;
  render();
}

function applyMood(text, chipId) {
  state.moodText = text;
  state.selectedChip = chipId;
  state.draft = text.indexOf("saved:") === 0 ? "" : text;
  state.recDone = {};
  state.finished = false;
  state.saveNote = "";
  state.pickedId = "";
  state.previewMode = "후";
  state.previewFull = false;
  render();
}

function pickLook(id) {
  state.pickedId = id;
  state.recDone = {};
  state.finished = false;
  state.saveNote = "";
  state.previewMode = "후";
  state.previewFull = false;
  render();
}

async function handleFile(file) {
  state.busy = true;
  state.error = null;
  revokePreview();
  state.result = null;
  state.recDone = {};
  state.finished = false;
  state.pickedId = "";
  state.previewMode = "후";
  state.previewFull = false;
  render();
  try {
    const decoded = await decodeImage(file);
    if (decoded.width < 2 || decoded.height < 2) throw new Error("decode");
    state.previewUrl = decoded.previewUrl;
    const stats = analyzeSource(decoded.source, decoded.width, decoded.height);
    decoded.close();
    state.result = { previewUrl: decoded.previewUrl, stats };
  } catch (e) {
    revokePreview();
    state.error = isHeicLike(file)
      ? "HEIC나 RAW는 열리지 않을 수 있어요. JPG나 스크린샷으로 올려 주세요."
      : "이미지를 열지 못했어요. JPG나 PNG, 스크린샷으로 다시 올려 주세요.";
  } finally {
    state.busy = false;
    render();
  }
}

function restartUpload() {
  clearPhoto();
  document.getElementById("file").click();
}

function finishRecommended() {
  const d = derived();
  const next = {};
  for (const item of d.recItems) next[item.key] = true;
  state.recDone = next;
  state.finished = true;
  render();
}

function saveCurrent() {
  const d = derived();
  if (!d.look) return;
  const name = uniqueSavedName(state.draft.trim() && state.draft.indexOf("saved:") !== 0 ? state.draft.trim() : d.look.title, state.saved);
  const row = { id: String(Date.now()), name, values: Object.assign({}, d.appliedValues), filter: d.look.filter };
  state.saved = [row].concat(state.saved).slice(0, 12);
  writeSaved(state.saved);
  state.saveNote = "「" + name + "」으로 저장했어요.";
  render();
}

function renderChips(items, selected) {
  return '<div class="chips">' + items.map(function (chip) {
    const on = selected === chip.id;
    return '<span class="chip' + (on ? " on" : "") + (chip.saved ? " saved" : "") + '">' +
      '<button type="button" data-act="chip" data-id="' + esc(chip.id) + '">' + esc(chip.label) + "</button>" +
      (chip.saved ? '<button type="button" class="del" data-act="del" data-id="' + esc(chip.id) + '" aria-label="' + esc(chip.label) + ' 삭제">삭제</button>' : "") +
      "</span>";
  }).join("") + "</div>";
}

function render() {
  const d = derived();
  const result = d.result;
  const css = [d.previewFilter || "", d.mono ? "grayscale(1)" : ""].filter(Boolean).join(" ");
  const showAfter = state.previewMode === "후" && Boolean(css);

  let html = "";
  html += "<h1>아이폰 사진 앱 보정 레시피</h1>";
  html += '<p class="meta">사진과 분위기로 값을 추천해요</p>';

  html += '<section class="section"><h2>사진 · 분위기</h2>';
  html += '<div class="row">';
  html += '<button type="button" class="btn btn-primary" data-act="upload"' + (state.busy ? " disabled" : "") + ">" + (state.busy ? "살펴보는 중" : "사진 올리기") + "</button>";
  if (result) html += '<img class="thumb-up" src="' + esc(result.previewUrl) + '" alt="올린 사진" />';
  if (result) html += '<button type="button" class="btn" data-act="clear">지우기</button>';
  html += "</div>";
  if (state.busy) html += '<p class="msg">사진을 살펴보는 중이에요.</p>';
  if (state.error) html += '<p class="err">' + esc(state.error) + "</p>";
  if (state.error) html += '<div class="row" style="margin-top:8px"><button type="button" class="btn btn-primary" data-act="upload">다시 올리기</button></div>';

  html += '<div class="camera-card"><div class="ctitle">✨ CAMERA 추천</div>';
  if (!result || d.cameraLooks.length === 0) {
    html += '<div class="msg" style="margin:0">사진을 올리면, 그 장면에 맞춰 제가 값을 한두 가지 만들어 드려요.</div>';
  } else {
    html += d.cameraLooks.map(function (row) {
      const on = state.pickedId === row.look.id;
      const filter = cssFilterFromValues(row.look.values);
      return '<button type="button" class="camera-row' + (on ? " on" : "") + '" data-act="pick" data-id="' + esc(row.look.id) + '">' +
        '<img src="' + esc(result.previewUrl) + '" alt="' + esc(row.look.title) + '" style="filter:' + esc(filter) + '" draggable="false" />' +
        '<div class="body"><div class="name">' + esc(row.look.title) + '</div><div class="reason">' + esc(row.reason) + '</div>' +
        '<div class="vals">' + esc(summaryLine(itemsFromValues(row.look.values, row.look.filter))) + "</div></div></button>";
    }).join("");
  }
  html += "</div>";

  html += '<div class="row" style="align-items:flex-end;margin-top:8px">';
  html += '<div class="field"><label for="mood">분위기</label><input id="mood" type="text" value="' + esc(state.draft) + '" placeholder="예: 필름, 노을, 무디한" autocomplete="off" /></div>';
  html += '<button type="button" class="btn" data-act="apply">적용</button>';
  html += "</div>";
  html += '<div style="margin-top:8px">' + renderChips(d.chipItems, state.selectedChip) + "</div>";
  html += "</section>";

  if (d.look) {
    html += '<section class="section"><h2>' + esc(d.look.title) + "</h2>";
    html += '<p class="msg" style="margin:0 0 8px">' + esc(d.creditLine) + ". " + esc(d.reason) + "</p>";
    if (result) {
      html += '<div class="preview-wrap"><div class="preview-bar">';
      html += '<span class="hint">' + (state.previewFull ? "대략적인 미리보기 · 탭하면 줄여요" : "대략적인 미리보기 · 길게 누르면 보정 전") + "</span>";
      html += '<div class="toggles">';
      html += '<button type="button" class="toggle' + (state.previewMode === "전" ? " on" : "") + '" data-act="prev-before">보정 전</button>';
      html += '<button type="button" class="toggle' + (state.previewMode === "후" ? " on" : "") + '" data-act="prev-after">보정 후</button>';
      if (state.previewFull) html += '<button type="button" class="toggle" data-act="prev-close">닫기</button>';
      html += "</div></div>";
      html += '<div class="preview-frame' + (state.previewFull ? " full" : "") + '" id="preview-frame">';
      html += '<img src="' + esc(result.previewUrl) + '" alt="대략적인 미리보기" style="' + (showAfter ? "filter:" + esc(css) : "") + '" draggable="false" />';
      html += "</div></div>";
    }
    if (result && d.suggestions.length > 0) {
      html += '<div class="suggest-caption">이 사진에 맞는 다른 값</div><div class="suggest-row">';
      html += d.suggestions.map(function (row) {
        const vals = row.look.kind !== "saved" ? adjustValues(row.look.values, result.stats, lookBaseId(row.look.id)) : row.look.values;
        const filterCss = cssFilterFromValues(vals);
        const isMono = Boolean(row.look.filter && row.look.filter.indexOf("모노") >= 0);
        const on = (state.pickedId || (d.look && d.look.id)) === row.look.id;
        return '<button type="button" class="suggest-card' + (on ? " on" : "") + '" data-act="pick" data-id="' + esc(row.look.id) + '">' +
          '<img src="' + esc(result.previewUrl) + '" alt="' + esc(row.look.title) + '" style="filter:' + esc(isMono ? filterCss + " grayscale(1)" : filterCss) + '" draggable="false" />' +
          '<div class="n">' + esc(row.look.title) + '</div><div class="v">' + esc(row.vibe) + "</div></button>";
      }).join("");
      html += "</div>";
    }
    html += '<div class="values">';
    html += d.recItems.map(function (item) {
      const on = Boolean(state.recDone[item.key]);
      return '<button type="button" class="vchip' + (on ? " on" : "") + '" data-act="toggle" data-key="' + esc(item.key) + '">' +
        '<span class="lab">' + (on ? "✓ " : "") + esc(item.label) + '</span><span class="val">' + esc(item.value) + "</span></button>";
    }).join("");
    html += "</div>";
    if (state.finished) html += '<p class="msg">이 값으로 보정을 마쳤어요. ' + esc(summaryLine(d.recItems)) + "</p>";
    html += '<div class="row">';
    html += '<button type="button" class="btn" data-act="save">내 레시피로 저장</button>';
    if (state.finished) html += '<button type="button" class="btn btn-primary" data-act="restart">다른 사진 올리기</button>';
    html += "</div>";
    if (state.saveNote) html += '<p class="msg">' + esc(state.saveNote) + "</p>";
    html += "</section>";
  }

  html += '<details class="details"' + (state.detailsOpen ? " open" : "") + ' id="details"><summary>자세히</summary><div class="details-body">';
  html += '<div class="field"><label for="detail">볼 내용</label><select id="detail">';
  ["분석","다른 추천","비교","레시피","팁"].forEach(function (opt) {
    html += '<option value="' + opt + '"' + (state.detail === opt ? " selected" : "") + ">" + opt + "</option>";
  });
  html += "</select></div>";
  if (state.detail === "분석") {
    html += '<p class="msg">' + esc(result ? result.stats.labels.join(" · ") : "사진을 올리면 밝기와 색 기운을 보여 줘요.") + "</p>";
  } else if (state.detail === "다른 추천") {
    if (d.resolved && d.resolved.alternates.length > 0) {
      html += d.resolved.alternates.map(function (row) {
        return '<div class="alt-row"><div class="t">' + esc(row.look.title) + '</div><div class="m">' + esc(row.look.credit) + '</div><div class="d">' + esc(row.reason) + "</div></div>";
      }).join("");
    } else html += '<p class="msg">지금 고른 값이 가장 맞아요.</p>';
  } else if (state.detail === "비교") {
    if (d.look && d.compareRows.length > 0) {
      html += '<table class="cmp"><thead><tr><th>항목</th><th>원본</th><th>추천값</th></tr></thead><tbody>';
      html += d.compareRows.map(function (r) { return "<tr><td>" + esc(r[0]) + "</td><td>" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td></tr>"; }).join("");
      html += "</tbody></table>";
    } else html += '<p class="msg">추천값이 생기면 원본과 비교해 보여 줘요.</p>';
  } else if (state.detail === "레시피") {
    html += renderChips(MOODS.map(function (id) { return { id: id, label: id }; }), state.browserMood);
    html += '<div class="props"><div><span class="k">출처</span><span class="v">' + esc(d.browserRecipe.credit) + "</span></div>";
    html += itemsFromValues(d.browserRecipe.values, d.browserRecipe.filter).map(function (item) {
      return '<div><span class="k">' + esc(item.label) + '</span><span class="v">' + esc(item.value) + "</span></div>";
    }).join("") + "</div>";
    html += '<button type="button" class="btn" data-act="use-recipe">이 레시피 쓰기</button>';
  } else if (state.detail === "팁") {
    html += '<p class="msg">사진 앱에서 한 장 보정 후 ··· &gt; ‘편집 내용 복사’ → 다른 사진 선택 ··· &gt; ‘편집 내용 붙여넣기’.</p>';
    html += '<div class="callout"><strong>푸른 원이 보이면</strong>사진 앱에서 완료를 누른 뒤에만 보일 수 있어요. 설정 &gt; 사진에서 ‘HDR 전체 보기’를 끄고, 블랙포인트를 세게 올리지 마세요.</div>';
  }
  html += "</div></details>";

  html += '<p class="foot">Made for 홈 화면 앱. 더찌(@deoz_zi) 레시피는 캡션에서 확인한 값입니다. 그 밖의 값은 추천 보정값이며, 자동 분석은 참고용입니다. 내 레시피는 이 기기에만 저장됩니다. 아이폰에서는 공유 버튼 → ‘홈 화면에 추가’로 설치할 수 있어요. 사진은 이 기기에서만 살펴보고 서버로 보내지 않아요.</p>';

  document.getElementById("app").innerHTML = html;

  let bar = "";
  if (state.error || d.look) {
    bar = '<div class="inner">';
    if (state.error && !result) bar += '<button type="button" class="btn btn-primary" data-act="upload">다시 올리기</button>';
    else if (state.finished) bar += '<button type="button" class="btn btn-primary" data-act="restart">다른 사진 올리기</button>';
    else bar += '<button type="button" class="btn btn-primary" data-act="finish"' + (d.look ? "" : " disabled") + ">보정 완료</button>";
    bar += "</div>";
  }
  document.getElementById("bar").innerHTML = bar;

  bindPreview();
  const mood = document.getElementById("mood");
  if (mood) {
    mood.addEventListener("input", function (e) { state.draft = e.target.value; });
    mood.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); applyMood(state.draft.trim(), (matchOurMoods(state.draft)[0] || "")); }
    });
  }
  const det = document.getElementById("details");
  if (det) det.addEventListener("toggle", function () { state.detailsOpen = det.open; });
  const sel = document.getElementById("detail");
  if (sel) sel.addEventListener("change", function () { state.detail = sel.value; state.detailsOpen = true; render(); });
}

function bindPreview() {
  const frame = document.getElementById("preview-frame");
  if (!frame) return;
  const clearHold = function () {
    if (previewHold.timer !== null) { clearTimeout(previewHold.timer); previewHold.timer = null; }
  };
  const endPeek = function () {
    clearHold();
    if (previewHold.peeking) { previewHold.peeking = false; state.previewMode = "후"; updatePreviewFilter(); }
  };
  const updatePreviewFilter = function () {
    const d = derived();
    const css = [d.previewFilter || "", d.mono ? "grayscale(1)" : ""].filter(Boolean).join(" ");
    const showAfter = state.previewMode === "후" && Boolean(css);
    const img = frame.querySelector("img");
    if (img) img.style.filter = showAfter ? css : "";
    const btnBefore = document.querySelector('[data-act="prev-before"]');
    const btnAfter = document.querySelector('[data-act="prev-after"]');
    if (btnBefore) btnBefore.classList.toggle("on", state.previewMode === "전");
    if (btnAfter) btnAfter.classList.toggle("on", state.previewMode === "후");
  };
  frame.addEventListener("pointerdown", function () {
    previewHold.didHold = false;
    clearHold();
    previewHold.timer = setTimeout(function () {
      if (state.previewMode === "후") {
        previewHold.peeking = true;
        previewHold.didHold = true;
        state.previewMode = "전";
        updatePreviewFilter();
      }
    }, 200);
  });
  frame.addEventListener("pointerup", function () {
    const held = previewHold.didHold || previewHold.peeking;
    endPeek();
    if (!held) { state.previewFull = !state.previewFull; render(); }
  });
  frame.addEventListener("pointerleave", endPeek);
  frame.addEventListener("pointercancel", endPeek);
}

document.addEventListener("click", function (e) {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  const act = t.getAttribute("data-act");
  if (act === "upload") document.getElementById("file").click();
  else if (act === "clear") clearPhoto();
  else if (act === "apply") applyMood(state.draft.trim(), matchOurMoods(state.draft)[0] || "");
  else if (act === "chip") {
    const id = t.getAttribute("data-id");
    if (id === "__more__") { state.showMore = !state.showMore; render(); return; }
    if (state.selectedChip === id) { applyMood("", ""); return; }
    if (document.getElementById("details") && document.getElementById("details").contains(t) && state.detail === "레시피") {
      state.browserMood = id; state.detailsOpen = true; render(); return;
    }
    applyMood(id, id);
  } else if (act === "del") {
    const id = t.getAttribute("data-id");
    const raw = id.indexOf("saved:") === 0 ? id.slice(6) : id;
    state.saved = state.saved.filter((row) => row.id !== raw);
    writeSaved(state.saved);
    if (state.selectedChip === id || state.moodText === id) applyMood("", "");
    else render();
  } else if (act === "pick") pickLook(t.getAttribute("data-id"));
  else if (act === "toggle") {
    const key = t.getAttribute("data-key");
    state.recDone = Object.assign({}, state.recDone, { [key]: !state.recDone[key] });
    render();
  } else if (act === "save") saveCurrent();
  else if (act === "restart") restartUpload();
  else if (act === "finish") finishRecommended();
  else if (act === "use-recipe") { applyMood(state.browserMood, ""); }
  else if (act === "prev-before") { state.previewMode = "전"; render(); }
  else if (act === "prev-after") { state.previewMode = "후"; render(); }
  else if (act === "prev-close") { state.previewFull = false; render(); }
});

document.getElementById("file").addEventListener("change", function (e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (file) handleFile(file);
});

state.saved = loadSaved();
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  });
}
