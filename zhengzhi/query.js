/* 純查詢邏輯：不依賴 DOM，可在瀏覽器與 Node 測試 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Query = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function patternMap(db) {
    var m = {};
    db.patterns.forEach(function (p, i) { m[p.id] = { p: p, i: i }; });
    return m;
  }

  /** 由症狀 IDs 找候選證型（命中數降序，其次照原表順序） */
  function bySymptoms(db, ids) {
    var set = {};
    ids.forEach(function (id) { set[id] = true; });
    var pm = patternMap(db);
    var hits = {};
    db.links.forEach(function (l) {
      if (set[l.sid]) hits[l.zid] = (hits[l.zid] || 0) + 1;
    });
    return Object.keys(hits)
      .map(function (zid) {
        var p = pm[zid].p;
        return {
          id: zid,
          pattern: p,
          hits: hits[zid],
          total: p.syms.length,
          ratio: p.syms.length ? hits[zid] / p.syms.length : 0
        };
      })
      .sort(function (a, b) {
        if (b.hits !== a.hits) return b.hits - a.hits;
        return pm[a.id].i - pm[b.id].i;
      });
  }

  /** 文字搜尋：證型、症狀、方名、食譜名 */
  function search(db, q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return { patterns: [], symptoms: [], fang: [], recipes: [] };
    var has = function (s) { return (s || '').toLowerCase().indexOf(q) >= 0; };
    return {
      patterns: db.patterns.filter(function (p) {
        return has(p.name) || has(p.mechanism) || has(p.zhi) || has(p.fang);
      }),
      symptoms: db.symptoms.filter(function (s) { return has(s.name); }),
      fang: db.fang.filter(function (f) { return has(f.name); }),
      recipes: db.recipes.filter(function (r) { return has(r.name); })
    };
  }

  function getSymptom(db, sid) {
    return db.symptoms.find(function (s) { return s.id === sid; });
  }

  function getPattern(db, zid) {
    return db.patterns.find(function (p) { return p.id === zid; });
  }

  function detail(db, zid) {
    var p = getPattern(db, zid);
    if (!p) return null;
    return {
      pattern: p,
      symptoms: p.syms.map(function (id) { return getSymptom(db, id); }).filter(Boolean),
      fang: db.fang.find(function (f) { return f.id === p.fangId; }),
      recipe: db.recipes.find(function (r) { return r.id === p.recipeId; }),
      zhi: db.zhi.find(function (z) { return z.id === p.zhiId; })
    };
  }

  function byPart(db) {
    var groups = [];
    var seen = {};
    db.symptoms.forEach(function (s) {
      if (!seen[s.part]) { seen[s.part] = true; groups.push({ part: s.part, items: [] }); }
    });
    groups.forEach(function (g) {
      g.items = db.symptoms.filter(function (s) { return s.part === g.part; });
    });
    return groups;
  }

  /** 反查：某證型相關的症狀（已在 p.syms）與其他證型共享的症狀（用於「相近證型」） */
  function related(db, zid) {
    var p = getPattern(db, zid);
    if (!p) return [];
    var mine = {};
    p.syms.forEach(function (s) { mine[s] = true; });
    return db.patterns
      .filter(function (o) { return o.id !== zid && o.syms.some(function (s) { return mine[s]; }); })
      .map(function (o) {
        var shared = o.syms.filter(function (s) { return mine[s]; }).length;
        return { pattern: o, shared: shared };
      })
      .sort(function (a, b) { return b.shared - a.shared; })
      .slice(0, 6);
  }

  return {
    bySymptoms: bySymptoms,
    search: search,
    detail: detail,
    byPart: byPart,
    related: related,
    getPattern: getPattern,
    getSymptom: getSymptom
  };
});
