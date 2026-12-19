/* 前端互動：症狀多選 → 證型 → 證治詳情 */
(function () {
  'use strict';
  var DB = window.DB;
  var Q = window.Query;

  var state = { selected: [], active: null, symQuery: '', textQuery: '' };

  var el = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* ---------- 症狀 chips ---------- */
  function renderSymptomChips() {
    var host = el('symptomChips');
    var keepScroll = host.scrollTop;
    var q = state.symQuery.trim();
    var groups = Q.byPart(DB);
    var html = '';
    groups.forEach(function (g) {
      var items = g.items.filter(function (s) { return !q || s.name.indexOf(q) >= 0 || g.part.indexOf(q) >= 0; });
      if (!items.length) return;
      html += '<div class="group"><span class="group-label">' + esc(g.part) + '</span>';
      items.forEach(function (s) {
        var on = state.selected.indexOf(s.id) >= 0;
        html += '<button type="button" class="chip' + (on ? ' on' : '') + '" data-sid="' + s.id + '" aria-pressed="' + on + '">' + esc(s.name) + '</button>';
      });
      html += '</div>';
    });
    host.innerHTML = html || '<p class="empty">找不到符合的症狀，換個字試試。</p>';
    host.scrollTop = keepScroll;
  }

  function toggleSymptom(sid) {
    var i = state.selected.indexOf(sid);
    if (i >= 0) state.selected.splice(i, 1);
    else {
      if (state.selected.length >= 4) { el('hint').textContent = '最多選 4 個症狀，聚焦一點更準。'; return; }
      state.selected.push(sid);
    }
    var n = state.selected.length;
    el('hint').textContent = n ? ('已選 ' + n + ' 個症狀，往下看 ② 候選證型') : '';
    renderAll();
  }

  /* ---------- 結果 ---------- */
  function renderResults() {
    var host = el('results');
    var wrap = el('resultsWrap');
    if (!state.selected.length) {
      wrap.classList.add('idle');
      host.innerHTML = '<div class="idle-box"><p>先在上面點選 2–4 個症狀，這裡會列出候選證型。</p></div>';
      el('resultCount').textContent = '';
      return;
    }
    wrap.classList.remove('idle');
    var list = Q.bySymptoms(DB, state.selected);
    el('resultCount').textContent = '找到 ' + list.length + ' 個相關證型';
    if (!list.length) { host.innerHTML = '<p class="empty">沒有命中，換個症狀看看。</p>'; return; }
    host.innerHTML = list.map(function (r) {
      var p = r.pattern;
      var on = state.active === p.id ? ' active' : '';
      return '<button type="button" class="card' + on + '" data-zid="' + p.id + '">' +
        '<div class="card-head"><span class="zname">' + esc(p.name) + '</span>' +
        '<span class="badge">' + esc(p.cat) + '</span>' +
        '<span class="hits">命中 ' + r.hits + ' / ' + r.total + ' 主症</span></div>' +
        '<div class="card-body">' +
        '<div class="kv"><span>治法</span>' + esc(p.zhi) + '</div>' +
        '<div class="kv"><span>方</span>' + esc(p.fang) + '</div>' +
        '<div class="kv"><span>食譜</span>' + esc(p.recipe) + '</div>' +
        '<div class="kv"><span>內經</span>' + esc(p.neijing) + '</div>' +
        '</div></button>';
    }).join('');
  }

  /* ---------- 詳情 ---------- */
  function renderDetail() {
    var host = el('detail');
    if (!state.active) {
      host.innerHTML = '<div class="idle-box"><p>點選左邊的證型，這裡會顯示舌脈、病機、治法、方藥與食譜。</p></div>';
      return;
    }
    var d = Q.detail(DB, state.active);
    var p = d.pattern;
    var rel = Q.related(DB, p.id);
    host.innerHTML =
      '<div class="d-head"><h2>' + esc(p.name) + '</h2><span class="badge">' + esc(p.cat) + '</span></div>' +
      '<div class="tags">' + d.symptoms.map(function (s) { return '<span class="tag">' + esc(s.name) + '</span>'; }).join('') + '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label>舌</label><div>' + esc(p.tongue) + '</div></div>' +
      '<div class="field"><label>脈</label><div>' + esc(p.pulse) + '</div></div>' +
      '<div class="field wide"><label>病機</label><div>' + esc(p.mechanism) + '</div></div>' +
      '<div class="field wide"><label>內經依據</label><div>' + esc(p.neijing) + '</div></div>' +
      '<div class="field"><label>易經象（類比）</label><div>' + esc(p.yijing) + '</div></div>' +
      '</div>' +
      '<div class="block"><h3>治法</h3><p class="big">' + esc(p.zhi) + '</p>' +
      (d.zhi ? '<p class="muted">' + esc(d.zhi.note) + '</p>' : '') + '</div>' +
      '<div class="block"><h3>方藥</h3>' +
      '<p class="big">' + esc(p.fang) + (d.fang ? '<span class="src">' + esc(d.fang.source) + '</span>' : '') + '</p>' +
      (d.fang ? '<p class="muted">組成：' + esc(d.fang.comp) + '</p><p class="muted">功用：' + esc(d.fang.func) + '</p>' +
        '<p class="warn">注意：' + esc(d.fang.note) + '</p>' : '') + '</div>' +
      '<div class="block"><h3>食療</h3>' +
      '<p class="big">' + esc(p.recipe) + '</p>' +
      (d.recipe ? '<p class="muted">食材：' + esc(d.recipe.ingredients) + '</p>' +
        '<p class="muted">做法：' + esc(d.recipe.method) + '</p>' +
        '<p class="warn">禁忌：' + esc(d.recipe.taboo) + '</p>' : '') + '</div>' +
      (rel.length ? '<div class="block"><h3>相近證型</h3><div class="rel">' +
        rel.map(function (r) { return '<button type="button" class="chip small" data-zid="' + r.pattern.id + '">' + esc(r.pattern.name) + '</button>'; }).join('') +
        '</div></div>' : '') +
      '<p class="disclaimer">' + esc(DB.meta.disclaimer) + '</p>';
  }

  /* ---------- 搜尋 ---------- */
  function renderSearch() {
    var host = el('searchResults');
    var q = state.textQuery.trim();
    if (!q) { host.innerHTML = ''; return; }
    var r = Q.search(DB, q);
    var html = '';
    if (r.patterns.length) {
      html += '<div class="group"><span class="group-label">證型</span>' +
        r.patterns.slice(0, 8).map(function (p) {
          return '<button type="button" class="chip" data-zid="' + p.id + '">' + esc(p.name) + '</button>';
        }).join('') + '</div>';
    }
    if (r.symptoms.length) {
      html += '<div class="group"><span class="group-label">症狀</span>' +
        r.symptoms.slice(0, 8).map(function (s) {
          return '<button type="button" class="chip" data-addsid="' + s.id + '">' + esc(s.name) + '</button>';
        }).join('') + '</div>';
    }
    if (r.fang.length) {
      html += '<div class="group"><span class="group-label">方</span>' +
        r.fang.slice(0, 6).map(function (f) { return '<span class="chip ghost">' + esc(f.name) + '</span>'; }).join('') + '</div>';
    }
    if (r.recipes.length) {
      html += '<div class="group"><span class="group-label">食譜</span>' +
        r.recipes.slice(0, 6).map(function (x) { return '<span class="chip ghost">' + esc(x.name) + '</span>'; }).join('') + '</div>';
    }
    host.innerHTML = html || '<p class="empty">沒有找到「' + esc(q) + '」。</p>';
  }

  /* ---------- 總渲染 ---------- */
  function renderSelected() {
    var host = el('selected');
    if (!state.selected.length) { host.innerHTML = '<span class="muted">尚未選擇</span>'; return; }
    host.innerHTML = state.selected.map(function (sid) {
      var s = Q.getSymptom(DB, sid);
      return '<button type="button" class="chip on" data-sid="' + sid + '" aria-pressed="true">' +
        esc(s.name) + ' <span class="x">×</span></button>';
    }).join('') + '<button type="button" class="link" id="clearSel">清除</button>';
  }

  function renderAll() {
    renderSelected();
    renderSymptomChips();
    renderResults();
    renderDetail();
    renderSearch();
  }

  /* ---------- 事件 ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-sid]');
    if (t) { toggleSymptom(t.getAttribute('data-sid')); return; }
    var a = e.target.closest('[data-addsid]');
    if (a) {
      var sid = a.getAttribute('data-addsid');
      if (state.selected.indexOf(sid) < 0) state.selected.push(sid);
      renderAll(); return;
    }
    var z = e.target.closest('[data-zid]');
    if (z) {
      state.active = z.getAttribute('data-zid');
      renderResults(); renderDetail();
      el('detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    if (e.target.id === 'clearSel') { state.selected = []; el('hint').textContent = ''; renderAll(); }
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'symSearch') {
      state.symQuery = e.target.value;
      renderSymptomChips();
    }
    if (e.target.id === 'textSearch') {
      state.textQuery = e.target.value;
      renderSearch();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (state.selected.length) { state.selected = []; renderAll(); }
    }
  });

  /* 初始化 */
  el('meta').textContent = 'v' + DB.meta.version + ' ｜ ' +
    DB.meta.counts.symptoms + ' 症狀・' + DB.meta.counts.patterns + ' 證型・' +
    DB.meta.counts.fang + ' 方・' + DB.meta.counts.recipes + ' 食譜';
  el('disclaimer').textContent = DB.meta.disclaimer;
  renderAll();
})();
