"use strict";

function createStudioEngine(canvas) {
  if (webglSupported()) {
    const web = tryWebGL(canvas);
    if (web) return web;
  }
  return createCanvas2DEngine(canvas);
}

function webglSupported() {
  const probe = document.createElement("canvas");
  probe.width = 8;
  probe.height = 8;
  let gl = null;
  try {
    gl = probe.getContext("webgl", { alpha: false, depth: false, stencil: false, antialias: false });
  } catch (e) {
    gl = null;
  }
  if (!gl || !buildProgram(gl)) return false;
  const lose = gl.getExtension("WEBGL_lose_context");
  if (lose) lose.loseContext();
  return true;
}

function tryWebGL(canvas) {
  let gl = null;
  try {
    gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
  } catch (e) {
    gl = null;
  }
  if (!gl) return null;
  const program = buildProgram(gl);
  if (!program) return null;
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1, 1, -1, -1, 1,
    -1, 1, 1, -1, 1, 1,
  ]), gl.STATIC_DRAW);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const loc = {
    pos: gl.getAttribLocation(program, "a_pos"),
    texel: gl.getUniformLocation(program, "u_texel"),
    aspect: gl.getUniformLocation(program, "u_aspect"),
    exposure: gl.getUniformLocation(program, "u_exposure"),
    brilliance: gl.getUniformLocation(program, "u_brilliance"),
    highlights: gl.getUniformLocation(program, "u_highlights"),
    shadows: gl.getUniformLocation(program, "u_shadows"),
    contrast: gl.getUniformLocation(program, "u_contrast"),
    brightness: gl.getUniformLocation(program, "u_brightness"),
    black: gl.getUniformLocation(program, "u_black"),
    saturation: gl.getUniformLocation(program, "u_saturation"),
    vibrance: gl.getUniformLocation(program, "u_vibrance"),
    warmth: gl.getUniformLocation(program, "u_warmth"),
    tint: gl.getUniformLocation(program, "u_tint"),
    sharp: gl.getUniformLocation(program, "u_sharp"),
    clarity: gl.getUniformLocation(program, "u_clarity"),
    vignette: gl.getUniformLocation(program, "u_vignette"),
    mono: gl.getUniformLocation(program, "u_mono"),
    adaptive: gl.getUniformLocation(program, "u_adaptive"),
    portrait: gl.getUniformLocation(program, "u_portrait"),
    denoise: gl.getUniformLocation(program, "u_denoise"),
  };
  gl.useProgram(program);
  gl.enableVertexAttribArray(loc.pos);
  gl.vertexAttribPointer(loc.pos, 2, gl.FLOAT, false, 0, 0);
  const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
  let source = null;

  function resize(width, height) {
    const w = Math.max(1, width | 0);
    const h = Math.max(1, height | 0);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(loc.texel, 1 / canvas.width, 1 / canvas.height);
    gl.uniform1f(loc.aspect, canvas.height / canvas.width);
  }

  function setSource(image) {
    source = image;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    resize(image.width, image.height);
  }

  function render(values, options) {
    if (!source) return;
    const mono = options && options.mono ? 1 : 0;
    const n = function (key) { return ((values && values[key]) || 0) / 100; };
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(loc.pos);
    gl.vertexAttribPointer(loc.pos, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1f(loc.exposure, n("노출"));
    gl.uniform1f(loc.brilliance, n("휘도"));
    gl.uniform1f(loc.highlights, n("하이라이트"));
    gl.uniform1f(loc.shadows, n("그림자"));
    gl.uniform1f(loc.contrast, n("대비"));
    gl.uniform1f(loc.brightness, n("밝기"));
    gl.uniform1f(loc.black, n("블랙포인트"));
    gl.uniform1f(loc.saturation, n("채도"));
    gl.uniform1f(loc.vibrance, n("생동감"));
    gl.uniform1f(loc.warmth, n("따뜻함"));
    gl.uniform1f(loc.tint, n("색조"));
    gl.uniform1f(loc.sharp, n("선명도"));
    gl.uniform1f(loc.clarity, n("명료도"));
    gl.uniform1f(loc.vignette, n("비네트"));
    gl.uniform1f(loc.mono, mono);
    gl.uniform1f(loc.adaptive, options?.adaptive ? 1 : 0);
    gl.uniform1f(loc.portrait, options?.protectSkin ? 1 : 0);
    gl.uniform1f(loc.denoise, Math.max(0, n("노이즈 감소")));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function toBlob(quality) {
    const w = canvas.width;
    const h = canvas.height;
    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");
    const image = ctx.createImageData(w, h);
    const row = w * 4;
    for (let y = 0; y < h; y += 1) {
      const src = (h - 1 - y) * row;
      image.data.set(pixels.subarray(src, src + row), y * row);
    }
    ctx.putImageData(image, 0, 0);
    return new Promise(function (resolve) {
      out.toBlob(function (blob) { resolve(blob); }, "image/jpeg", quality);
    });
  }

  function copyFrame(target) {
    const w = canvas.width;
    const h = canvas.height;
    target.width = w;
    target.height = h;
    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const ctx = target.getContext("2d");
    const image = ctx.createImageData(w, h);
    const row = w * 4;
    for (let y = 0; y < h; y += 1) {
      image.data.set(pixels.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    }
    ctx.putImageData(image, 0, 0);
  }

  return { kind: "webgl", maxTexture: maxTexture, resize: resize, setSource: setSource, render: render, toBlob: toBlob, copyFrame: copyFrame };
}

function buildProgram(gl) {
  const vs = [
    "attribute vec2 a_pos;",
    "varying vec2 v_uv;",
    "void main() {",
    "  v_uv = a_pos * 0.5 + 0.5;",
    "  gl_Position = vec4(a_pos, 0.0, 1.0);",
    "}",
  ].join("\n");
  const fs = [
    "precision mediump float;",
    "varying vec2 v_uv;",
    "uniform sampler2D u_image;",
    "uniform vec2 u_texel;",
    "uniform float u_aspect;",
    "uniform float u_exposure;",
    "uniform float u_brilliance;",
    "uniform float u_highlights;",
    "uniform float u_shadows;",
    "uniform float u_contrast;",
    "uniform float u_brightness;",
    "uniform float u_black;",
    "uniform float u_saturation;",
    "uniform float u_vibrance;",
    "uniform float u_warmth;",
    "uniform float u_tint;",
    "uniform float u_sharp;",
    "uniform float u_clarity;",
    "uniform float u_vignette;",
    "uniform float u_mono;",
    "uniform float u_adaptive;",
    "uniform float u_portrait;",
    "uniform float u_denoise;",
    "float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }",
    "vec3 toLinear(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }",
    "vec3 toSRGB(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }",
    "float skinMask(vec3 c) {",
    "  float y = luma(c);",
    "  float warm = smoothstep(0.02, 0.16, c.r - c.b);",
    "  float notGreen = smoothstep(0.0, 0.1, c.r - c.g);",
    "  float mid = smoothstep(0.12, 0.32, y) * (1.0 - smoothstep(0.72, 0.94, y));",
    "  float chroma = smoothstep(0.02, 0.16, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)));",
    "  return clamp(warm * notGreen * mid * chroma, 0.0, 1.0);",
    "}",
    "vec3 rollOff(vec3 c) {",
    "  float start = 0.78;",
    "  vec3 over = max(c - start, 0.0);",
    "  return min(c, vec3(start)) + over / (1.0 + over * 1.7);",
    "}",
    "vec3 fitGamut(vec3 c, float originalPeak) {",
    "  float peak = max(c.r, max(c.g, c.b));",
    "  if (peak > max(0.84, originalPeak)) {",
    "    float knee = clamp(originalPeak, 0.84, 0.982);",
    "    float headroom = 0.992 - knee;",
    "    float excess = peak - knee;",
    "    float compressed = knee + headroom * excess / (headroom + excess);",
    "    c *= max(originalPeak, compressed) / peak;",
    "  }",
    "  float low = min(c.r, min(c.g, c.b));",
    "  if (low < 0.0) {",
    "    float y = max(0.0, luma(c));",
    "    c = mix(vec3(y), c, y / max(y - low, 0.00001));",
    "  }",
    "  return c;",
    "}",
    "vec3 sampleAt(vec2 uv) { return texture2D(u_image, clamp(uv, 0.0, 1.0)).rgb; }",
    "void main() {",
    "  vec3 src = sampleAt(v_uv);",
    "  vec2 t = u_texel;",
    "  vec3 sharp = src;",
    "  if (u_sharp != 0.0 || u_denoise > 0.0) {",
    "    vec3 box = src;",
    "    vec3 local = src;",
    "    float mass = 1.0;",
    "    for (int oy = -1; oy <= 1; oy++) {",
    "      for (int ox = -1; ox <= 1; ox++) {",
    "        if (ox == 0 && oy == 0) continue;",
    "        vec3 neighbor = sampleAt(v_uv + vec2(float(ox),float(oy)) * t);",
    "        box += neighbor;",
    "        if (u_denoise > 0.0) {",
    "          vec3 diff = abs(neighbor - src);",
    "          float w = 1.0 - smoothstep(0.02, 0.13, max(diff.r,max(diff.g,diff.b)));",
    "          local += neighbor * w;",
    "          mass += w;",
    "        }",
    "      }",
    "    }",
    "    float amount = min(u_denoise * 1.45, 0.92) * (1.0 - smoothstep(0.22,0.72,luma(src)));",
    "    sharp = mix(src, local/mass, amount);",
    "    sharp = clamp(sharp + u_sharp * (1.55 - amount) * (sharp - box/9.0), 0.0, 1.0);",
    "  }",
    "  float clarity = 0.0;",
    "  if (u_clarity != 0.0) {",
    "  float radius = u_adaptive > 0.5 ? clamp(0.009 / min(t.x,t.y), 2.0, 32.0) : 8.0;",
    "  vec2 r = t * radius;",
    "  vec3 wide = sampleAt(v_uv + vec2(r.x, 0.0));",
    "  wide += sampleAt(v_uv + vec2(-r.x, 0.0));",
    "  wide += sampleAt(v_uv + vec2(0.0, r.y));",
    "  wide += sampleAt(v_uv + vec2(0.0, -r.y));",
    "  wide += sampleAt(v_uv + vec2(r.x, r.y));",
    "  wide += sampleAt(v_uv + vec2(-r.x, r.y));",
    "  wide += sampleAt(v_uv + vec2(r.x, -r.y));",
    "  wide += sampleAt(v_uv + vec2(-r.x, -r.y));",
    "  wide *= 0.125;",
    "  clarity = (luma(src) - luma(wide)) * u_clarity;",
    "  }",
    "  vec3 lin = toLinear(sharp);",
    "  float skin = skinMask(sharp);",
    "  float protection = 1.0 - 0.6 * u_portrait * skin;",
    "  lin.r *= 1.0 + (u_warmth * 0.42 + u_tint * 0.2) * protection;",
    "  lin.b *= 1.0 - (u_warmth * 0.4 + u_tint * 0.28) * protection;",
    "  lin.g *= 1.0 - u_tint * 0.1 * protection;",
    "  lin = max(lin, 0.0);",
    "  lin *= exp2(u_exposure * 1.55);",
    "  float y1 = luma(lin);",
    "  float sh1 = (1.0 - smoothstep(0.03, 0.55, y1));",
    "  float hi1 = smoothstep(0.38, 0.9, y1);",
    "  lin *= exp2(u_brilliance * 0.7 * sh1);",
    "  lin *= exp2(-u_brilliance * 0.38 * hi1);",
    "  float y2 = luma(max(lin, 0.0));",
    "  float sh2 = (1.0 - smoothstep(0.04, 0.5, y2));",
    "  float hi2 = smoothstep(0.42, 0.94, y2) * (1.0 - 0.5 * skin);",
    "  lin *= exp2(u_shadows * 1.15 * sh2);",
    "  lin *= exp2(u_highlights * 1.2 * hi2);",
    "  if (u_black >= 0.0) {",
    "    float b = u_black * 0.22;",
    "    lin = max(lin - vec3(b), 0.0) / max(1.0 - b, 0.001);",
    "  } else {",
    "    float b = -u_black * 0.18;",
    "    lin = lin * (1.0 - b) + vec3(b);",
    "  }",
    "  vec3 c = toSRGB(max(lin, 0.0));",
    "  c = (c - 0.5) * (1.0 + u_contrast * 0.9) + 0.5;",
    "  float y3 = luma(clamp(c, 0.0, 1.0));",
    "  float midW = 1.0 - smoothstep(0.2, 1.0, y3) * 0.25;",
    "  c += u_brightness * 0.34 * midW;",
    "  if (u_adaptive < 0.5) c = rollOff(max(c, 0.0));",
    "  float y4 = luma(c);",
    "  float sat = clamp(1.0 + u_saturation * 1.15 * protection, 0.0, 2.4);",
    "  c = mix(vec3(y4), c, sat);",
    "  float maxc = max(c.r, max(c.g, c.b));",
    "  float minc = min(c.r, min(c.g, c.b));",
    "  float chroma = maxc <= 0.0001 ? 0.0 : (maxc - minc) / maxc;",
    "  float vib = u_vibrance * (1.0 - chroma) * (1.0 - 0.7 * skin);",
    "  c = mix(vec3(luma(c)), c, clamp(1.0 + vib * 1.25, 0.0, 2.2));",
    "  c += vec3(clarity * 1.15);",
    "  c = u_adaptive > 0.5 ? fitGamut(c, max(src.r, max(src.g, src.b))) : rollOff(max(c, 0.0));",
    "  if (u_mono > 0.5) c = vec3(luma(c));",
    "  vec2 p = (v_uv - 0.5) * vec2(1.0, u_aspect);",
    "  float vig = smoothstep(0.32, 0.92, length(p));",
    "  c *= 1.0 - u_vignette * 0.78 * vig;",
    "  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);",
    "}",
  ].join("\n");
  const vert = compile(gl, gl.VERTEX_SHADER, vs);
  const frag = compile(gl, gl.FRAGMENT_SHADER, fs);
  if (!vert || !frag) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.bindAttribLocation(program, 0, "a_pos");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    studioEngineError = gl.getProgramInfoLog(program) || "link";
    return null;
  }
  return program;
}

let studioEngineError = "";

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    studioEngineError = gl.getShaderInfoLog(shader) || "shader";
    return null;
  }
  return shader;
}

function createCanvas2DEngine(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let pixels = null;
  let width = 1;
  let height = 1;
  function resize(w, h) {
    width = Math.max(1, w | 0);
    height = Math.max(1, h | 0);
    canvas.width = width;
    canvas.height = height;
  }
  function setSource(image) {
    resize(image.width, image.height);
    ctx.drawImage(image, 0, 0, width, height);
    pixels = ctx.getImageData(0, 0, width, height).data;
  }
  function render(values, options) {
    if (!pixels) return;
    const mono = Boolean(options?.mono);
    const adaptive = Boolean(options?.adaptive);
    const portrait = Boolean(options?.protectSkin);
    const out = ctx.createImageData(width, height);
    const dst = out.data;
    const src = pixels;
    const n = function (key) { return ((values && values[key]) || 0) / 100; };
    const exposure = n("노출");
    const brilliance = n("휘도");
    const highlights = n("하이라이트");
    const shadows = n("그림자");
    const contrast = n("대비");
    const brightness = n("밝기");
    const black = n("블랙포인트");
    const saturation = n("채도");
    const vibrance = n("생동감");
    const warmth = n("따뜻함");
    const tint = n("색조");
    const sharp = n("선명도");
    const clarity = n("명료도");
    const vignette = n("비네트");
    const denoise = Math.min(0.92, Math.max(0, n("노이즈 감소")) * 1.45);
    const radius = adaptive ? Math.round(Math.max(2, Math.min(32, Math.max(width, height) * 0.009))) : 8;
    const grade = { exposure, brilliance, highlights, shadows, contrast, brightness, black,
      saturation, vibrance, warmth, tint, mono: mono && !adaptive, adaptive, portrait };
    const aspect = height / width;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        let r = src[i] / 255;
        let g = src[i + 1] / 255;
        let b = src[i + 2] / 255;
        const baseline = luma(r, g, b);
        const originalPeak = Math.max(r, g, b);
        const amount = denoise * (1 - smoothstep(0.22, 0.72, baseline));
        if (sharp !== 0 || amount > 0) {
          const base = [r, g, b];
          const blur = neighborAverage(src, width, height, x, y, 1);
          const smooth = amount > 0 ? neighborAverage(src, width, height, x, y, 1, base) : base;
          const channels = base.map((channel, c) => {
            const mixed = channel + (smooth[c] - channel) * amount;
            return clamp01(mixed + sharp * (1.55 - amount) * (mixed - blur[c]));
          });
          [r, g, b] = channels;
        }
        let cl = 0;
        if (clarity !== 0) {
          const wide = neighborAverage(src, width, height, x, y, radius, null, adaptive);
          cl = ((adaptive ? baseline : luma(r, g, b)) - luma(...wide)) * clarity;
        }
        const graded = gradePixel(r, g, b, grade);
        r = graded[0] + cl * 1.15;
        g = graded[1] + cl * 1.15;
        b = graded[2] + cl * 1.15;
        if (adaptive) {
          [r, g, b] = fitGamut(r, g, b, originalPeak);
          if (mono) r = g = b = luma(r, g, b);
        }
        const pixelOffset = adaptive ? 0.5 : 0;
        const px = ((x + pixelOffset) / width - 0.5);
        const py = ((y + pixelOffset) / height - 0.5) * aspect;
        const vig = smoothstep(0.32, 0.92, Math.sqrt(px * px + py * py));
        const vm = 1 - vignette * 0.78 * vig;
        dst[i] = Math.round(clamp01(r * vm) * 255);
        dst[i + 1] = Math.round(clamp01(g * vm) * 255);
        dst[i + 2] = Math.round(clamp01(b * vm) * 255);
        dst[i + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
  }
  function toBlob(quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) { resolve(blob); }, "image/jpeg", quality);
    });
  }
  function copyFrame(target) {
    target.width = canvas.width;
    target.height = canvas.height;
    target.getContext("2d").drawImage(canvas, 0, 0);
  }

  return { kind: "2d", maxTexture: 4096, resize: resize, setSource: setSource, render: render, toBlob: toBlob, copyFrame: copyFrame };
}

function neighborAverage(src, width, height, x, y, radius, center, skipCenter) {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let oy = -1; oy <= 1; oy += 1) {
    for (let ox = -1; ox <= 1; ox += 1) {
      if (skipCenter && ox === 0 && oy === 0) continue;
      const sx = Math.max(0, Math.min(width - 1, x + ox * radius));
      const sy = Math.max(0, Math.min(height - 1, y + oy * radius));
      const i = (sy * width + sx) * 4;
      const diff = center ? Math.max(Math.abs(src[i] / 255 - center[0]),
        Math.abs(src[i + 1] / 255 - center[1]), Math.abs(src[i + 2] / 255 - center[2])) : 0;
      const weight = center ? 1 - smoothstep(0.02, 0.13, diff) : 1;
      r += src[i] * weight;
      g += src[i + 1] * weight;
      b += src[i + 2] * weight;
      count += weight;
    }
  }
  return [r / count / 255, g / count / 255, b / count / 255];
}

function gradePixel(r, g, b, u) {
  const skin = skinAmount(r, g, b);
  let lr = Math.pow(Math.max(r, 0), 2.2);
  let lg = Math.pow(Math.max(g, 0), 2.2);
  let lb = Math.pow(Math.max(b, 0), 2.2);
  const protection = 1 - (u.portrait ? 0.6 * skin : 0);
  lr *= 1 + (u.warmth * 0.42 + u.tint * 0.2) * protection;
  lb *= 1 - (u.warmth * 0.4 + u.tint * 0.28) * protection;
  lg *= 1 - u.tint * 0.1 * protection;
  lr = Math.max(lr, 0);
  lg = Math.max(lg, 0);
  lb = Math.max(lb, 0);
  const ev = Math.pow(2, u.exposure * 1.55);
  lr *= ev;
  lg *= ev;
  lb *= ev;
  let y = luma(lr, lg, lb);
  let sh = smoothstep(0.55, 0.03, y);
  let hi = smoothstep(0.38, 0.9, y);
  let gain = Math.pow(2, u.brilliance * 0.7 * sh) * Math.pow(2, -u.brilliance * 0.38 * hi);
  lr *= gain;
  lg *= gain;
  lb *= gain;
  y = luma(Math.max(lr, 0), Math.max(lg, 0), Math.max(lb, 0));
  sh = smoothstep(0.5, 0.04, y);
  hi = smoothstep(0.42, 0.94, y) * (1 - 0.5 * skin);
  gain = Math.pow(2, u.shadows * 1.15 * sh) * Math.pow(2, u.highlights * 1.2 * hi);
  lr *= gain;
  lg *= gain;
  lb *= gain;
  if (u.black >= 0) {
    const bp = u.black * 0.22;
    const div = Math.max(1 - bp, 0.001);
    lr = Math.max(lr - bp, 0) / div;
    lg = Math.max(lg - bp, 0) / div;
    lb = Math.max(lb - bp, 0) / div;
  } else {
    const bp = -u.black * 0.18;
    lr = lr * (1 - bp) + bp;
    lg = lg * (1 - bp) + bp;
    lb = lb * (1 - bp) + bp;
  }
  let cr = Math.pow(Math.max(lr, 0), 1 / 2.2);
  let cg = Math.pow(Math.max(lg, 0), 1 / 2.2);
  let cb = Math.pow(Math.max(lb, 0), 1 / 2.2);
  const contrast = 1 + u.contrast * 0.9;
  cr = (cr - 0.5) * contrast + 0.5;
  cg = (cg - 0.5) * contrast + 0.5;
  cb = (cb - 0.5) * contrast + 0.5;
  const y3 = luma(clamp01(cr), clamp01(cg), clamp01(cb));
  const midW = 1 - smoothstep(0.2, 1, y3) * 0.25;
  const add = u.brightness * 0.34 * midW;
  cr += add;
  cg += add;
  cb += add;
  if (!u.adaptive) [cr, cg, cb] = rollOff(Math.max(cr, 0), Math.max(cg, 0), Math.max(cb, 0));
  const y4 = luma(cr, cg, cb);
  const sat = Math.max(0, Math.min(2.4, 1 + u.saturation * 1.15 * protection));
  cr = y4 + (cr - y4) * sat;
  cg = y4 + (cg - y4) * sat;
  cb = y4 + (cb - y4) * sat;
  const maxc = Math.max(cr, cg, cb);
  const minc = Math.min(cr, cg, cb);
  const chroma = maxc <= 0.0001 ? 0 : (maxc - minc) / maxc;
  const vib = u.vibrance * (1 - chroma) * (1 - 0.7 * skin);
  const mix = Math.max(0, Math.min(2.2, 1 + vib * 1.25));
  const y5 = luma(cr, cg, cb);
  cr = y5 + (cr - y5) * mix;
  cg = y5 + (cg - y5) * mix;
  cb = y5 + (cb - y5) * mix;
  if (u.mono) {
    const y6 = luma(cr, cg, cb);
    return [y6, y6, y6];
  }
  return [cr, cg, cb];
}

function fitGamut(r, g, b, originalPeak) {
  const peak = Math.max(r, g, b);
  if (peak > Math.max(0.84, originalPeak)) {
    const knee = Math.max(0.84, Math.min(0.982, originalPeak));
    const headroom = 0.992 - knee;
    const excess = peak - knee;
    const compressed = knee + headroom * excess / (headroom + excess);
    const gain = Math.max(originalPeak, compressed) / peak;
    r *= gain;
    g *= gain;
    b *= gain;
  }
  const low = Math.min(r, g, b);
  if (low >= 0) return [r, g, b];
  const y = Math.max(0, luma(r, g, b));
  const chroma = y / Math.max(y - low, 0.00001);
  return [y + (r - y) * chroma, y + (g - y) * chroma, y + (b - y) * chroma];
}

function rollOff(r, g, b) {
  return [shoulder(r), shoulder(g), shoulder(b)];
}
function shoulder(c) {
  const start = 0.78;
  const over = Math.max(c - start, 0);
  return Math.min(c, start) + over / (1 + over * 1.7);
}
function luma(r, g, b) { return r * 0.2126 + g * 0.7152 + b * 0.0722; }
function clamp01(n) { return n < 0 ? 0 : n > 1 ? 1 : n; }
function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
function skinAmount(r, g, b) {
  const y = luma(r, g, b);
  const warm = smoothstep(0.02, 0.16, r - b);
  const notGreen = smoothstep(0, 0.1, r - g);
  const mid = smoothstep(0.12, 0.32, y) * (1 - smoothstep(0.72, 0.94, y));
  const chroma = smoothstep(0.02, 0.16, Math.max(r, g, b) - Math.min(r, g, b));
  return Math.max(0, Math.min(1, warm * notGreen * mid * chroma));
}
