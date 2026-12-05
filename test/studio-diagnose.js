"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const context = {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "studio", "diagnose.js"), "utf8"), context, { filename: "diagnose.js" });

const { diagnosePixels, diagnoseDownscale, recommendCandidates } = context;
let failed = 0;
function check(name, cond) {
  if (cond) console.log("ok  " + name);
  else { failed += 1; console.error("FAIL " + name); }
}

function solid(w, h, rgb, paint) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const c = paint ? paint(x, y, w, h) : rgb;
      const i = (y * w + x) * 4;
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = 255;
    }
  }
  return diagnosePixels(w, h, data);
}

function families(diag, counts) {
  return recommendCandidates(diag, counts || {}).map(function (c) { return c.family; });
}
function byFamily(diag, family) {
  return recommendCandidates(diag, {}).filter(function (c) { return c.family === family; })[0];
}

const sunset = solid(80, 80, null, function (x, y, w, h) {
  if (y < h * 0.45) return [255, 150, 50];
  return [90, 40, 30];
});
const night = solid(80, 80, null, function (x, y) {
  if ((x * 13 + y * 7) % 47 === 0) return [255, 240, 210];
  return [8, 10, 18];
});
const backlit = solid(80, 80, null, function (x, y, w, h) {
  if (y < h * 0.32) return [245, 248, 255];
  return [28, 26, 24];
});
const skin = solid(64, 64, [210, 160, 130]);
const flat = solid(64, 64, [150, 152, 148]);

check("sunset has 노을 하늘", sunset.labels.indexOf("노을 하늘") >= 0);
check("sunset is not night", !sunset.night);
check("sunset recommends 노을", families(sunset).indexOf("노을") >= 0);
check("sunset does not lead with 야경", families(sunset)[1] !== "야경");

check("night has 야간", night.labels.indexOf("야간") >= 0);
const nightBig = (function () {
  const w = 320, h = 200;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const lamp = (x * 13 + y * 7) % 47 === 0;
      data[i] = lamp ? 255 : 8;
      data[i + 1] = lamp ? 240 : 10;
      data[i + 2] = lamp ? 210 : 18;
      data[i + 3] = 255;
    }
  }
  return diagnoseDownscale(w, h, data);
})();
check("downscale keeps night lamps", nightBig.labels.indexOf("야간") >= 0 && recommendCandidates(nightBig, {}).some(function (c) { return c.family === "야경"; }));
check("night recommends 야경", families(night).indexOf("야경") >= 0);
check("night skips 청량", families(night).indexOf("청량") < 0);
check("night neutral does not blast exposure", Math.abs(byFamily(night, "뉴트럴").values["노출"]) <= 8);

check("backlight has 역광", backlit.labels.indexOf("역광") >= 0);
check("backlight mentions clipped highlights", backlit.labels.indexOf("하이라이트 날아감") >= 0);
check("backlight pulls highlights harder than flat", byFamily(backlit, "뉴트럴").values["하이라이트"] < byFamily(flat, "뉴트럴").values["하이라이트"]);

check("skin has 인물", skin.labels.indexOf("인물") >= 0);
check("skin is not a sunset sky", skin.labels.indexOf("노을 하늘") < 0);
check("skin recommends 인물", families(skin).indexOf("인물") >= 0);
check("skin look is gentler than food vibrance", (byFamily(skin, "인물").values["생동감"] || 0) < 20);

check("flat has 대비 낮음", flat.labels.indexOf("대비 낮음") >= 0);
check("flat neutral adds contrast", byFamily(flat, "뉴트럴").values["대비"] > 0);
check("film contrast stays negative", byFamily(flat, "필름").values["대비"] < 0);
check("film warmth stays in range", byFamily(sunset, "필름").values["따뜻함"] >= 10 && byFamily(sunset, "필름").values["따뜻함"] <= 25);

const neutralFirst = families(sunset)[0] === "뉴트럴";
check("neutral is first", neutralFirst);
const preferred = recommendCandidates(night, { 필름: 9 });
const order = preferred.map(function (c) { return c.family; }).slice(1);
check("preference lifts 필름", order[0] === "필름");

const counts = [sunset, night, backlit, skin, flat].map(function (d) { return recommendCandidates(d, {}).length; });
check("3 to 5 candidates", counts.every(function (n) { return n >= 3 && n <= 5; }));
check("sets differ", families(sunset).join() !== families(night).join() && families(skin).join() !== families(flat).join());

const valuesOk = recommendCandidates(backlit, {}).every(function (c) {
  return Object.keys(c.values).every(function (key) { return c.values[key] >= -100 && c.values[key] <= 100; });
});
check("values clamped", valuesOk);

if (failed) {
  console.error(failed + " failed");
  console.error(JSON.stringify({
    sunset: sunset.labels, night: night.labels, backlit: backlit.labels, skin: skin.labels, flat: flat.labels,
    fam: { sunset: families(sunset), night: families(night), backlit: families(backlit), skin: families(skin), flat: families(flat) },
  }, null, 2));
  process.exit(1);
}
console.log("all passed");
