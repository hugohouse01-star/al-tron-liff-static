/*
 * 鋁創賓果 LINE 頁外殼（event-liff-1）：LINE 初始化＋同時叫醒伺服器（ping，順便問要載哪一版內容）→ 載 rules-<n>.js、app-<n>.js。照點餐外殼的做法。
 *   ping 8 秒、20 秒沒回就再叫一次，誰先回用誰；40 秒都沒回 ⇒ 寫「連不到」。身分憑證（idToken）只在開頁送一次，換成伺服器發的通行證。
 */
(function () {
  'use strict';
  var LIFF_ID = '2012025322-1BVOK5vs';
  var GAS_URL = 'https://script.google.com/macros/s/AKfycbyyd685FDcU6xfr8AwR3ZbBLQdGRk1QdPyiGY8fwWT3KKtL_T20Wl1wepV2rqgQGahY/exec';
  var BT = { en: { a: 'Connecting to LINE…', b: 'Connecting to the server…', c: 'Loading page…', d: 'Cannot reach the server. Close this page and open it again from LINE.', e: 'The page could not be loaded. Please open it again.', f: 'LINE could not start: ' },
             th: { a: 'กำลังเชื่อมต่อ LINE…', b: 'กำลังเชื่อมต่อเซิร์ฟเวอร์…', c: 'กำลังโหลดหน้า…', d: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาปิดหน้านี้แล้วเปิดใหม่จาก LINE', e: 'โหลดหน้าไม่ได้ กรุณาเปิดใหม่', f: 'เริ่ม LINE ไม่สำเร็จ: ' },
             zh: { a: '連線 LINE 中…', b: '連線伺服器中…', c: '載入頁面中…', d: '連不到伺服器，請關掉這一頁，再從 LINE 打開', e: '頁面內容載不到，請再開一次', f: 'LINE 初始化失敗：' } };
  var LG = String(navigator.language || '');
  function W(k) { var x = LG.toLowerCase(); return BT[/^th/.test(x) ? 'th' : /^zh/.test(x) || !x ? 'zh' : 'en'][k]; }
  function status(t, bad) { var e = document.getElementById('status'); e.hidden = false; e.textContent = t; e.className = bad ? 'hint warn' : 'empty'; }
  function ping() {
    return fetch(GAS_URL + '?api=liff', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: '{"action":"ping"}' })
      .then(function (r) { return r.json(); }).then(function (p) { return p && p.success && /^\d{1,3}$/.test(String(p.v)) ? String(p.v) : null; }, function () { return null; });
  }
  var verP = new Promise(function (resolve) {
    var got = false, end = function (v) { if (!got) { got = true; resolve(v); } }, one = function () { ping().then(function (v) { if (v) end(v); }); };
    one();
    [8000, 20000].forEach(function (ms) { setTimeout(function () { if (!got) one(); }, ms); });
    setTimeout(function () { end(null); }, 40000);
  });
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.appendChild(s); }); }
  if (!window.liff) { status(W('d'), true); return; }
  status(W('a'));
  liff.init({ liffId: LIFF_ID }).then(function () {
    try { LG = String(liff.getLanguage() || LG); } catch (e) {}
    if (!liff.isLoggedIn()) { liff.login({ redirectUri: location.href }); return; }   // 電腦瀏覽器打開時走 LINE 登入
    status(W('b'));
    return verP.then(function (v) {
      if (!v) { status(W('d'), true); return; }
      window.EVENT_BOOT = { GAS_URL: GAS_URL, liff: liff, lang: LG };
      status(W('c'));
      return load('rules-' + v + '.js').then(function () { return load('app-' + v + '.js'); }).catch(function () { status(W('e'), true); });
    });
  }).catch(function (e) { status(W('f') + String(e && e.code || '') + ' ' + String(e && e.message || e).substring(0, 120), true); });
})();
