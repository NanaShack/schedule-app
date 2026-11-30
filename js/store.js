import { fillShopping, emptyDay, fillSettings } from './lib/settings.js';
import { todayStr } from './lib/date.js';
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

/* okikae(体重)の今日ぶんを読むだけ。日付が変わったら購読し直す。書き込みはしない */
function okikaeWeight(v) {
  if (!v || v.weight == null || v.weight === '') return null;
  var n = Number(v.weight);
  return isFinite(n) ? n : null;
}
function watchOkikae(uid, setState) {
  var off = null, date = null;
  function sub() {
    var d = todayStr();
    if (d === date && off) return;
    if (off) { off(); off = null; }
    date = d;
    setState(function (s) { return Object.assign({}, s, { okikae: null }); });
    off = fbDb.collection('users').doc(uid).collection('okikae').doc('d-' + d).onSnapshot(function (snap) {
      if (snap.metadata && snap.metadata.fromCache && !snap.exists) return; /* キャッシュに無いだけかもしれない */
      var w = snap.exists ? okikaeWeight(snap.data()) : null;
      setState(function (s) { return Object.assign({}, s, { okikae: { date: d, weight: w } }); });
    }, function () {
      /* 読めないときは null(「まだ」と言わない)。次の sub() で読み直す */
      if (off) { off(); off = null; }
      setState(function (s) { return Object.assign({}, s, { okikae: null }); });
    });
  }
  function onVis() { if (document.visibilityState === 'visible') sub(); }
  document.addEventListener('visibilitychange', onVis);
  var timer = setInterval(sub, 60000);
  sub();
  return function () {
    document.removeEventListener('visibilitychange', onVis);
    clearInterval(timer);
    if (off) { off(); off = null; }
  };
}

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
  var st = useState({ mode: 'loading', settings: fillSettings(null), days: {}, error: '', user: null, okikae: null, books: [] });
  var state = st[0], setState = st[1];
  var ref = useRef({ col: null, queue: {}, unsub: null, okOff: null, bkOff: null });

  function goLocal() {
    var saved = lsGet() || {};
    setState({ mode: 'local', settings: fillSettings(saved.settings), days: saved.days || {}, inbox: saved.inbox || [], koyanagi: saved.koyanagi || [], shopping: fillShopping(saved.shopping), error: '', user: null, okikae: null,
      books: Array.isArray(window.__TEST_BOOKS__) ? window.__TEST_BOOKS__ : [] /* テスト用(この端末モード限定) */ });
  }
  useEffect(function () {
    if (wantLocal() || !FB_READY) {
      if (!FB_READY && !wantLocal()) { setState(function (s) { return Object.assign({}, s, { mode: 'unconfigured' }); }); return; }
      goLocal(); return;
    }
    var offAuth = fbAuth.onAuthStateChanged(function (user) {
      if (ref.current.unsub) { ref.current.unsub(); ref.current.unsub = null; }
      if (ref.current.okOff) { ref.current.okOff(); ref.current.okOff = null; }
      if (ref.current.bkOff) { ref.current.bkOff(); ref.current.bkOff = null; }
      if (!user) { ref.current.col = null; setState({ mode: 'signin', settings: fillSettings(null), days: {}, error: '', user: null, okikae: null, books: [] }); return; }
      setState(function (s) { return Object.assign({}, s, { mode: 'loading', user: { name: user.displayName || '', email: user.email || '' } }); });
      var col = fbDb.collection('users').doc(user.uid).collection('data');
      ref.current.col = col;
      ref.current.okOff = watchOkikae(user.uid, setState);
      ref.current.bkOff = watchBooks(user.uid, setState);
      ref.current.unsub = col.onSnapshot(function (snap) {
        var days = {}, settings = null, inbox = [], koyanagi = [], shopping = null;
        snap.docs.forEach(function (d) {
          var v = d.data(); if (!v) return;
          if (d.id === 'settings') settings = v;
          else if (d.id === 'inbox') inbox = Array.isArray(v.items) ? v.items : [];
          else if (d.id === 'koyanagi') koyanagi = Array.isArray(v.items) ? v.items : [];
          else if (d.id === 'shopping') shopping = v;
          else if (d.id.indexOf('d-') === 0) days[d.id.slice(2)] = v;
        });
        setState(function (s) { return Object.assign({}, s, { mode: 'db', settings: fillSettings(settings), days: days, inbox: inbox, koyanagi: koyanagi, shopping: fillShopping(shopping), error: '', user: { name: user.displayName || '', email: user.email || '' } }); });
      }, function (err) {
        setState(function (s) { return Object.assign({}, s, { mode: s.mode === 'loading' ? 'signin' : s.mode, error: 'データを読み込めませんでした（' + ((err && err.code) || 'エラー') + '）。Firebaseのルール設定を確認してください。' }); });
      });
    });
    return function () { offAuth(); if (ref.current.unsub) ref.current.unsub(); if (ref.current.okOff) { ref.current.okOff(); ref.current.okOff = null; } if (ref.current.bkOff) { ref.current.bkOff(); ref.current.bkOff = null; } };
  }, []);

  function persistLocal(next) { lsSet({ settings: next.settings, days: next.days, inbox: next.inbox || [], koyanagi: next.koyanagi || [], shopping: fillShopping(next.shopping) }); }
  function setShopping(updater) {
    setState(function (s) {
      var copy = JSON.parse(JSON.stringify(fillShopping(s.shopping)));
      var sh = updater(copy) || copy;
      var next = Object.assign({}, s, { shopping: sh });
      if (s.mode === 'db') write('shopping', sh); else persistLocal(next);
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
  function write(docId, data) {
    var q = ref.current.queue;
    var prev = q[docId] || Promise.resolve();
    q[docId] = prev.then(function () { return ref.current.col.doc(docId).set(JSON.parse(JSON.stringify(data))); }).catch(function () {
      setState(function (s) { return Object.assign({}, s, { error: '保存できませんでした。通信を確認してもう一度お試しください。' }); });
    });
  }
  function setDay(date, updater) {
    setState(function (s) {
      var cur = s.days[date] ? JSON.parse(JSON.stringify(s.days[date])) : emptyDay(date);
      var nextDay = updater(cur) || cur;
      delete nextDay.meals; delete nextDay.weight;
      var days = Object.assign({}, s.days); days[date] = nextDay;
      var next = Object.assign({}, s, { days: days });
      if (s.mode === 'db') write('d-' + date, nextDay); else persistLocal(next);
      return next;
    });
  }
  function setSettings(updater) {
    setState(function (s) {
      var copy = JSON.parse(JSON.stringify(s.settings));
      var ns = updater(copy) || copy;
      var next = Object.assign({}, s, { settings: ns });
      if (s.mode === 'db') write('settings', ns); else persistLocal(next);
      return next;
    });
  }
  function importAll(data) {
    setState(function (s) {
      var next = Object.assign({}, s, { settings: fillSettings(data.settings), days: data.days || {}, inbox: data.inbox || [], koyanagi: Array.isArray(data.koyanagi) ? data.koyanagi : (s.koyanagi || []), shopping: fillShopping(data.shopping || s.shopping) });
      if (s.mode === 'db') {
        write('settings', next.settings);
        write('inbox', { items: next.inbox });
        write('koyanagi', { items: next.koyanagi });
        write('shopping', next.shopping);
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
  return { state: state, setDay: setDay, setSettings: setSettings, setInbox: setInbox, setKoyanagi: setKoyanagi, setShopping: setShopping, importAll: importAll, clearError: clearError, signIn: signIn, signOut: signOut, useLocalOnly: useLocalOnly, useCloud: useCloud };
}
