/*
 * 和文タイプスケールの計算部分。DOMに依存しない純粋関数だけを置く。
 * ブラウザでは window.WTS、Node では module.exports から使う。
 */
(function (root) {
  'use strict';

  var STEP_NAMES = {
    '-2': 'xs', '-1': 'sm', '0': 'base', '1': 'lg', '2': 'xl',
    '3': '2xl', '4': '3xl', '5': '4xl', '6': '5xl', '7': '6xl'
  };

  var DEFAULTS = {
    minVw: 360,
    maxVw: 1280,
    minBase: 15,
    maxBase: 17,
    minRatio: 1.15,
    maxRatio: 1.25,
    stepsUp: 5,
    stepsDown: 1,
    bodyLh: 1.8,
    headLh: 1.3,
    bodyLs: 0.04,
    headLs: 0.02,
    measure: 35,
    rootPx: 16,
    palt: true,
    autoPhrase: true
  };

  var LIMITS = {
    minVw: [240, 1200], maxVw: [480, 2560],
    minBase: [10, 28], maxBase: [10, 32],
    minRatio: [1, 1.618], maxRatio: [1, 1.618],
    stepsUp: [1, 7], stepsDown: [0, 2],
    bodyLh: [1.2, 2.4], headLh: [1, 2],
    bodyLs: [-0.05, 0.2], headLs: [-0.05, 0.2],
    measure: [15, 60], rootPx: [10, 24]
  };

  function round(n, d) {
    var p = Math.pow(10, d);
    return Math.round(n * p) / p;
  }

  // 末尾の0を落とした数値文字列。-0 は 0 にする。
  function num(n, d) {
    var r = round(n, d === undefined ? 4 : d);
    if (Object.is(r, -0)) r = 0;
    return String(r);
  }

  function clampNum(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function normalize(input) {
    var s = {};
    Object.keys(DEFAULTS).forEach(function (k) {
      var v = input && input[k] !== undefined ? input[k] : DEFAULTS[k];
      if (typeof DEFAULTS[k] === 'boolean') {
        s[k] = v === true || v === 'true' || v === '1' || v === 1;
        return;
      }
      v = Number(v);
      if (!isFinite(v)) v = DEFAULTS[k];
      var lim = LIMITS[k];
      if (lim) v = clampNum(v, lim[0], lim[1]);
      if (k === 'stepsUp' || k === 'stepsDown') v = Math.round(v);
      s[k] = v;
    });
    if (s.maxVw <= s.minVw) s.maxVw = s.minVw + 1;
    return s;
  }

  // 2点 (minVw, a) と (maxVw, b) を結ぶ直線を CSS の clamp() にする。
  function fluid(a, b, minVw, maxVw, rootPx) {
    var slope = (b - a) / (maxVw - minVw);
    var intercept = a - slope * minVw;
    var lo = Math.min(a, b), hi = Math.max(a, b);
    var loRem = num(lo / rootPx), hiRem = num(hi / rootPx);
    if (Math.abs(b - a) < 1e-9) {
      return { css: loRem + 'rem', slope: 0, intercept: a, min: lo, max: hi };
    }
    var vw = num(slope * 100, 4);
    var icpt = num(intercept / rootPx, 4);
    var middle = icpt === '0' ? vw + 'vw' : icpt + 'rem + ' + vw + 'vw';
    if (icpt !== '0' && slope < 0) middle = icpt + 'rem - ' + num(-slope * 100, 4) + 'vw';
    return {
      css: 'clamp(' + loRem + 'rem, ' + middle + ', ' + hiRem + 'rem)',
      slope: slope, intercept: intercept, min: lo, max: hi
    };
  }

  // ビューポート幅 w のときの実寸 px。
  function sizeAt(step, w) {
    return clampNum(step.fluid.intercept + step.fluid.slope * w, step.fluid.min, step.fluid.max);
  }

  function lineHeightFor(i, s) {
    if (i <= 0 || s.stepsUp <= 0) return s.bodyLh;
    var t = i / s.stepsUp;
    return round(s.bodyLh + (s.headLh - s.bodyLh) * t, 2);
  }

  function build(input) {
    var s = normalize(input);
    var steps = [];
    for (var i = s.stepsUp; i >= -s.stepsDown; i--) {
      var a = s.minBase * Math.pow(s.minRatio, i);
      var b = s.maxBase * Math.pow(s.maxRatio, i);
      steps.push({
        index: i,
        name: STEP_NAMES[String(i)],
        minPx: a,
        maxPx: b,
        fluid: fluid(a, b, s.minVw, s.maxVw, s.rootPx),
        lh: lineHeightFor(i, s),
        ls: i > 0 ? s.headLs : s.bodyLs
      });
    }
    return { settings: s, steps: steps };
  }

  // 全角 n 字ぶんの行長。字間を足した1字幅 × n。
  function measureEm(s) {
    return round(s.measure * (1 + s.bodyLs), 2);
  }

  // 本文の1行に入る全角字数。containerPx は本文ボックスの幅。
  function charsPerLine(containerPx, fontPx, ls) {
    return Math.floor(containerPx / (fontPx * (1 + ls)));
  }

  // WCAG 1.4.4: 最大サイズが最小の2.5倍を超えると、ズーム200%で文字が
  // 2倍にならない場合がある（vw 成分が拡大されないため）。
  function zoomRisk(step) {
    return step.maxPx / step.minPx > 2.5;
  }

  // h1 が最大段、以降1段ずつ下げる。h6 か段1で止まる。
  function headingMap(r) {
    var map = [];
    var up = r.steps.filter(function (st) { return st.index > 0; });
    for (var h = 0; h < up.length && h < 6; h++) map.push({ tag: 'h' + (h + 1), step: up[h] });
    return map;
  }

  function base(r) {
    return r.steps.filter(function (st) { return st.index === 0; })[0];
  }

  function cssOutput(r) {
    var s = r.settings;
    var L = [];
    L.push('/* 和文タイプスケール  ' + s.minVw + 'px → ' + s.maxVw + 'px  /  本文 ' +
      num(s.minBase, 2) + 'px → ' + num(s.maxBase, 2) + 'px  /  比率 ' +
      num(s.minRatio, 3) + ' → ' + num(s.maxRatio, 3) + ' */');
    L.push(':root {');
    r.steps.forEach(function (st) {
      L.push('  --text-' + st.name + ': ' + st.fluid.css + ';');
    });
    L.push('');
    r.steps.forEach(function (st) {
      L.push('  --leading-' + st.name + ': ' + num(st.lh, 2) + ';');
    });
    L.push('  --tracking-body: ' + num(s.bodyLs, 3) + 'em;');
    L.push('  --tracking-heading: ' + num(s.headLs, 3) + 'em;');
    L.push('  --measure: ' + measureEm(s) + 'em; /* 全角' + s.measure + '字 */');
    L.push('}');
    L.push('');
    L.push('body {');
    L.push('  font-size: var(--text-base);');
    L.push('  line-height: var(--leading-base);');
    L.push('  letter-spacing: var(--tracking-body);');
    L.push('  line-break: strict;');
    L.push('}');
    headingMap(r).forEach(function (h) {
      L.push('');
      L.push(h.tag + ' {');
      L.push('  font-size: var(--text-' + h.step.name + ');');
      L.push('  line-height: var(--leading-' + h.step.name + ');');
      L.push('  letter-spacing: var(--tracking-heading);');
      if (s.palt) L.push('  font-feature-settings: "palt";');
      if (s.autoPhrase) L.push('  word-break: auto-phrase;');
      L.push('}');
    });
    L.push('');
    L.push('.prose {');
    L.push('  max-width: var(--measure);');
    L.push('}');
    return L.join('\n');
  }

  function tailwindOutput(r) {
    var s = r.settings;
    var L = [];
    L.push('/* Tailwind CSS v4: app.css に追記 */');
    L.push('@theme {');
    r.steps.forEach(function (st) {
      L.push('  --text-' + st.name + ': ' + st.fluid.css + ';');
      L.push('  --text-' + st.name + '--line-height: ' + num(st.lh, 2) + ';');
      L.push('  --text-' + st.name + '--letter-spacing: ' + num(st.ls, 3) + 'em;');
    });
    L.push('}');
    L.push('');
    L.push('@utility prose-ja {');
    L.push('  max-width: ' + measureEm(s) + 'em;');
    L.push('  line-break: strict;');
    L.push('}');
    return L.join('\n');
  }

  var KEYS = Object.keys(DEFAULTS);
  var SHORT = {
    minVw: 'vw0', maxVw: 'vw1', minBase: 'b0', maxBase: 'b1', minRatio: 'r0', maxRatio: 'r1',
    stepsUp: 'up', stepsDown: 'dn', bodyLh: 'lh', headLh: 'hlh', bodyLs: 'ls', headLs: 'hls',
    measure: 'm', rootPx: 'rp', palt: 'palt', autoPhrase: 'ap'
  };

  function toQuery(s) {
    var p = [];
    KEYS.forEach(function (k) {
      if (s[k] === DEFAULTS[k]) return;
      var v = typeof s[k] === 'boolean' ? (s[k] ? '1' : '0') : num(s[k], 4);
      p.push(SHORT[k] + '=' + v);
    });
    return p.join('&');
  }

  function fromQuery(q) {
    var out = {};
    var rev = {};
    KEYS.forEach(function (k) { rev[SHORT[k]] = k; });
    String(q || '').replace(/^[#?]/, '').split('&').forEach(function (pair) {
      if (!pair) return;
      var kv = pair.split('=');
      var k = rev[decodeURIComponent(kv[0])];
      if (k) out[k] = decodeURIComponent(kv[1] || '');
    });
    return normalize(out);
  }

  var api = {
    DEFAULTS: DEFAULTS, LIMITS: LIMITS, normalize: normalize, fluid: fluid, build: build,
    sizeAt: sizeAt, measureEm: measureEm, charsPerLine: charsPerLine, zoomRisk: zoomRisk,
    headingMap: headingMap, base: base, cssOutput: cssOutput, tailwindOutput: tailwindOutput,
    toQuery: toQuery, fromQuery: fromQuery, num: num
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WTS = api;
})(this);
