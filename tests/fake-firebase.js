/* 同期テスト用の簡易 Firebase。ブラウザに差し込んで使う(サーバー役は tests/sync.mjs)。
 * まねているところ: 書き込みは端末にすぐ反映され、順番待ちは閉じても残る / set の Promise はサーバーに届いてから終わる /
 * 端末の控えだけの間は fromCache=true / 固まった接続(__dead)はつなぎ直すまで何も届かない */
(function () {
  var DEL = '__delete__';
  var get = function (k, d) { return JSON.parse(localStorage.getItem(k) || d); }, put = function (k, v) { localStorage.setItem(k, JSON.stringify(v)); };
  var listeners = [], online = true, fromCache = true, acks = {}, seq = Date.now(), flushing = false;
  window.__dead = localStorage.getItem('fk-startdead') === '1';
  function up() { return online && !window.__dead; }
  window.__apply = function (docs, w) {
    var cur = w.fields ? Object.assign({}, docs[w.id]) : {};
    (w.fields || Object.keys(w.data)).forEach(function (f) { if (w.data[f] === DEL) delete cur[f]; else cur[f] = w.data[f]; });
    docs[w.id] = cur; return docs;
  };
  function view() { return get('fk-queue', '[]').reduce(window.__apply, get('fk-cache', '{}')); }
  function emit(l) {
    var docs = view(), q = get('fk-queue', '[]');
    l({ empty: !Object.keys(docs).length, metadata: { fromCache: fromCache, hasPendingWrites: q.length > 0 }, docs: Object.keys(docs).map(function (id) { return { id: id, data: function () { return JSON.parse(JSON.stringify(docs[id])); } }; }) });
  }
  function emitAll() { listeners.slice().forEach(emit); }
  window.__pull = async function () { if (!up()) return; var d = await window.__srvRead(); if (!up()) return; put('fk-cache', d); fromCache = false; emitAll(); };
  async function flush() {
    if (flushing) return; flushing = true;
    while (up() && get('fk-queue', '[]').length) {
      var w = get('fk-queue', '[]')[0];
      await new Promise(function (r) { setTimeout(r, window.__lag || 20); });
      if (!up()) break;
      await window.__srvWrite(w);
      put('fk-cache', window.__apply(get('fk-cache', '{}'), w)); put('fk-queue', get('fk-queue', '[]').slice(1));
      if (acks[w.n]) acks[w.n](); emitAll();
    }
    flushing = false;
  }
  function col(name) {
    return {
      doc: function (id) {
        return { collection: col, set: function (data, opt) {
          var w = { n: ++seq, id: id, data: data, fields: opt && opt.mergeFields };
          put('fk-queue', get('fk-queue', '[]').concat([w]));
          var p = new Promise(function (r) { acks[w.n] = r; });
          setTimeout(function () { emitAll(); flush(); }, 0); return p;
        } };
      },
      onSnapshot: function (a, b) {
        var f = typeof a === 'function' ? a : b; if (name !== 'data') return function () {};
        listeners.push(f); fromCache = true;
        setTimeout(function () { if (listeners.indexOf(f) !== -1) emit(f); setTimeout(function () { window.__pull(); flush(); }, window.__lag || 20); }, 0);
        return function () { listeners = listeners.filter(function (x) { return x !== f; }); };
      }
    };
  }
  var db = { collection: col, enablePersistence: function () { return Promise.resolve(); },
    disableNetwork: function () { online = false; window.__dead = false; fromCache = true; emitAll(); return Promise.resolve(); },
    enableNetwork: function () { online = true; setTimeout(function () { window.__pull(); flush(); }, 20); return Promise.resolve(); } };
  var firestore = function () { return db; }; firestore.FieldValue = { delete: function () { return DEL; } };
  window.firebase = { initializeApp: function () {}, firestore: firestore, auth: function () { return { onAuthStateChanged: function (f) { setTimeout(function () { f({ uid: 'u', displayName: 't', email: 't@example.com' }); }, 0); return function () {}; } }; } };
})();
