import { fillShopping, emptyDay, fillSettings } from './lib/settings.js';
import { fillStaples } from './lib/shopping.js';
import { fillMemos } from './lib/memos.js';
import { changedFields } from './lib/sync.js';
const { useState, useEffect, useRef } = window.htmPreact;

/* ---------- 保存（db／この端末） ---------- */
export var LS_KEY = 'schedule-book-v1';
export function lsGet() { try { return JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { return null; } }
export function lsSet(v) { try { localStorage.setItem(LS_KEY, JSON.stringify(v)); } catch (e) { /* 保存できない環境 */ } }

/* ---------- 保存（Firebase／この端末） ---------- */
export var CFG = window.FIREBASE_CONFIG || {};
export var FB_READY = !!(window.firebase && CFG.apiKey && CFG.apiKey.indexOf('ここに') === -1 && CFG.projectId);
export var fbApp = null, fbAuth = null, fbDb = null;
if (FB_READY) {
  try {
    fbApp = firebase.initializeApp(CFG);
    fbAuth = firebase.auth();
    fbDb = firebase.firestore();
    fbDb.enablePersistence({ synchronizeTabs: true }).catch(function () { /* オフライン保存が使えない環境 */ });
  } catch (e) { FB_READY = false; }
}
export function wantLocal() { try { return localStorage.getItem('schedule-book-local') === '1'; } catch (e) { return false; } }
export function setWantLocal(v) { try { if (v) localStorage.setItem('schedule-book-local', '1'); else localStorage.removeItem('schedule-book-local'); } catch (e) { /* なし */ } }

/* hondana の本を読むだけ(書き込みはしない)。キャッシュだけの空スナップショットは無視する */
function watchBooks(uid, setState) {
  return fbDb.collection('users').doc(uid).collection('hondana').onSnapshot(function (snap) {
    if (snap.metadata && snap.metadata.fromCache && snap.empty) return;
    var books = snap.docs.map(function (d) { return Object.assign({}, d.data(), { id: d.id }); });
    setState(function (s) { return Object.assign({}, s, { books: books }); });
  }, function () {
    setState(function (s) { return Object.assign({}, s, { books: [] }); });
  });
}

export function useStore() {
  var st = useState({ mode: 'loading', settings: fillSettings(null), days: {}, error: '', user: null, books: [] });
  var state = st[0], setState = st[1];
  var ref = useRef({ col: null, unsub: null, bkOff: null, watch: null, paused: false, busy: false });

  function goLocal() {
    var saved = lsGet() || {};
    setState({ mode: 'local', settings: fillSettings(saved.settings), days: saved.days || {}, inbox: saved.inbox || [], koyanagi: saved.koyanagi || [], shopping: fillShopping(saved.shopping), staples: fillStaples(saved.staples), memos: fillMemos(saved.memos), error: '', user: null,
      books: Array.isArray(window.__TEST_BOOKS__) ? window.__TEST_BOOKS__ : [] /* テスト用(この端末モード限定) */ });
  }
  useEffect(function () {
    if (wantLocal() || !FB_READY) {
      if (!FB_READY && !wantLocal()) { setState(function (s) { return Object.assign({}, s, { mode: 'unconfigured' }); }); return; }
      goLocal(); return;
    }
    /* fresh: サーバーの最新を受け取れているか。pending: まだ送れていない変更があるか */
    function reconnect() {
      var r = ref.current;
      if (!r.watch || r.busy) return;
      r.busy = true;
      setState(function (s) { return Object.assign({}, s, { fresh: false }); });
      /* スリープ明けは接続が切れたまま気づかないことがあるので、つなぎ直してから受け取り直す */
      var skip = function () { /* つなぎ直せなくても受け取りは続ける */ };
      fbDb.disableNetwork().catch(skip).then(function () { return fbDb.enableNetwork(); }).catch(skip).then(function () {
        r.busy = false;
        r.paused = document.visibilityState === 'hidden';
        if (r.watch) r.watch();
      });
    }
    function onVis() {
      if (document.visibilityState === 'hidden') { ref.current.paused = true; setState(function (s) { return Object.assign({}, s, { fresh: false }); }); }
      else reconnect();
    }
    document.addEventListener('visibilitychange', onVis);
    /* 画面を出したままPCがスリープしたとき(時計が大きく飛んだとき)もつなぎ直す */
    var last = Date.now();
    var iv = setInterval(function () { var n = Date.now(), gap = n - last; last = n; if (gap > 90000 && document.visibilityState !== 'hidden') reconnect(); }, 20000);
    var offAuth = fbAuth.onAuthStateChanged(function (user) {
      if (ref.current.unsub) { ref.current.unsub(); ref.current.unsub = null; }
      if (ref.current.bkOff) { ref.current.bkOff(); ref.current.bkOff = null; }
      ref.current.watch = null;
      if (!user) { ref.current.col = null; setState({ mode: 'signin', settings: fillSettings(null), days: {}, error: '', user: null, books: [] }); return; }
      setState(function (s) { return Object.assign({}, s, { mode: 'loading', user: { name: user.displayName || '', email: user.email || '' } }); });
      var col = fbDb.collection('users').doc(user.uid).collection('data');
      ref.current.col = col;
      ref.current.bkOff = watchBooks(user.uid, setState);
      ref.current.watch = function () {
      if (ref.current.unsub) ref.current.unsub();
      ref.current.unsub = col.onSnapshot({ includeMetadataChanges: true }, function (snap) {
        var days = {}, settings = null, inbox = [], koyanagi = [], shopping = null, staples = null, memos = null;
        snap.docs.forEach(function (d) {
          var v = d.data(); if (!v) return;
          if (d.id === 'settings') settings = v;
          else if (d.id === 'inbox') inbox = Array.isArray(v.items) ? v.items : [];
          else if (d.id === 'koyanagi') koyanagi = Array.isArray(v.items) ? v.items : [];
          else if (d.id === 'shopping') shopping = v;
          else if (d.id === 'staples') staples = v;
          else if (d.id === 'memos') memos = v;
          else if (d.id.indexOf('d-') === 0) days[d.id.slice(2)] = Object.assign(emptyDay(d.id.slice(2)), v);
        });
        setState(function (s) { return Object.assign({}, s, { mode: 'db', settings: fillSettings(settings), days: days, inbox: inbox, koyanagi: koyanagi, shopping: fillShopping(shopping), staples: fillStaples(staples), memos: fillMemos(memos), fresh: !snap.metadata.fromCache && !ref.current.paused, pending: snap.metadata.hasPendingWrites, error: s.mode === 'db' ? s.error : '', user: { name: user.displayName || '', email: user.email || '' } }); });
      }, function (err) {
        setState(function (s) { return Object.assign({}, s, { mode: s.mode === 'loading' ? 'signin' : s.mode, error: 'データを読み込めませんでした（' + ((err && err.code) || 'エラー') + '）。Firebaseのルール設定を確認してください。' }); });
      });
      };
      ref.current.watch();
    });
    return function () { offAuth(); document.removeEventListener('visibilitychange', onVis); clearInterval(iv); ref.current.watch = null; if (ref.current.unsub) ref.current.unsub(); if (ref.current.bkOff) { ref.current.bkOff(); ref.current.bkOff = null; } };
  }, []);

  function persistLocal(next) { lsSet({ settings: next.settings, days: next.days, inbox: next.inbox || [], koyanagi: next.koyanagi || [], shopping: fillShopping(next.shopping), staples: fillStaples(next.staples), memos: fillMemos(next.memos) }); }
  /* 繰り返し買うもの・メモは、古い版が上書きしても消えないよう、それぞれ別の文書に保存する */
  function setStaples(updater) {
    setState(function (s) {
      var copy = JSON.parse(JSON.stringify(fillStaples(s.staples)));
      var v = updater(copy) || copy;
      var next = Object.assign({}, s, { staples: v });
      if (s.mode === 'db') write('staples', v, s.staples); else persistLocal(next);
      return next;
    });
  }
  function setMemos(updater) {
    setState(function (s) {
      var copy = JSON.parse(JSON.stringify(fillMemos(s.memos)));
      var v = updater(copy) || copy;
      var next = Object.assign({}, s, { memos: v });
      if (s.mode === 'db') write('memos', v, s.memos); else persistLocal(next);
      return next;
    });
  }
  function setShopping(updater) {
    setState(function (s) {
      var copy = JSON.parse(JSON.stringify(fillShopping(s.shopping)));
      var sh = updater(copy) || copy;
      var next = Object.assign({}, s, { shopping: sh });
      if (s.mode === 'db') write('shopping', sh, s.shopping); else persistLocal(next);
      return next;
    });
  }
  function setInbox(updater) {
    setState(function (s) {
      var copy = JSON.parse(JSON.stringify(s.inbox || []));
      var items = updater(copy) || copy;
      var next = Object.assign({}, s, { inbox: items });
      if (s.mode === 'db') write('inbox', { items: items }); else persistLocal(next);
      return next;
    });
  }
  function setKoyanagi(updater) {
    setState(function (s) {
      var copy = JSON.parse(JSON.stringify(s.koyanagi || []));
      var items = updater(copy) || copy;
      var next = Object.assign({}, s, { koyanagi: items });
      if (s.mode === 'db') write('koyanagi', { items: items }); else persistLocal(next);
      return next;
    });
  }
  /* base(変える前)を渡すと、変わった項目だけを送る。渡さなければまるごと。
   * 前の保存を待たずにすぐ Firestore へ渡す(順番と、閉じたあとの送り直しは Firestore が守る) */
  function write(docId, data, base) {
    var doc = ref.current.col.doc(docId), p;
    if (base) {
      var c = changedFields(base, data);
      if (!c.fields.length) return;
      c.removed.forEach(function (k) { c.data[k] = firebase.firestore.FieldValue.delete(); });
      p = doc.set(c.data, { mergeFields: c.fields });
    } else p = doc.set(JSON.parse(JSON.stringify(data)));
    p.catch(function () {
      setState(function (s) { return Object.assign({}, s, { error: '保存できませんでした。通信を確認してもう一度お試しください。' }); });
    });
  }
  function setDay(date, updater) {
    setState(function (s) {
      var cur = s.days[date] ? JSON.parse(JSON.stringify(s.days[date])) : emptyDay(date);
      var nextDay = updater(cur) || cur;
      delete nextDay.meals;
      var days = Object.assign({}, s.days); days[date] = nextDay;
      var next = Object.assign({}, s, { days: days });
      /* まだ最新を受け取っていない日は、サーバーにはもう中身があるかもしれないので、変えた項目だけ送る */
      if (s.mode === 'db') write('d-' + date, nextDay, s.days[date] || (s.fresh ? {} : emptyDay(date))); else persistLocal(next);
      return next;
    });
  }
  function setSettings(updater) {
    setState(function (s) {
      var copy = JSON.parse(JSON.stringify(s.settings));
      var ns = updater(copy) || copy;
      var next = Object.assign({}, s, { settings: ns });
      if (s.mode === 'db') write('settings', ns, s.settings); else persistLocal(next);
      return next;
    });
  }
  function importAll(data) {
    setState(function (s) {
      var next = Object.assign({}, s, { settings: fillSettings(data.settings), days: data.days || {}, inbox: data.inbox || [], koyanagi: Array.isArray(data.koyanagi) ? data.koyanagi : (s.koyanagi || []), shopping: fillShopping(data.shopping || s.shopping), staples: fillStaples(data.staples || s.staples), memos: fillMemos(data.memos || s.memos) });
      if (s.mode === 'db') {
        write('settings', next.settings);
        write('inbox', { items: next.inbox });
        write('koyanagi', { items: next.koyanagi });
        write('shopping', next.shopping);
        if (data.staples) write('staples', next.staples);
        if (data.memos) write('memos', next.memos);
        Object.keys(next.days).forEach(function (k) { write('d-' + k, next.days[k]); });
      } else persistLocal(next);
      return next;
    });
  }
  function signIn() {
    var provider = new firebase.auth.GoogleAuthProvider();
    fbAuth.signInWithPopup(provider).catch(function (e) {
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) return fbAuth.signInWithRedirect(provider);
      if (e && e.code === 'auth/popup-closed-by-user') return;
      setState(function (s) { return Object.assign({}, s, { error: 'ログインできませんでした（' + ((e && e.code) || 'エラー') + '）' }); });
    });
  }
  function signOut() { if (fbAuth) fbAuth.signOut(); }
  function useLocalOnly() { setWantLocal(true); goLocal(); }
  function useCloud() { setWantLocal(false); location.reload(); }
  function clearError() { setState(function (s) { return Object.assign({}, s, { error: '' }); }); }
  return { state: state, setDay: setDay, setSettings: setSettings, setInbox: setInbox, setKoyanagi: setKoyanagi, setShopping: setShopping, setStaples: setStaples, setMemos: setMemos, importAll: importAll, clearError: clearError, signIn: signIn, signOut: signOut, useLocalOnly: useLocalOnly, useCloud: useCloud };
}
