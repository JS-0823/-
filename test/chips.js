"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const listeners = [];
const elements = {};
function makeEl(id) {
  return {
    id,
    innerHTML: "",
    value: "",
    style: {},
    classList: { toggle() {} },
    addEventListener() {},
    querySelector() { return null; },
    contains() { return false; },
  };
}
for (const id of ["app", "bar", "file"]) elements[id] = makeEl(id);

const store = {};
const context = {
  console,
  setTimeout,
  clearTimeout,
  URL,
  localStorage: {
    getItem(key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
    setItem(key, value) { store[key] = String(value); },
  },
  navigator: {},
  document: {
    getElementById(id) { return elements[id] || null; },
    addEventListener(type, fn) { if (type === "click") listeners.push(fn); },
    querySelector() { return null; },
  },
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8"), context, { filename: "app.js" });

const { resolveLook, scorePreset, vibeLine, cssFilterFromValues } = context;
let failed = 0;
function check(name, cond) {
  if (cond) console.log("ok  " + name);
  else { failed += 1; console.error("FAIL " + name); }
}

function click(act, id) {
  const target = {
    getAttribute(name) {
      if (name === "data-act") return act;
      if (name === "data-id") return id;
      if (name === "data-key") return id;
      return null;
    },
    closest() { return target; },
  };
  for (const fn of listeners) fn({ target, preventDefault() {} });
}

function html() { return elements.app.innerHTML; }
function chipIds() {
  return [...html().matchAll(/data-act="chip" data-id="([^"]+)"/g)].map((m) => m[1]);
}

const anime = resolveLook("애니 작화", null, []);
check("애니 작화 resolves to its preset", anime && anime.look && anime.look.id === "애니 작화" && anime.look.credit === "추천 보정값" && anime.look.kind === "preset");
check("애니 작화 is not the deoz recipe", anime && anime.look.filter === "선명하게" && anime.look.values["밝기"] === 30 && anime.look.values["색조"] === -40);

const expected = {
  노출: 12, 휘도: 18, 하이라이트: -48, 그림자: 55, 대비: -34, 밝기: 30, 블랙포인트: 8,
  채도: 10, 생동감: 45, 따뜻함: -26, 색조: -40, 선명도: 20, 명료도: 18,
};
check("애니 작화 slider values", anime && JSON.stringify(anime.look.values) === JSON.stringify(expected));

const neutral = cssFilterFromValues({});
const preview = cssFilterFromValues(anime.look.values);
check("preview filter changes", preview !== neutral && /brightness\(1\.[12]/.test(preview) && /hue-rotate\(-1[0-9]/.test(preview));
check("vibe line", vibeLine(anime.look) === "맑고 선명한 작화");

const day = { isNight: false, temp: -0.08, cyanDom: 0.12, sat: 0.42, mean: 0.64, isBacklight: false, backlight: 0.04, range: 0.45, blueDom: 0.1, top: 0.72, bottom: 0.4 };
const night = Object.assign({}, day, { isNight: true, mean: 0.18, top: 0.16, bottom: 0.12, p95: 0.3 });
check("score favors daytime sky over night", scorePreset("애니 작화", day) > scorePreset("애니 작화", night) + 20);

const deoz = resolveLook("애니 느낌", null, []);
check("exact 애니 느낌 stays the deoz recipe", deoz && deoz.look.id === "애니 느낌" && deoz.look.credit === "더찌" && deoz.look.kind === "deoz");

check("unknown text does not invent a look", resolveLook("애니메이션 작화", null, []) === null && resolveLook("asdf", null, []) === null);

check("initial screen has no mood field or apply button", !html().includes('id="mood"') && !html().includes('data-act="apply"') && html().includes("더보기"));
check("more chips hidden until expanded", !chipIds().includes("애니 작화") && chipIds().includes("필름"));

click("chip", "__more__");
const ids = chipIds().filter((id) => id !== "__more__" && id.indexOf("saved:") !== 0);
check("애니 작화 chip is listed", ids.includes("애니 작화") && html().includes("접기"));
let chipsOk = ids.length >= 27;
for (const id of ids) {
  const resolved = resolveLook(id, null, []);
  if (!resolved || resolved.look.id !== id) chipsOk = false;
}
check("every visible chip resolves to itself (" + ids.length + ")", chipsOk);

click("chip", "애니 작화");
check("selecting the chip renders the recipe", html().includes("<h2>애니 작화</h2>") && html().includes("밝기") && html().includes("+30") && html().includes("색조") && html().includes("-40") && html().includes("선명하게"));
check("reason is shown", html().includes("작화처럼 맑게"));
check("selected chip is marked on", html().includes('data-id="애니 작화"') && /chip on/.test(html()));

click("save");
check("saved recipe chip appears", html().includes("⭐") && html().includes("내 애니 작화"));
const savedId = (html().match(/data-id="(saved:[^"]+)"/) || [])[1];
const saved = savedId && resolveLook(savedId, null, JSON.parse(store["iphone-photo-looks-v1"]));
check("saved chip resolves", Boolean(saved && saved.look.kind === "saved" && saved.look.values["밝기"] === 30));

click("chip", "애니 작화");
check("tapping the chip again clears the recipe", !html().includes("<h2>애니 작화</h2>"));

click("chip", "필름");
const film = resolveLook("필름", null, []);
check("필름 chip still resolves", film && film.look.id === "필름" && html().includes("<h2>필름</h2>"));

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
