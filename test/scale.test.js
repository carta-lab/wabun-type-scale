const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../scale.js');

test('clamp() は両端のビューポートで指定した px になる', () => {
  const r = W.build({});
  for (const st of r.steps) {
    assert.ok(Math.abs(W.sizeAt(st, 360) - st.minPx) < 1e-6, st.name + ' @360');
    assert.ok(Math.abs(W.sizeAt(st, 1280) - st.maxPx) < 1e-6, st.name + ' @1280');
    assert.ok(Math.abs(W.sizeAt(st, 200) - st.minPx) < 1e-6, st.name + ' 下限で止まる');
    assert.ok(Math.abs(W.sizeAt(st, 3000) - st.maxPx) < 1e-6, st.name + ' 上限で止まる');
  }
});

test('既定値の本文は 15px → 17px', () => {
  const b = W.base(W.build({}));
  assert.equal(b.fluid.css, 'clamp(0.9375rem, 0.8886rem + 0.2174vw, 1.0625rem)');
});

test('CSS の式を自前で評価すると実寸と一致する', () => {
  const r = W.build({ minBase: 14, maxBase: 18, minRatio: 1.15, maxRatio: 1.333 });
  for (const st of r.steps) {
    const m = st.fluid.css.match(/clamp\(([\d.]+)rem, ([-\d.]+)rem ([+-]) ([\d.]+)vw, ([\d.]+)rem\)/);
    assert.ok(m, st.fluid.css);
    const w = 800;
    const v = Number(m[2]) * 16 + (m[3] === '+' ? 1 : -1) * Number(m[4]) * w / 100;
    const css = Math.min(Number(m[5]) * 16, Math.max(Number(m[1]) * 16, v));
    assert.ok(Math.abs(css - W.sizeAt(st, w)) < 0.05, st.name + ': ' + css + ' vs ' + W.sizeAt(st, w));
  }
});

test('大きい画面で小さくなる段も clamp の最小・最大が正しい順になる', () => {
  const f = W.fluid(20, 16, 360, 1280, 16);
  assert.match(f.css, /^clamp\(1rem, [\d.]+rem - [\d.]+vw, 1\.25rem\)$/);
});

test('同じサイズなら clamp を使わず固定値', () => {
  assert.equal(W.fluid(16, 16, 360, 1280, 16).css, '1rem');
});

test('行間は本文から見出しへ段階的に詰まる', () => {
  const r = W.build({ bodyLh: 1.8, headLh: 1.3, stepsUp: 5 });
  const lhs = r.steps.map((s) => s.lh);
  assert.equal(lhs[0], 1.3);
  assert.equal(r.steps.find((s) => s.index === 0).lh, 1.8);
  for (let i = 1; i < lhs.length; i++) assert.ok(lhs[i] >= lhs[i - 1]);
});

test('行長は字間込みで全角字数を em にする', () => {
  assert.equal(W.measureEm(W.normalize({ measure: 35, bodyLs: 0.04 })), 36.4);
  assert.equal(W.measureEm(W.normalize({ measure: 40, bodyLs: 0 })), 40);
});

test('1行の字数', () => {
  assert.equal(W.charsPerLine(320, 16, 0), 20);
  assert.equal(W.charsPerLine(320, 16, 0.04), 19);
});

test('見出しは h1 が最大段で、本文段は含めない', () => {
  const map = W.headingMap(W.build({ stepsUp: 3 }));
  assert.deepEqual(map.map((h) => h.tag + ':' + h.step.name), ['h1:2xl', 'h2:xl', 'h3:lg']);
});

test('範囲外や不正な入力は丸める', () => {
  const s = W.normalize({ minVw: 'abc', maxVw: 100, stepsUp: 99, minRatio: 5 });
  assert.equal(s.minVw, 360);
  assert.ok(s.maxVw > s.minVw);
  assert.equal(s.stepsUp, 7);
  assert.equal(s.minRatio, 1.618);
});

test('URL の往復で設定が保たれる', () => {
  const s = W.normalize({ minBase: 14, maxRatio: 1.333, palt: false, measure: 38 });
  const q = W.toQuery(s);
  assert.ok(!q.includes('vw0'), '既定値は書かない');
  assert.deepEqual(W.fromQuery('#' + q), s);
  assert.equal(W.toQuery(W.normalize({})), '');
});

test('ズーム時の拡大不足を検出する', () => {
  const r = W.build({ minBase: 12, maxBase: 32, minRatio: 1, maxRatio: 1 });
  assert.equal(W.zoomRisk(W.base(r)), true);
  assert.equal(W.zoomRisk(W.base(W.build({}))), false);
});

test('CSS と Tailwind の出力に全段が入る', () => {
  const r = W.build({});
  const css = W.cssOutput(r);
  const tw = W.tailwindOutput(r);
  for (const st of r.steps) {
    assert.ok(css.includes('--text-' + st.name + ':'));
    assert.ok(tw.includes('--text-' + st.name + '--line-height'));
  }
  assert.ok(css.includes('font-feature-settings: "palt"'));
  assert.ok(!W.cssOutput(W.build({ palt: false })).includes('palt'));
  assert.ok(css.includes('word-break: auto-phrase'));
});
