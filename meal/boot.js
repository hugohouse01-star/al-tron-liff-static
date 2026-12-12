/*
 * 點餐系統 LINE 頁外殼（meal-liff-11，v0.9.0）：LIFF 初始化 → 同時叫醒點餐伺服器（ping，順便問要載哪一版內容）→ 載 app-<版號>.js。
 *   v0.9.0：LINE 初始化好就同時送開頁的 init（不等版號、不等頁面程式），放在 MEAL_BOOT.initP；app-9.js 起第一次 init 先用它（15 秒沒回＝作廢，頁面照舊自己送）。舊的 app-8.js 不看它（退版沒影響）。
 *   不存任何身分資料；身分憑證（idToken）每個請求都跟 LINE 現拿（app-<n>.js 裡）。畫面一律 textContent。
 *   v0.8.2：ping 等太久（開頁後 8 秒、20 秒）就再叫一次，誰先回就用誰；開頁 40 秒還沒拿到版號 ⇒ 寫「連不到」（以前只叫一次、沒有時間上限，卡住就一直停在「載入中」）；
 *           畫面寫現在卡在哪一段；各段花幾毫秒放 MEAL_BOOT.tm，app-7.js 起會帶給伺服器記下來（只有時間、次數，沒有身分資料）。
 */
(function () {
  'use strict';
  //  v0.10.0（meal-liff-12）：畫面上的狀態字照手機／LINE 的語言（中／英／泰，其他語言用英文）；LINE 初始化好之後改用 LINE 的語言，並交給 app（MEAL_BOOT.lang）
  var BT = { en: { '伺服器回應比較慢，再叫一次…': 'The server is slow, trying again…', 'LINE 的程式沒有載入，請關掉這一頁再從 LINE 打開': 'LINE could not be loaded: close this page and open it again from LINE', '連線 LINE 中…': 'Connecting to LINE…', '登入 LINE 中…': 'Signing in to LINE…', '連線伺服器中…': 'Connecting to the server…', '連不到點餐伺服器，請關掉這一頁，稍後再從 LINE 打開': 'Cannot reach the meal server: close this page and try again later from LINE', '載入頁面中…': 'Loading page…', '頁面內容載不到，請稍後再開一次': 'Could not load the page, please open it again later', 'LINE 初始化失敗：': 'LINE failed to start: ' },
             th: { '伺服器回應比較慢，再叫一次…': 'เซิร์ฟเวอร์ตอบช้า กำลังลองใหม่…', 'LINE 的程式沒有載入，請關掉這一頁再從 LINE 打開': 'โหลด LINE ไม่ได้ กรุณาปิดหน้านี้แล้วเปิดใหม่จาก LINE', '連線 LINE 中…': 'กำลังเชื่อมต่อ LINE…', '登入 LINE 中…': 'กำลังเข้าสู่ระบบ LINE…', '連線伺服器中…': 'กำลังเชื่อมต่อเซิร์ฟเวอร์…', '連不到點餐伺服器，請關掉這一頁，稍後再從 LINE 打開': 'เชื่อมต่อเซิร์ฟเวอร์สั่งอาหารไม่ได้ กรุณาปิดหน้านี้แล้วลองใหม่ภายหลังจาก LINE', '載入頁面中…': 'กำลังโหลดหน้า…', '頁面內容載不到，請稍後再開一次': 'โหลดหน้าไม่ได้ กรุณาเปิดใหม่ภายหลัง', 'LINE 初始化失敗：': 'เริ่ม LINE ไม่สำเร็จ: ' } };
  var LG = '';
  function langOf(x) { x = String(x || '').toLowerCase(); return /^th/.test(x) ? 'th' : /^zh/.test(x) || !x ? 'zh' : 'en'; }
  try { LG = String(navigator.language || ''); } catch (eN) { LG = ''; }
  function W(t) { var d = BT[langOf(LG)]; return d && Object.prototype.hasOwnProperty.call(d, t) ? d[t] : t; }
  var LIFF_ID = '2012025322-vLggdapT';   // 「鋁創點餐」通道底下的正式入口「點餐」；推送的 bat 會檢查
  var GAS_URL = 'https://script.google.com/macros/s/AKfycbzw8iqSiZ9xdiCR3baICTBXZwFCT0L7lCvt56GRcg7XJ4mutieiQhUt7YnALnkSuTwp/exec';
  var PING_AGAIN_MS = [8000, 20000];      // 開頁後這些時間點 ping 還沒回 ⇒ 再叫一次（前面那幾下不取消，誰先回用誰）
  var PING_GIVE_UP_MS = 40000;            // 開頁後這麼久還沒有任何一下回版號 ⇒ 放棄（回應卡在路上的 fetch 不會自己失敗，要有總期限）
  var EARLY_INIT_MS = 15000;              // v0.9.0：先送的 init 這麼久沒回 ⇒ 作廢（頁面自己再送）
  var T0 = Date.now(), tm = { liff: -1, ver: -1, pings: 1 }, onServer = false;   // onServer：畫面正在寫「等伺服器」（LINE 那邊出錯時不會被「再叫一次」蓋掉）
  var $ = function (id) { return document.getElementById(id); };
  function status(t, bad) { var e = $('status'); if (!e) return; e.textContent = t; e.className = bad ? 'hint warn' : 'muted'; }
  function ping() {
    return fetch(GAS_URL + '?api=liff', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: '{"action":"ping"}' })
      .then(function (r) { return r.json(); })
      .then(function (p) { return p && p.success && /^\d{1,3}$/.test(String(p.v)) ? String(p.v) : null; }, function () { return null; });
  }
  //  叫醒伺服器跟 LINE 初始化同時做（開頁只多打這一下；規格 3.1 速度目標）；誰先回一個版號就用誰
  var verP = new Promise(function (resolve) {
    var left = 1 + PING_AGAIN_MS.length, got = false;
    var end = function (v) { if (got) return; got = true; resolve(v); };
    var one = function () { ping().then(function (v) { left--; if (v) end(v); else if (left === 0) end(null); }); };
    one();
    PING_AGAIN_MS.forEach(function (ms) { setTimeout(function () { if (got) return; tm.pings++; if (onServer) status(W('伺服器回應比較慢，再叫一次…')); one(); }, ms); });
    setTimeout(function () { end(null); }, PING_GIVE_UP_MS);
  });
  if (!window.liff) { status(W('LINE 的程式沒有載入，請關掉這一頁再從 LINE 打開'), true); return; }
  status(W('連線 LINE 中…'));
  liff.init({ liffId: LIFF_ID }).then(function () {
    tm.liff = Date.now() - T0;
    try { LG = String(liff.getLanguage() || LG); } catch (eG) {}
    if (!liff.isLoggedIn()) { status(W('登入 LINE 中…')); liff.login({ redirectUri: location.href }); return; }
    onServer = true; status(W('連線伺服器中…'));
    //  v0.9.0：同時先送開頁的 init（跟 app 第一次送的內容一樣：預設那一團、看得懂多團）；拿不到身分憑證就不送（頁面自己會處理登入）
    //    只有上次伺服器說要載 9 版以上（看得懂先送的 init）才先送：伺服器還是舊版（先推 LINE 頁的空窗、退版之後）就不多打一次 init
    //    initP ⇒ { t: 回應文字或 null, ms: 送出到回來（或作廢）幾毫秒, why: ok／timeout／fail, late: 作廢之後還在路上的那一次（Promise，回來的是文字或 null） }
    var initP = null, initT0 = Date.now(), lastV = 0;
    try { lastV = Number(localStorage.getItem('meal_v')) || 0; } catch (eV) { lastV = 0; }
    try {
      var tok = lastV >= 9 ? liff.getIDToken() : null;
      if (tok) initP = new Promise(function (resolve) {
        var over = false, end = function (t, why) { if (!over) { over = true; resolve({ t: t, ms: Date.now() - initT0, why: why, late: why === 'timeout' ? raw : null }); } };
        var raw = fetch(GAS_URL + '?api=liff', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'init', idToken: tok, reqId: '', args: { pick: '', m: 1 } }) })
          .then(function (r) { return r.text(); }).then(function (t) { end(t, 'ok'); return t; }, function () { end(null, 'fail'); return null; });
        setTimeout(function () { end(null, 'timeout'); }, EARLY_INIT_MS);
      });
    } catch (eT) { initP = null; }
    return verP.then(function (p) {
      tm.ver = Date.now() - T0; onServer = false;
      if (!p) { status(W('連不到點餐伺服器，請關掉這一頁，稍後再從 LINE 打開'), true); return; }   // 三次都沒拿到版號（以前會去載 app-1.js，那是很舊的版本）
      var v = p;
      try { localStorage.setItem('meal_v', v); } catch (eS) {}
      window.MEAL_BOOT = { GAS_URL: GAS_URL, liff: liff, t0: T0, tm: tm, initP: initP, initT0: initT0, lang: LG };   // lang：app-10.js 起拿來決定開頁時的語言（舊的 app 不看）
      status(W('載入頁面中…'));
      var s = document.createElement('script');
      s.src = 'app-' + v + '.js?b=3';   // ?b＝推送版號（meal-liff-3）：LINE 內建瀏覽器快取舊檔時換版就會重抓
      s.addEventListener('error', function () { status(langOf(LG) === 'zh' ? '頁面內容載不到（app-' + v + '.js），請稍後再開一次' : W('頁面內容載不到，請稍後再開一次') + ' (app-' + v + '.js)', true); });   // 中文跟以前一字不差
      document.body.appendChild(s);
    });
  }).catch(function (e) { onServer = false; status(W('LINE 初始化失敗：') + String(e && e.code || '') + ' ' + String(e && e.message || e).substring(0, 120), true); });
})();
