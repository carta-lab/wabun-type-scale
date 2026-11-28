(function () {
  'use strict';
  var W = window.WTS;
  var form = document.getElementById('controls');
  var $ = function (id) { return document.getElementById(id); };

  var RATIOS = [
    [1.067, '短2度'], [1.125, '長2度'], [1.15, ''], [1.2, '短3度'], [1.25, '長3度'],
    [1.333, '完全4度'], [1.414, '増4度'], [1.5, '完全5度'], [1.618, '黄金比']
  ];

  var SAMPLE = {
    h: [
      '文字の大きさは、画面の幅で変えていい',
      '本文は控えめに、見出しは大きく変える',
      '行の長さは字数で考える',
      '見出しほど行間を詰める',
      '約物の空きを整える',
      '小見出しの例',
      '小見出しの例'
    ],
    p: [
      'スマートフォンで読みやすい本文の大きさと、デスクトップで読みやすい大きさは同じではありません。画面幅に合わせて文字を連続的に変えると、ブレークポイントごとに値を書き分けずに済み、中間の幅でも組みが崩れません。',
      '大きな画面では本文を少し上げる程度にとどめ、見出しとの差を広げます。小さな画面では比率を抑えて、見出しが3行、4行と折り返さないようにします。',
      '和文は1字がほぼ正方形なので、行長を字数で決められます。本文は1行35字前後、長くても40字までに収めると、次の行頭へ戻るときに視線が迷いにくくなります。',
      '本文の行間をそのまま見出しに使うと、2行に折り返したときに行と行が離れて見えます。大きな文字ほど行間を詰めると、ひとまとまりで読めます。',
      'かぎ括弧や句読点の前後の空きは、プロポーショナルメトリクス（palt）で詰められます。本文に使うと読みにくくなることがあるので、大きく組む見出しに限るのが一般的です。'
    ],
    note: '※ この欄の文章はクリックして書き換えられます。手元の原稿を貼り付けて確かめてください。'
  };

  var state = W.fromQuery(location.hash);
  var view = { vw: 375, tab: 'css', edited: false };

  // 比率の選択肢
  ['minRatio', 'maxRatio'].forEach(function (name) {
    var sel = form.elements[name];
    RATIOS.forEach(function (r) {
      var o = document.createElement('option');
      o.value = String(r[0]);
      o.textContent = r[0].toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + (r[1] ? '　' + r[1] : '');
      sel.appendChild(o);
    });
  });

  function ensureRatioOption(sel, v) {
    var found = Array.prototype.some.call(sel.options, function (o) { return Number(o.value) === v; });
    if (!found) {
      var o = document.createElement('option');
      o.value = String(v);
      o.textContent = String(v);
      sel.appendChild(o);
    }
  }

  function fillForm() {
    Object.keys(W.DEFAULTS).forEach(function (k) {
      var el = form.elements[k];
      if (!el) return;
      if (el.type === 'checkbox') el.checked = state[k];
      else {
        if (el.tagName === 'SELECT') ensureRatioOption(el, state[k]);
        el.value = String(state[k]);
      }
    });
  }

  function readForm() {
    var raw = {};
    Object.keys(W.DEFAULTS).forEach(function (k) {
      var el = form.elements[k];
      if (!el) return;
      if (el.type === 'checkbox') raw[k] = el.checked;
      else if (el.value === '') raw[k] = state[k];
      else raw[k] = el.value;
    });
    return W.normalize(raw);
  }

  function px(n) { return W.num(n, 1); }

  function pagePadding(vw) { return vw < 600 ? 20 : vw < 1024 ? 40 : 64; }

  function contentWidth(vw, measurePx) {
    return Math.min(measurePx, vw - pagePadding(vw) * 2);
  }

  // ---------- 描画 ----------
  var result;

  function renderSample() {
    var art = $('sample');
    var map = W.headingMap(result);
    var small = result.steps.filter(function (s) { return s.index < 0; })[0];
    if (!view.edited) {
      var html = '';
      map.forEach(function (h, i) {
        html += '<' + h.tag + '>' + SAMPLE.h[i] + '</' + h.tag + '>';
        if (i < SAMPLE.p.length) html += '<p>' + SAMPLE.p[i] + '</p>';
      });
      if (map.length < SAMPLE.p.length) html += '<p>' + SAMPLE.p[SAMPLE.p.length - 1] + '</p>';
      html += '<p class="note">' + SAMPLE.note + '</p>';
      art.innerHTML = html;
    }
    art.setAttribute('contenteditable', 'true');
    art.setAttribute('spellcheck', 'false');

    var s = result.settings;
    var vw = view.vw;
    var base = W.base(result);
    var basePx = W.sizeAt(base, vw);
    var measurePx = W.measureEm(s) * basePx;
    var pad = pagePadding(vw);

    $('page').style.width = vw + 'px';
    $('page').style.padding = Math.round(pad * 1.2) + 'px ' + pad + 'px';
    art.style.maxWidth = measurePx + 'px';
    art.style.fontFamily = $('fontPick').value;
    art.style.fontSize = basePx + 'px';
    art.style.lineHeight = base.lh;
    art.style.letterSpacing = s.bodyLs + 'em';
    art.style.lineBreak = 'strict';

    var tags = {};
    map.forEach(function (h) { tags[h.tag] = h.step; });
    Array.prototype.forEach.call(art.querySelectorAll('h1,h2,h3,h4,h5,h6'), function (el) {
      var st = tags[el.tagName.toLowerCase()] || map[map.length - 1].step;
      el.style.fontSize = W.sizeAt(st, vw) + 'px';
      el.style.lineHeight = st.lh;
      el.style.letterSpacing = s.headLs + 'em';
      el.style.fontFeatureSettings = s.palt ? '"palt"' : 'normal';
      el.style.wordBreak = s.autoPhrase ? 'auto-phrase' : 'normal';
    });
    Array.prototype.forEach.call(art.querySelectorAll('.note'), function (el) {
      el.style.fontSize = small ? W.sizeAt(small, vw) + 'px' : '';
      el.style.lineHeight = small ? small.lh : '';
    });

    var cpl = W.charsPerLine(contentWidth(vw, measurePx), basePx, s.bodyLs);
    $('vwOut').value = vw + 'px';
    $('stageNote').textContent = '表示幅 ' + vw + 'px のとき、本文 ' + px(basePx) + 'px・1行 ' + cpl +
      '字（左右の余白 ' + pad + 'px として計算）';
    fitStage();
  }

  function fitStage() {
    var stage = $('stage');
    var page = $('page');
    var avail = stage.clientWidth;
    var scale = Math.min(1, avail / view.vw);
    page.style.transform = scale < 1 ? 'scale(' + scale + ')' : '';
    page.style.marginLeft = scale < 1 ? '0' : Math.max(0, (avail - view.vw) / 2) + 'px';
    stage.style.height = Math.ceil(page.offsetHeight * scale) + 'px';
  }

  function renderTable() {
    var tbody = $('scaleTable').tBodies[0];
    var map = W.headingMap(result);
    var tagOf = {};
    map.forEach(function (h) { tagOf[h.step.index] = h.tag; });
    var font = $('fontPick').value;
    $('nowHead').textContent = view.vw + 'px';
    var rows = result.steps.map(function (st) {
      var tag = st.index === 0 ? 'body' : (tagOf[st.index] || (st.index < 0 ? 'small' : '—'));
      var now = W.sizeAt(st, view.vw);
      var flag = W.zoomRisk(st) ? ' flag' : '';
      return '<tr' + (st.index === 0 ? ' class="is-base"' : '') + '>' +
        '<td class="name">' + st.name + '</td>' +
        '<td class="tag">' + tag + '</td>' +
        '<td class="n">' + px(st.minPx) + '</td>' +
        '<td class="n' + flag + '">' + px(st.maxPx) + '</td>' +
        '<td class="n">' + px(now) + '</td>' +
        '<td class="n">' + W.num(st.lh, 2) + '</td>' +
        '<td class="specimen" style="font-family:' + font.replace(/"/g, '&quot;') +
        ';font-size:' + now + 'px;font-weight:' + (st.index > 0 ? 700 : 400) +
        ';letter-spacing:' + st.ls + 'em;' + (st.index > 0 && result.settings.palt ? 'font-feature-settings:&quot;palt&quot;' : '') +
        '">永い文章も読みやすく Aa</td>' +
        '</tr>';
    });
    tbody.innerHTML = rows.join('');
  }

  function renderWarnings() {
    var s = result.settings;
    var base = W.base(result);
    var list = [];
    var risky = result.steps.filter(W.zoomRisk);
    if (risky.length) {
      list.push(risky.map(function (st) { return st.name; }).join('・') +
        ' は最大が最小の2.5倍を超えています。ブラウザで200%に拡大しても文字が2倍にならず、WCAG 1.4.4 を満たせない場合があります。');
    }
    var minCpl = W.charsPerLine(contentWidth(s.minVw, W.measureEm(s) * base.minPx), base.minPx, s.bodyLs);
    if (minCpl < 15) {
      list.push('最小幅 ' + s.minVw + 'px では1行が ' + minCpl + '字です。15字を切ると改行が多くなり、読みにくくなります。本文を小さくするか、余白を減らしてください。');
    }
    if (s.measure > 45) {
      list.push('1行 ' + s.measure + '字は長めです。本文は40字前後までが目安です。');
    }
    if (s.headLh > s.bodyLh) {
      list.push('最大見出しの行間が本文より広くなっています。');
    }
    var top = result.steps[0];
    var phoneTop = W.sizeAt(top, 375);
    var phoneChars = Math.floor((375 - 40) / (phoneTop * (1 + s.headLs)));
    if (phoneChars < 8) {
      list.push('幅375pxで最大見出しは ' + px(phoneTop) + 'px、1行 ' + phoneChars + '字です。短い見出しでも折り返しやすいので、最小幅での比率を下げることを検討してください。');
    }
    $('warnings').innerHTML = list.map(function (t) { return '<li>' + t + '</li>'; }).join('');
  }

  function renderReadout() {
    var s = result.settings;
    var base = W.base(result);
    function at(vw) {
      var b = W.sizeAt(base, vw);
      return W.charsPerLine(contentWidth(vw, W.measureEm(s) * b), b, s.bodyLs);
    }
    var a = at(s.minVw), b = at(s.maxVw);
    $('cplReadout').innerHTML = s.minVw + 'px で <b' + (a < 15 ? ' class="bad"' : '') + '>' + a + '字</b>、' +
      s.maxVw + 'px で <b>' + b + '字</b>。最大幅は ' + W.measureEm(s) + 'em（字間込み）。';
  }

  function escapeHtml(t) {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlight(code) {
    return escapeHtml(code).replace(/\/\*[\s\S]*?\*\//g, function (m) { return '<span class="c">' + m + '</span>'; });
  }

  function currentCode() {
    return view.tab === 'css' ? W.cssOutput(result) : W.tailwindOutput(result);
  }

  function renderCode() {
    $('code').firstElementChild.innerHTML = highlight(currentCode());
  }

  function renderPresets() {
    Array.prototype.forEach.call(document.querySelectorAll('.vw-presets button'), function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.vw) === view.vw));
    });
    $('vwRange').value = view.vw;
  }

  function render() {
    result = W.build(state);
    renderSample();
    renderTable();
    renderWarnings();
    renderReadout();
    renderCode();
    renderPresets();
  }

  function syncUrl() {
    var q = W.toQuery(state);
    var url = location.pathname + location.search + (q ? '#' + q : '');
    history.replaceState(null, '', url);
  }

  // ---------- イベント ----------
  form.addEventListener('input', function () {
    state = readForm();
    syncUrl();
    render();
  });
  form.addEventListener('change', function () {
    // 範囲外の値は確定時に丸めた値へ戻す
    state = readForm();
    fillForm();
    syncUrl();
    render();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });

  $('reset').addEventListener('click', function () {
    state = W.normalize({});
    view.edited = false;
    fillForm();
    syncUrl();
    render();
  });

  document.querySelector('.vw-presets').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-vw]');
    if (!b) return;
    view.vw = Number(b.dataset.vw);
    render();
  });
  $('vwRange').addEventListener('input', function (e) {
    view.vw = Number(e.target.value);
    render();
  });
  $('fontPick').addEventListener('change', render);

  $('sample').addEventListener('input', function () {
    view.edited = true;
    renderSample();
  });
  // 貼り付けは書式を落としてプレーンテキストにする
  $('sample').addEventListener('paste', function (e) {
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData('text/plain');
    var paras = text.split(/\n{1,}/).map(function (t) { return t.trim(); }).filter(Boolean);
    var html = paras.map(function (t) { return '<p>' + escapeHtml(t) + '</p>'; }).join('');
    document.execCommand('insertHTML', false, html);
  });

  Array.prototype.forEach.call(document.querySelectorAll('.tabs [role="tab"]'), function (t) {
    t.addEventListener('click', function () {
      view.tab = t.id === 'tab-css' ? 'css' : 'tw';
      Array.prototype.forEach.call(document.querySelectorAll('.tabs [role="tab"]'), function (x) {
        x.setAttribute('aria-selected', String(x === t));
      });
      renderCode();
    });
  });

  var statusTimer;
  function say(msg) {
    var el = $('status');
    el.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () { el.textContent = ''; }, 2400);
  }

  function copy(text, okMsg) {
    var done = function () { say(okMsg); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* noop */ }
    document.body.removeChild(ta);
  }

  $('copyCode').addEventListener('click', function () {
    copy(currentCode(), (view.tab === 'css' ? 'CSS' : 'Tailwind の設定') + 'をコピーしました。');
  });
  $('copyUrl').addEventListener('click', function () {
    copy(location.href, 'この設定の URL をコピーしました。');
  });

  window.addEventListener('hashchange', function () {
    state = W.fromQuery(location.hash);
    fillForm();
    render();
  });

  if (window.ResizeObserver) {
    new ResizeObserver(fitStage).observe($('stage'));
    new ResizeObserver(fitStage).observe($('page'));
  } else {
    window.addEventListener('resize', fitStage);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStage);

  fillForm();
  render();
})();
