/*
 * 鋁創賓果 LINE 頁外殼（event-liff-2）。開頁要做的事同時跑，不排隊：
 *   ① 叫醒伺服器（ping，順便問要載哪一版內容）② LINE 初始化 → 一好就把身分送出去拿資料（first）③ 內容檔 rules-<n>.js、app-<n>.js。
 *   這支手機上次開過：不等 ①②，先載內容、用上次存在手機裡的資料把畫面畫出來（標「更新中」、不能按），新資料到了再換掉。
 *   ping 8 秒、20 秒沒回就再叫一次，誰先回用誰；40 秒都沒回 ⇒ 寫「連不到」。身分憑證（idToken）只在開頁送一次，換成伺服器發的通行證。
 */
(function () {
  'use strict';
  var LIFF_ID = '2012025322-1BVOK5vs';
  var GAS_URL = 'https://script.google.com/macros/s/AKfycbyyd685FDcU6xfr8AwR3ZbBLQdGRk1QdPyiGY8fwWT3KKtL_T20Wl1wepV2rqgQGahY/exec';
  var BT = { en: { a: 'Connecting to LINE…', b: 'Connecting to the server…', c: 'Loading page…', d: 'Cannot reach the server. Close this page and open it again from LINE.', e: 'The page could not be loaded. Please open it again.', f: 'LINE could not start: ' },
             th: { a: 'กำลังเชื่อมต่อ LINE…', b: 'กำลังเชื่อมต่อเซิร์ฟเวอร์…', c: 'กำลังโหลดหน้า…', d: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาปิดหน้านี้แล้วเปิดใหม่จาก LINE', e: 'โหลดหน้าไม่ได้ กรุณาเปิดใหม่', f: 'เริ่ม LINE ไม่สำเร็จ: ' },
             zh: { a: '連線 LINE 中…', b: '連線伺服器中…', c: '載入頁面中…', d: '連不到伺服器，請關掉這一頁，再從 LINE 打開', e: '頁面內容載不到，請再開一次', f: 'LINE 初始化失敗：' } };
  var LG = String(navigator.language || ''), loaded = '', dead = false;
  function W(k) { var x = LG.toLowerCase(); return BT[/^th/.test(x) ? 'th' : /^zh/.test(x) || !x ? 'zh' : 'en'][k]; }
  function app() { return window.EVENT_APP; }
  function status(t, bad) { if (app() && !bad) return; if (bad) { dead = true; if (window.EVENT_BOOT) window.EVENT_BOOT.dead = t; } if (bad && app() && app().fail) { app().fail(t); return; } var e = document.getElementById('status'); e.hidden = false; e.textContent = t; e.className = bad ? 'hint warn' : 'empty'; }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function put(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function post(body, ms) {
    var ctl = new AbortController(), tm = ms ? setTimeout(function () { ctl.abort(); }, ms) : 0;
    return fetch(GAS_URL + '?api=liff', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal })
      .then(function (r) { return r.json(); }).then(function (j) { clearTimeout(tm); return j; }, function (e) { clearTimeout(tm); throw e; });
  }
  /** 這支手機現在登入的是哪個 LINE（從身分憑證看；只用來對「上次的資料是不是同一個人的」） */
  function who() { try { return (/"sub"\s*:\s*"([^"]+)"/.exec(atob(liff.getIDToken().split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) || [])[1] || ''; } catch (e) { return ''; } }
  function ping() { return post({ action: 'ping' }).then(function (p) { return p && p.success && /^\d{1,3}$/.test(String(p.v)) ? String(p.v) : null; }, function () { return null; }); }
  var verP = new Promise(function (resolve) {
    var got = false, end = function (v) { if (!got) { got = true; resolve(v); } }, one = function () { ping().then(function (v) { if (v) end(v); }); };
    one();
    [8000, 20000].forEach(function (ms) { setTimeout(function () { if (!got) one(); }, ms); });
    setTimeout(function () { end(null); }, 40000);
  });
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.appendChild(s); }); }
  function load(v) { loaded = v; return script('rules-' + v + '.js').then(function () { return script('app-' + v + '.js'); }); }
  if (!window.liff) { status(W('d'), true); return; }
  status(W('a'));
  var ready = liff.init({ liffId: LIFF_ID }).then(function () {
    try { LG = String(liff.getLanguage() || LG); } catch (e) {}
    window.EVENT_BOOT.lang = LG;
    window.EVENT_BOOT.sub = who();
    if (!liff.isLoggedIn()) { liff.login({ redirectUri: location.href }); return new Promise(function () {}); }   // 電腦瀏覽器打開時走 LINE 登入
    status(W('b'));
  });
  ready.catch(function (e) { status(W('f') + String(e && e.code || '') + ' ' + String(e && e.message || e).substring(0, 120), true); });
  var first = ready.then(function () { return post({ action: 'init', idToken: liff.getIDToken(), args: { ev: '' }, reqId: '' }, 15000); }).then(function (r) { if (r) r.at0 = Date.now(); return r; });
  first.catch(function () {});   // 失敗由內容檔接手重試
  var snap = get('event_snap'), ver = get('event_ver');
  if (!snap || typeof snap.v !== 'string' || !/^\d{1,3}$/.test(snap.v) || snap.v !== ver || !snap.d || !snap.d.ev) snap = null;   // 版本換過的舊資料不用
  window.EVENT_BOOT = { GAS_URL: GAS_URL, liff: liff, lang: LG, ready: ready, first: first, snap: snap };
  var snapP = snap ? load(snap.v).catch(function () { loaded = ''; window.EVENT_BOOT.snap = null; }) : null;   // 載不到 ⇒ 下面照一般的方式再載一次
  verP.then(function go(v) {
    if (dead) return;
    if (!v) { if (!loaded) status(W('d'), true); else if (snapP) snapP.then(function () { if (!loaded) status(W('d'), true); }); return; }
    put('event_ver', v);
    if (loaded === v) { var q = snapP; snapP = null; if (q) q.then(function () { if (!loaded) go(v); }); return; }
    if (loaded) { ready.then(function () { if (!(app() && app().ok && app().ok())) location.reload(); }); return; }   // 內容換版了：還沒開始用就重載；已經在用就下次再換
    return ready.then(function () { status(W('c')); return load(v).catch(function () { status(W('e'), true); }); });
  });
})();
