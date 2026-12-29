/*
 * 鋁創賓果 LINE 頁內容（event-liff-2）。同仁：填卡、送卡、看現場；主持人：抽號、記錄領獎。
 *   連線數、差哪一號、誰能領，都由手機用 rules-1.js 算（跟伺服器同一份），伺服器只回「號碼、剩餘獎項、得獎名單」。
 *   現場每 8 秒問一次（各自錯開）；切到背景就停、回來馬上問。
 *   開頁：外殼已經先把身分送出去了（B.first），這裡接結果；有上次的資料（B.snap）就先畫出來、標「更新中」、不能按。
 *   主持人的每一步先存在手機（localStorage）再送，沒網路照常主持，連上線照順序補送；同一步送幾次都只算一次。
 */
(function () {
  'use strict';
  var B = window.EVENT_BOOT, G = window.BINGO, VER = '2', SNAP = 'event_snap', POLL_LIVE = 8000, POLL_IDLE = 30000, TIMEOUT = 15000;
  var S = { ticket: '', d: null, live: null, tab: '', at: 0, err: '', photos: null, busy: false, h: null, seenDraw: -1, snap: false };
  var X = {   // 中文是鍵；{0}{1} 代換
    '填卡截止 {0}': ['Fill in before {0}', 'กรอกก่อน {0}'], '你有 {0} 張卡，填好 {1} 張': ['You have {0} card(s), {1} filled in', 'คุณมีการ์ด {0} ใบ กรอกแล้ว {1} ใบ'],
    '時間到還沒填的，系統會幫你隨機填。': ['Cards still empty at the deadline are filled at random.', 'การ์ดที่ยังไม่กรอกเมื่อหมดเวลา ระบบจะสุ่มให้'], '填卡時間已截止，等待鎖卡。': ['Fill-in time is over. Waiting for the cards to be locked.', 'หมดเวลากรอกแล้ว รอระบบล็อกการ์ด'],
    '卡片已鎖定，等待抽獎開始。': ['Cards are locked. Waiting for the draw to start.', 'การ์ดถูกล็อกแล้ว รอเริ่มจับรางวัล'], '我的卡': ['My cards', 'การ์ดของฉัน'], '獎項': ['Prizes', 'รางวัล'], '現場': ['Live', 'สด'], '得獎名單': ['Winners', 'ผู้ได้รางวัล'], '主持': ['Host', 'พิธีกร'],
    '還沒填': ['Empty', 'ยังไม่กรอก'], '已填好': ['Done', 'เรียบร้อย'], '系統補號': ['Auto', 'ระบบสุ่ม'], '填卡': ['Fill in', 'กรอก'], '修改': ['Edit', 'แก้ไข'], '全部還沒填的一鍵隨機': ['Fill all empty cards at random', 'สุ่มการ์ดที่ว่างทั้งหมด'], '送卡給同事': ['Give cards to a colleague', 'ยกการ์ดให้เพื่อนร่วมงาน'],
    '你沒有卡片。': ['You have no cards.', 'คุณไม่มีการ์ด'], '第 {0} 張': ['Card {0}', 'ใบที่ {0}'], '點一格，再點下面的號碼（1～50，不能重複）': ['Tap a square, then a number below (1–50, no repeats)', 'แตะช่อง แล้วแตะตัวเลขด้านล่าง (1–50 ห้ามซ้ำ)'],
    '其餘隨機填滿': ['Fill the rest at random', 'สุ่มช่องที่เหลือ'], '全部重選': ['Clear all', 'ล้างทั้งหมด'], '清除這格': ['Clear square', 'ล้างช่องนี้'], '儲存': ['Save', 'บันทึก'], '取消': ['Cancel', 'ยกเลิก'], '確定': ['OK', 'ตกลง'], '還差 {0} 格': ['{0} square(s) left', 'เหลืออีก {0} ช่อง'],
    '已儲存': ['Saved', 'บันทึกแล้ว'], '改到一半還沒儲存，要放棄嗎？': ['Your changes are not saved. Discard them?', 'ยังไม่ได้บันทึก ต้องการทิ้งหรือไม่'], '放棄': ['Discard', 'ทิ้ง'], '送給誰': ['Give to', 'ให้ใคร'], '請選擇': ['Choose', 'เลือก'], '要送哪幾張': ['Which cards', 'การ์ดใบไหน'], '送出': ['Give', 'ส่ง'],
    '確定要送 {1} 張卡給 {0} 嗎？\n送出後就是他的，拿不回來（可以請他送回來）。': ['Give {1} card(s) to {0}?\nThey will belong to {0}. You cannot take them back yourself.', 'ยกการ์ด {1} ใบให้ {0} ใช่ไหม\nเมื่อส่งแล้วจะเป็นของ {0} และเอาคืนเองไม่ได้'], '送出去了': ['Given', 'ส่งแล้ว'], '請選對象和卡片': ['Choose a person and at least one card', 'กรุณาเลือกคนและการ์ด'],
    '贈送紀錄': ['Gift record', 'ประวัติการยกการ์ด'], '送給 {0} {1} 張': ['Gave {1} to {0}', 'ให้ {0} {1} ใบ'], '{0} 送你 {1} 張': ['{0} gave you {1}', '{0} ให้คุณ {1} ใบ'],
    '第 {0} 號': ['Number {0}', 'ครั้งที่ {0}'], '還沒開始抽': ['No numbers yet', 'ยังไม่เริ่มจับ'], '已抽 {0} 個，還有 {1} 個': ['{0} drawn, {1} left', 'ออกแล้ว {0} เหลือ {1}'], '最近': ['Recent', 'ล่าสุด'], '已抽號碼': ['Numbers drawn', 'หมายเลขที่ออก'],
    '{0} 線': ['{0} line(s)', '{0} แถว'], '中 {0} 個': ['{0} hit(s)', 'ถูก {0}'], '差 {0}': ['Need {0}', 'ขาด {0}'], '你可以領獎！': ['You can claim a prize!', 'คุณรับรางวัลได้!'], '要領的話，請在抽下一號之前告訴主持人；想拚大獎就不用說。': ['To claim, tell the host before the next number is drawn. To keep playing for a bigger prize, do nothing.', 'ถ้าจะรับ ให้บอกพิธีกรก่อนจับหมายเลขถัดไป ถ้าจะลุ้นรางวัลใหญ่กว่า ไม่ต้องบอก'],
    '恭喜你得獎！': ['Congratulations, you won!', 'ยินดีด้วย คุณได้รางวัล!'], '剩 {0}／{1}': ['{0}/{1} left', 'เหลือ {0}/{1}'], '參加獎': ['Participation prize', 'รางวัลปลอบใจ'], '還沒有人得獎': ['No winners yet', 'ยังไม่มีผู้ได้รางวัล'], '還沒有獎項': ['No prizes yet', 'ยังไม่มีรางวัล'],
    '更新於 {0}': ['Updated {0}', 'อัปเดต {0}'], '立即更新': ['Update now', 'อัปเดตเลย'], '連線不穩，畫面停在 {0}，會自動再試': ['Weak connection. Showing data from {0}; retrying.', 'สัญญาณไม่ดี ข้อมูลเมื่อ {0} กำลังลองใหม่'], '抽出 {0} 號': ['Number {0}!', 'หมายเลข {0}!'],
    '活動已結束，謝謝參加。': ['The event has ended. Thank you!', 'กิจกรรมจบแล้ว ขอบคุณ'], '目前沒有你可以參加的活動。': ['There is no event for you right now.', 'ขณะนี้ไม่มีกิจกรรมสำหรับคุณ'], '目前暫停使用，請稍後再試。': ['Temporarily closed. Please try again later.', 'ปิดชั่วคราว กรุณาลองใหม่ภายหลัง'],
    '網路不通，請稍後再試': ['No connection. Please try again.', 'ไม่มีสัญญาณ กรุณาลองใหม่'], '彩排': ['Rehearsal', 'ซ้อม'], '處理中…': ['Working…', 'กำลังดำเนินการ…'], '載入中…': ['Loading…', 'กำลังโหลด…'], '重新整理': ['Reload', 'โหลดใหม่'],
    '更新中…（先顯示 {0} 的資料）': ['Updating… (showing data from {0})', 'กำลังอัปเดต… (ข้อมูลเมื่อ {0})'], '連不到伺服器，這是 {0} 的資料。': ['Cannot reach the server. This is from {0}.', 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ นี่คือข้อมูลเมื่อ {0}'],
    '還剩 {0} 天 {1} 小時': ['{0} day(s) {1} h left', 'เหลือ {0} วัน {1} ชม.'], '還剩 {0} 小時 {1} 分': ['{0} h {1} min left', 'เหลือ {0} ชม. {1} นาที'], '還剩 {0} 分鐘': ['{0} min left', 'เหลือ {0} นาที'],
    'E:FILL_OVER': ['Fill-in time is over.', 'หมดเวลากรอกแล้ว'], 'E:NOT_FILLING': ['Cards can no longer be changed.', 'ไม่สามารถแก้ไขการ์ดได้แล้ว'], 'E:NOT_YOURS': ['This card is no longer yours. Please reload.', 'การ์ดนี้ไม่ใช่ของคุณแล้ว กรุณาโหลดใหม่'], 'E:LINE_NOT_BOUND': ['Please link your LINE to the AL-TRON official account first (ask an administrator).', 'กรุณาผูก LINE กับบัญชีทางการ AL-TRON ก่อน (ติดต่อผู้ดูแล)'],
    'E:LINE_BIND_BROKEN': ['There is a problem with your LINE link. Please contact an administrator.', 'การผูก LINE มีปัญหา กรุณาติดต่อผู้ดูแล'], 'E:PERM_DENIED': ['This account cannot be used here.', 'บัญชีนี้ใช้งานไม่ได้'], 'E:TICKET_EXPIRED': ['This page has been open too long. Close it and open it again from LINE.', 'เปิดหน้านี้นานเกินไป กรุณาปิดแล้วเปิดใหม่จาก LINE'], 'E:LIFF_TOKEN_EXPIRED': ['This page has been open too long. Close it and open it again from LINE.', 'เปิดหน้านี้นานเกินไป กรุณาปิดแล้วเปิดใหม่จาก LINE'],
    'E:*': ['Something went wrong. Please try again.', 'เกิดข้อผิดพลาด กรุณาลองใหม่']
  };
  function phoneLang() { return /^th/i.test(B.lang || '') ? 'th' : !B.lang || /^zh/i.test(B.lang) ? 'zh' : 'en'; }
  var LANG = phoneLang();   // 登入前先照手機語言；登入後照 Portal
  function T(k) { var a = arguments, d = X[k], s = LANG === 'zh' || !d ? k : d[LANG === 'th' ? 1 : 0]; return s.replace(/\{(\d)\}/g, function (m, n) { return a[Number(n) + 1]; }); }
  function errMsg(e) { if (!e || e.net) return T('網路不通，請稍後再試'); return LANG === 'zh' ? (e.message || '發生錯誤') : T(X['E:' + e.errorCode] ? 'E:' + e.errorCode : 'E:*'); }

  /* ---------- 小工具 ---------- */
  function $(id) { return document.getElementById(id); }
  function h(tag, cls, kids, on) {
    var e = document.createElement(tag); if (cls) e.className = cls;
    (Array.isArray(kids) ? kids : [kids]).forEach(function (k) { if (k === null || k === undefined || k === false || k === '') return; e.appendChild(k.nodeType ? k : document.createTextNode(String(k))); });
    if (on) { e.type = 'button'; e.addEventListener('click', on); }
    return e;
  }
  function btn(t, cls, on, off) { var b = h('button', 'b ' + (cls || ''), t, on); if (off) b.disabled = true; return b; }
  function fill(e, kids) { while (e.firstChild) e.removeChild(e.firstChild); kids.forEach(function (k) { if (k) e.appendChild(k); }); }
  function toast(t, bad) { var e = $('toast'); e.textContent = t; e.className = bad ? 'err' : ''; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(function () { e.style.display = 'none'; }, bad ? 6000 : 2200); }
  function dlg(title, body, acts) { var fresh = $('dlg').hidden; $('dlgT').textContent = title; fill($('dlgB'), Array.isArray(body) ? body : [h('div', 'msg', body)]); fill($('dlgA'), acts); $('dlg').hidden = false; if (fresh) $('dlg').firstChild.scrollTop = 0; }   // 重畫同一個對話框時不跳回最上面
  function shut() { $('dlg').hidden = true; }
  function ask(title, msg, yes, on) { dlg(title, msg, [btn(T('取消'), '', shut), btn(yes, 'p', function () { shut(); on(); })]); }
  function rid() { var a = new Uint8Array(12), s = ''; crypto.getRandomValues(a); a.forEach(function (x) { s += ('0' + x.toString(16)).slice(-2); }); return s; }
  function rnd() { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }
  function hms(ms) { var d = new Date(ms); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (n) { return ('0' + n).slice(-2); }).join(':'); }
  function keep(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function kept(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

  /* ---------- 連線 ---------- */
  function once(body) {
    var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, TIMEOUT);
    return fetch(B.GAS_URL + '?api=liff', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal })
      .then(function (r) { return r.json(); }).then(function (j) { clearTimeout(tm); return j; }, function () { clearTimeout(tm); throw { net: true }; });
  }
  /** 沒回應或忙線就重送（每個動作重送都只算一次）；tries＝最多幾次 */
  function api(action, args, tries, reqId) {
    var body = { action: action, args: Object.assign({ ev: S.d && S.d.ev ? S.d.ev.id : '' }, args || {}), reqId: reqId || '' }, n = 0;
    if (S.ticket) body.ticket = S.ticket; else { try { body.idToken = B.liff.getIDToken(); } catch (e) {} }
    var go = function () {
      n++;
      return once(body).then(function (r) {
        if (r && r.success) return r;
        if (r && (r.errorCode === 'BUSY' || r.errorCode === 'WRITE_UNCERTAIN') && n < tries) return wait(1500).then(go);
        throw r || { net: true };
      }, function (e) { if (n < tries) return wait(800 * n).then(go); throw e; });
    };
    return go();
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  /** 按鈕動作：同時只做一件，做的時候提示 */
  function act(p) { S.busy = true; toast(T('處理中…')); return p.then(function (r) { S.busy = false; return r; }, function (e) { S.busy = false; toast(errMsg(e), true); if (e && e.errorCode === 'NOT_YOURS' && !S.edit) init(S.d.ev.id, S.tab); throw e; }); }

  /* ---------- 開頁、輪詢 ---------- */
  function tkGet() { try { return sessionStorage.getItem('event_tk') || ''; } catch (e) { return ''; } }
  function tkPut(t) { try { sessionStorage.setItem('event_tk', t); } catch (e) {} }
  /** 第一次：接外殼已經送出去的那一次；斷線或忙線才自己重送 */
  function ask1(want) {
    var p = B.first; B.first = null;
    if (!p || want) return api('init', { ev: want || '' }, 3);
    return p.then(function (r) { if (r && r.success) return r; throw r || { net: true }; }, function () { throw { net: true }; }).catch(function (e) { if (e.net || e.errorCode === 'BUSY') return api('init', { ev: '' }, 2); throw e; });
  }
  function init(want, tab) {
    return ask1(want).catch(function (e) {
      try {   // 電腦瀏覽器開超過一小時：LINE 給的還是舊身分，重新登入一次（在 LINE 裡面不用，重開就是新的）
        if (e && e.errorCode === 'LIFF_TOKEN_EXPIRED' && !tkGet() && B.liff.isInClient && !B.liff.isInClient() && !sessionStorage.getItem('event_relogin')) { sessionStorage.setItem('event_relogin', '1'); B.liff.logout(); B.liff.login({ redirectUri: location.href }); return new Promise(function () {}); }
      } catch (x) {}
      var t = !S.ticket && tkGet();
      if (t && e && (e.errorCode === 'LIFF_TOKEN_EXPIRED' || e.errorCode === 'LIFF_TOKEN_INVALID')) { S.ticket = t; return api('init', { ev: want || '' }, 3); }   // 開超過一小時後重新整理：LINE 身分過期了，用這個分頁還沒過期的通行證
      throw e;
    }).then(function (r) {
      snapOff(); S.ticket = r.ticket; tkPut(r.ticket); try { sessionStorage.removeItem('event_relogin'); } catch (x) {} S.d = r; r.at0 = r.at0 || Date.now(); LANG = r.me.lang === 'en' || r.me.lang === 'th' ? r.me.lang : 'zh';
      $('status').hidden = true; $('who').textContent = r.me.name;
      if (!r.ev) { keep(SNAP, null); S.live = null; end(r.none === 'LIFF_CLOSED' ? T('目前暫停使用，請稍後再試。') : T('目前沒有你可以參加的活動。')); return; }
      $('ttl').textContent = '🎉 ' + r.ev.name + (r.ev.test ? '（' + T('彩排') + '）' : '');
      S.live = null; if (r.live) take(r.live); S.seenDraw = S.live && S.live.draws ? S.live.draws.length : 0;
      if (r.host) hostRestore();
      S.tab = r.ev.status === 'FILL' ? (tab === 'prizes' ? 'prizes' : 'cards') : S.h || (tab === 'host' && r.host) ? 'host' : 'live';
      render(); plan();
    }, function (e) {
      if (S.snap && (!e || e.net || e.errorCode === 'BUSY' || e.errorCode === 'PORTAL_UNAVAILABLE' || e.errorCode === 'UNEXPECTED')) { snapBad(T('連不到伺服器，這是 {0} 的資料。', when(S.at))); return; }   // 舊資料留著給他看，但不能按
      if (S.snap) { snapOff(); S.d = null; S.live = null; keep(SNAP, null); $('who').textContent = ''; $('ttl').textContent = '🎉 鋁創賓果'; }
      if (S.d && S.d.ev && (!e || e.net || e.errorCode === 'BUSY' || e.errorCode === 'PORTAL_UNAVAILABLE' || e.errorCode === 'UNEXPECTED')) { if (S.d.host && !S.h) hostRestore(); S.err = 'net'; render(); plan(); return; }   // 換階段時剛好斷線：留在原畫面、之後自己再試
      var s = $('status'); s.hidden = false; s.className = 'hint warn'; s.textContent = errMsg(e); fill($('root'), [h('div', 'bar', btn(T('重新整理'), 'p', function () { location.reload(); }))]); });
  }
  /* 上次的資料：只給看，不能按；新的到了就整個換掉 */
  function when(ms) { var d = new Date(ms), n = new Date(); return (d.toDateString() === n.toDateString() ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + hms(ms).substring(0, 5); }
  function snapPut() { if (S.snap || !S.d || !S.d.ev) return; var d = Object.assign({}, S.d); delete d.ticket; keep(SNAP, { v: VER, u: B.sub || '', at: S.at || Date.now(), d: d, live: S.live }); }
  function snapShow() {
    var s = B.snap; B.snap = null; S.snapU = s && s.u;
    if (!s || !s.d || !s.d.ev || !s.d.me || !Array.isArray(s.d.cards) || s.v !== VER) return;
    try {
      S.snap = true; S.d = s.d; S.live = s.live || null; S.at = Number(s.at) || 0; LANG = s.d.me.lang === 'en' || s.d.me.lang === 'th' ? s.d.me.lang : 'zh';
      $('who').textContent = s.d.me.name; $('ttl').textContent = '🎉 ' + s.d.ev.name; S.tab = s.d.ev.status === 'FILL' ? 'cards' : 'live';
      $('root').className = 'wait'; $('root').inert = true; render();
      var e = $('status'); e.hidden = false; e.className = 'hint upd'; e.textContent = T('更新中…（先顯示 {0} 的資料）', when(S.at));
    } catch (x) { keep(SNAP, null); snapOff(); S.d = null; S.live = null; fill($('root'), []); }
  }
  /** 這支手機換了 LINE 帳號：上一個人的資料馬上收掉 */
  function snapDrop() { snapOff(); S.d = null; S.live = null; keep(SNAP, null); $('who').textContent = ''; $('ttl').textContent = '🎉 鋁創賓果'; fill($('root'), []); var e = $('status'); e.hidden = false; e.className = 'empty'; e.textContent = T('載入中…'); }
  function snapOff() { S.snap = false; $('root').className = ''; $('root').inert = false; }
  function snapBad(t) { S.snapBad = true; var e = $('status'); e.hidden = false; e.className = 'hint warn upd'; fill(e, [h('div', '', t), h('div', 'bar', btn(T('重新整理'), 'p', function () { location.reload(); }))]); }
  function end(msg) { keep(SNAP, null); clearTimeout(plan.t); stick(null); fill($('root'), [h('div', 'empty', msg)]); }
  function newer(a, b) { return !b || a[0] > b[0] || (a[0] === b[0] && a[1] >= b[1]); }
  /** 收下新的即時狀態；比手上舊的就丟掉 */
  function take(L) {
    if (!L || (S.d && S.d.ev && L.ev !== S.d.ev.id) || (S.live && !newer(L.v, S.live.v))) return false;   // 換活動時，上一個活動慢到的回應不收
    S.live = L; S.at = Date.now(); S.err = '';
    return true;
  }
  function plan(ms) {
    clearTimeout(plan.t);
    if (!S.d || !S.d.ev || S.snap || document.hidden) return;
    var base = S.live && S.live.status === 'LIVE' ? POLL_LIVE : POLL_IDLE;
    plan.t = setTimeout(poll, ms !== undefined ? ms : base * (0.85 + Math.random() * 0.3));
  }
  function poll() {
    if (S.tab === 'host' && S.h) { plan(); return; }   // 主持頁自己會同步
    var id0 = S.d.ev.id;
    api('state', {}, 1).then(function (r) {
      if (!S.d || !S.d.ev || S.d.ev.id !== id0) return;
      var n0 = S.live && S.live.draws ? S.live.draws.length : 0;
      take(r.live);
      if (S.live.status === 'CLOSED') { end(T('活動已結束，謝謝參加。')); return; }
      if (S.live.status !== S.d.ev.status) { init(S.d.ev.id); return; }   // 換階段（鎖卡、開始抽獎）：卡片可能變了，整頁重拿
      if (S.live.draws && S.live.draws.length > n0 && n0 >= 0) toast(T('抽出 {0} 號', S.live.draws[S.live.draws.length - 1]));
      render(); plan();
    }, function (e) {
      if (!S.d || !S.d.ev || S.d.ev.id !== id0) return;
      if (e && e.errorCode === 'TICKET_EXPIRED') { S.ticket = ''; tkPut(''); init(S.d.ev.id); return; }   // 還在一小時內就用 LINE 身分重拿；不行會顯示請重開
      if (!e || e.net || e.errorCode === 'BUSY') { S.err = 'net'; render(); }
      plan();
    });
  }
  document.addEventListener('visibilitychange', function () { if (S.snap) { if (S.snapBad && !document.hidden && navigator.onLine) location.reload(); return; } if (!document.hidden) { if (S.d && S.d.ev && S.d.ev.status === 'FILL' && !S.edit && $('dlg').hidden && !S.busy && Date.now() - S.d.at0 > 5000) init(S.d.ev.id, S.tab); else plan(0); if (S.h) sync(true); wake(); } else clearTimeout(plan.t); });
  function wake() { try { if (navigator.wakeLock && S.live && S.live.status === 'LIVE' && !document.hidden) navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {} }

  /* ---------- 畫面 ---------- */
  function stick(kids) { var e = $('stick'); if (e) e.remove(); if (kids) { var b = h('div', 'stick', h('div', '', kids)); b.id = 'stick'; document.body.appendChild(b); } }
  function render() {
    if (!S.d || !S.d.ev || !$('dlg').hidden && S.edit) return;
    stick(null);
    var st = S.d.ev.status, tabs = st === 'FILL' ? [['cards', '我的卡'], ['prizes', '獎項']] : [['live', '現場'], ['prizes', '獎項'], ['wins', '得獎名單']], out = [];
    if (S.d.host && st !== 'FILL') tabs.push(['host', '主持']);
    if (S.d.events.length > 1) { var sel = h('select', '', S.d.events.map(function (e) { var o = h('option', '', e.name + (e.test ? '（' + T('彩排') + '）' : '')); o.value = e.id; if (e.id === S.d.ev.id) o.selected = true; return o; })); sel.style.marginBottom = '10px'; sel.addEventListener('change', function () { S.h = null; S.photos = null; init(sel.value); }); out.push(sel); }
    out.push(h('div', 'tabs', tabs.map(function (t) { return h('button', 'tab' + (S.tab === t[0] ? ' on' : ''), T(t[1]), function () { S.tab = t[0]; window.scrollTo(0, 0); render(); if (t[0] === 'host') sync(true); else plan(0); }); })));
    if (S.err && S.tab !== 'host') out.push(h('div', 'hint warn', T('連線不穩，畫面停在 {0}，會自動再試', hms(S.at))));
    ({ cards: vCards, prizes: vPrizes, live: vLive, wins: vWins, host: vHost })[S.tab](out);
    fill($('root'), out);
    snapPut(); wake();
  }
  /** 離截止還有幾毫秒（照伺服器的時間）；沒設截止 ⇒ null */
  function leftMs() { var l = S.d.ev.lockAt; return l ? new Date(l.replace(' ', 'T') + ':00+08:00').getTime() - Date.now() - (S.d.now - S.d.at0 || 0) : null; }
  function pastLock() { var m = leftMs(); return m !== null && m <= 0; }
  function leftText(m) { var n = Math.max(1, Math.ceil(m / 60000)), hr = Math.floor(n / 60); return hr >= 24 ? T('還剩 {0} 天 {1} 小時', Math.floor(hr / 24), hr % 24) : hr ? T('還剩 {0} 小時 {1} 分', hr, n % 60) : T('還剩 {0} 分鐘', n); }
  function isFull(c) { return G.cardProblem(c.nums) === ''; }

  /** 一張卡的小圖：中的上色、連成的線深色、差一號就連線的用虛線框 */
  function mini(c, i, draws, opt) {
    opt = opt || {};
    var full = isFull(c), L = full ? G.look(c.nums, draws) : { lines: 0, hits: 0, done: [], near: {} }, D = {}, inDone = {}, near = Object.keys(L.near);
    draws.forEach(function (n) { D[n] = 1; }); L.done.forEach(function (k) { G.LINES[k].forEach(function (p) { inDone[p] = 1; }); });
    var cells = []; for (var p = 0; p < 25; p++) { var n = c.nums[p]; cells.push(h('div', 'c' + (inDone[p] ? ' done' : D[n] ? ' hit' : draws.length && L.near[n] ? ' want' : '') + (n && n === draws[draws.length - 1] ? ' last' : ''), n || '')); }
    var cap = opt.fill ? h('span', full ? 'muted' : '', full ? (c.auto ? T('系統補號') : T('已填好')) : T('還沒填')) : h('b', '', T('{0} 線', L.lines));
    return h('div', 'bc' + (!opt.fill && near.length ? ' near' : ''), [h('div', 'cap', [h('span', '', T('第 {0} 張', i + 1)), cap]), h('div', 'g5', cells),
      opt.fill ? null : h('div', 'muted', T('中 {0} 個', L.hits) + (near.length ? '　' + T('差 {0}', near.slice(0, 6).join('、')) : '')), opt.foot || null]);
  }
  function vCards(out) {
    var cs = S.d.cards, over = pastLock(), left = cs.filter(function (c) { return !isFull(c); }).length;
    if (!cs.length) out.push(h('div', 'empty', T('你沒有卡片。')));
    else {
      var ms = leftMs(), pg = h('i', ''); pg.style.width = Math.round((cs.length - left) / cs.length * 100) + '%';
      out.push(h('div', 'card', [h('h3', '', T('你有 {0} 張卡，填好 {1} 張', cs.length, cs.length - left)), h('div', 'prog', pg), over || ms === null ? null : h('div', 'due' + (left && ms < 86400000 ? ' soon' : ''), leftText(ms)), h('div', 'muted', T('填卡截止 {0}', S.d.ev.lockAt)), h('div', 'muted', over ? T('填卡時間已截止，等待鎖卡。') : T('時間到還沒填的，系統會幫你隨機填。')),
        over ? null : h('div', 'bar', [left ? btn(T('全部還沒填的一鍵隨機'), 'p', allRandom) : null, S.d.people.length ? btn(T('送卡給同事'), '', giftDlg) : null, btn(T('重新整理'), '', function () { init(S.d.ev.id, S.tab); })])]));
      var ord = cs.map(function (c, i) { return { c: c, i: i, f: isFull(c) ? 1 : 0 }; }).sort(function (a, b) { return a.f - b.f || a.i - b.i; });   // 沒填的排前面，張號不變
      out.push(h('div', 'cards', ord.map(function (o) { var c = o.c, i = o.i; return mini(c, i, [], { fill: true, foot: over ? null : h('div', 'bar', btn(isFull(c) ? T('修改') : T('填卡'), 's' + (isFull(c) ? '' : ' p'), function () { edit(c, i); })) }); })));
    }
    if (S.d.gifts.length) out.push(h('div', 'card', [h('h3', '', T('贈送紀錄'))].concat(S.d.gifts.map(function (g) { return h('div', 'row', [h('span', 'l', g.out ? T('送給 {0} {1} 張', g.n, g.cards) : T('{0} 送你 {1} 張', g.n, g.cards)), h('span', 'r muted', g.ts.substring(5, 16))]); }))));
  }
  function save(c, nums) { return api('cardSave', { card: c.id, nums: nums }, 3).then(function () { [c].concat(S.d.cards.filter(function (x) { return x.id === c.id; })).forEach(function (x) { x.nums = nums; x.auto = false; }); keep('event_draft_' + c.id, null); }); }
  function allRandom() {
    if (S.busy) return;
    var todo = S.d.cards.filter(function (c) { return !isFull(c); });
    act(todo.reduce(function (p, c) { return p.then(function () { return save(c, G.fillRandom(kept('event_draft_' + c.id) || c.nums, rnd)); }); }, Promise.resolve())).then(function () { toast(T('已儲存')); render(); }, function () { render(); });
  }
  function edit(c, i) {
    var draft = kept('event_draft_' + c.id), v = [], k, sel = 0;
    for (k = 0; k < 25; k++) v.push(Number((draft || c.nums)[k]) || 0);
    S.edit = true;
    var free = function (from) { for (var a = 0; a < 25; a++) if (!v[(from + a) % 25]) return (from + a) % 25; return -1; };
    sel = Math.max(0, free(0));
    var draw = function () {
      var used = {}, miss = 0; v.forEach(function (n) { if (n) used[n] = 1; else miss++; });
      var pad = []; for (var n = 1; n <= 50; n++) (function (n) { var b = h('button', 'c' + (v[sel] === n ? ' pick' : ''), n, function () { v[sel] = n; keep('event_draft_' + c.id, v); var f = free(sel); if (f >= 0) sel = f; draw(); }); if (used[n] && v[sel] !== n) b.disabled = true; pad.push(b); })(n);
      dlg(T('第 {0} 張', i + 1) + (miss ? '　' + T('還差 {0} 格', miss) : ''), [h('div', 'muted', T('點一格，再點下面的號碼（1～50，不能重複）')),
        h('div', 'g5 ed', v.map(function (n, p) { return h('button', 'c' + (p === sel ? ' sel' : ''), n || '', function () { sel = p; draw(); }); })), h('div', 'pad', pad),
        h('div', 'bar', [btn(T('其餘隨機填滿'), 's', function () { v = G.fillRandom(v, rnd); keep('event_draft_' + c.id, v); draw(); }, !miss), btn(T('清除這格'), 's', function () { v[sel] = 0; keep('event_draft_' + c.id, v); draw(); }, !v[sel]), btn(T('全部重選'), 's', function () { v = v.map(function () { return 0; }); sel = 0; keep('event_draft_' + c.id, v); draw(); })])],
        [btn(T('取消'), '', function () { var same = v.join() === (c.nums.length ? c.nums.join() : v.map(function () { return 0; }).join()); var out = function () { keep('event_draft_' + c.id, null); S.edit = false; shut(); render(); }; if (same) out(); else dlg(T('第 {0} 張', i + 1), T('改到一半還沒儲存，要放棄嗎？'), [btn(T('取消'), '', draw), btn(T('放棄'), 'p', out)]); }),
         btn(T('儲存'), 'p', function () { if (S.busy) return; act(save(c, v.slice())).then(function () { S.edit = false; shut(); toast(T('已儲存')); render(); }, function () {}); }, miss > 0)]);
    };
    draw();
  }
  function giftDlg() {
    var sel = h('select', '', [h('option', '', T('請選擇'))].concat(S.d.people.map(function (p) { var o = h('option', '', p.n); o.value = p.m; return o; }))), pick = {};
    sel.firstChild.value = '';
    var list = S.d.cards.map(function (c, i) { var cb = document.createElement('input'); cb.type = 'checkbox'; cb.addEventListener('change', function () { if (cb.checked) pick[c.id] = 1; else delete pick[c.id]; }); return h('label', 'ck', [cb, h('span', '', T('第 {0} 張', i + 1) + '（' + (isFull(c) ? T('已填好') : T('還沒填')) + '）')]); });
    dlg(T('送卡給同事'), [h('div', 'muted', T('送給誰')), sel, h('div', 'muted', T('要送哪幾張'))].concat(list), [btn(T('取消'), '', shut), btn(T('送出'), 'p', function () {
      var ids = Object.keys(pick), to = sel.value, nm = to ? sel.options[sel.selectedIndex].textContent : '';
      if (!to || !ids.length) { toast(T('請選對象和卡片'), true); return; }
      ask(T('送卡給同事'), T('確定要送 {1} 張卡給 {0} 嗎？\n送出後就是他的，拿不回來（可以請他送回來）。', nm, ids.length), T('送出'), function () {
        if (S.busy) return;
        act(api('gift', { to: to, cards: ids }, 3, rid())).then(function () { toast(T('送出去了')); init(S.d.ev.id); }, function () { init(S.d.ev.id); });
      });
    })]);
  }
  function loadPhotos() { if (S.photos) return; S.photos = {}; api('photos', {}, 2).then(function (r) { S.photos = r.photos; if (S.tab === 'prizes') render(); }, function () { S.photos = null; }); }
  function prizeRow(p) {
    var img = null, src = S.photos && S.photos[p.id];
    if (src) { img = document.createElement('img'); img.src = src; img.alt = ''; }
    return h('div', 'row' + (p.left ? '' : ' out'), [img, h('div', 'g', [h('b', '', p.name), h('div', '', p.item), h('div', 'muted', p.lines ? T('{0} 線', p.lines) : T('參加獎'))]), h('div', 'r', T('剩 {0}／{1}', p.left, p.qty))]);
  }
  function vPrizes(out) { var ps = S.live && S.live.prizes || []; loadPhotos(); out.push(ps.length ? h('div', 'card', ps.map(prizeRow)) : h('div', 'empty', T('還沒有獎項'))); }
  function vWins(out) {
    var L = S.live || {}, by = {}; (L.wins || []).forEach(function (w) { (by[w.p] = by[w.p] || []).push(w); });
    var rows = (L.prizes || []).filter(function (p) { return by[p.id]; }).map(function (p) { return h('div', 'card', [h('h3', '', [h('span', '', p.name + '　' + p.item), h('span', 'muted', T('剩 {0}／{1}', p.left, p.qty))])].concat(by[p.id].map(function (w) { return h('div', 'row', [h('b', 'l', w.n + (w.m === S.d.me.member ? ' 🎉' : '')), h('span', 'r muted', w.lines ? T('第 {0} 號', w.s) + '・' + w.num + '・' + T('{0} 線', w.lines) : '')]); }))); });
    if (rows.length) rows.forEach(function (r) { out.push(r); }); else out.push(h('div', 'empty', T('還沒有人得獎')));
  }
  function vLive(out) {
    var L = S.live || {}, D = L.draws || [], me = S.d.me.member, mine = (L.wins || []).filter(function (w) { return w.m === me; })[0];
    if (S.d.ev.status === 'LOCKED') out.push(h('div', 'hint', T('卡片已鎖定，等待抽獎開始。')));
    if (mine) { var pw = L.prizes.filter(function (p) { return p.id === mine.p; })[0]; out.push(h('div', 'win', [h('b', '', T('恭喜你得獎！')), h('div', '', pw ? pw.name + '　' + pw.item : '')])); }
    else if (D.length && me && !S.snap) {   // 舊資料不說「你可以領獎」
      var e = G.eligible({ cards: S.d.cards.map(function (c) { return { id: c.id, m: me, nums: c.nums }; }), draws: D, prizes: L.prizes, wins: L.wins })[0];
      if (e) out.push(h('div', 'win', [h('b', '', T('你可以領獎！')), h('div', '', e.prizes.map(function (id) { var p = G.prizeOf(L, id); return p.name + '　' + p.item; }).join('\n')), h('div', 'muted', T('要領的話，請在抽下一號之前告訴主持人；想拚大獎就不用說。'))])), out[out.length - 1].children[1].style.whiteSpace = 'pre-line';
    }
    out.push(h('div', 'card', [D.length ? h('div', 'big', [h('div', 'ball', D[D.length - 1]), h('div', '', [h('b', '', T('第 {0} 號', D.length)), h('div', 'muted', T('已抽 {0} 個，還有 {1} 個', D.length, 50 - D.length)), D.length > 1 ? h('div', 'chips', [h('span', 'muted', T('最近'))].concat(D.slice(-6, -1).reverse().map(function (n) { return h('span', 'chip', n); }))) : null])]) : h('div', 'empty', T('還沒開始抽')),
      h('div', 'row', [h('span', 'muted', T('更新於 {0}', hms(S.at))), btn(T('立即更新'), 's', function () { poll(); })])]));
    if (S.d.cards.length) {
      var ord = S.d.cards.map(function (c, i) { return { c: c, i: i, L: isFull(c) ? G.look(c.nums, D) : { lines: 0, hits: 0 } }; }).sort(function (a, b) { return b.L.lines - a.L.lines || b.L.hits - a.L.hits; });
      out.push(h('div', 'cards', ord.map(function (o) { return mini(o.c, o.i, D); })));
    }
    var on = {}; D.forEach(function (n) { on[n] = 1; }); var pad = []; for (var n = 1; n <= 50; n++) { var b = h('button', 'c' + (on[n] ? ' on' : ''), n); b.disabled = true; pad.push(b); }
    var board = h('div', 'card', [h('h3', '', T('已抽號碼')), h('div', 'pad', pad)]); board.style.marginTop = '10px'; out.push(board);
    if (L.prizes && L.prizes.length) out.push(h('div', 'card', [h('h3', '', T('獎項'))].concat(L.prizes.map(prizeRow))));
  }

  /* ============================================================ 主持（只有中文） ============================================================ */
  var OPERR = { DRAWN: '這個號碼已經抽過了', OUT_OF_ORDER: '順序對不上（可能別的手機也在記）', BAD_NUM: '號碼不對', HAS_WIN: '這一號已經有人領獎，要先取消那一筆', NOT_ELIGIBLE: '有人現在不能領這個獎', NO_LEFT: '這個獎已經發完了', NO_PRIZE: '找不到這個獎項（可能剛被改掉）', TIE: '同分，要比大小', BAD_BALLS: '比大小的球號不對（要是還沒抽出的號碼、每個人不同）', NO_WIN: '找不到這筆得獎', WINNERS_DIFF: '手機判的得獎人跟伺服器不一樣（獎項或名單可能被改過），請對照後重新記這一筆', EMPTY: '沒有選人', BAD_OP: '資料格式不對' };
  function hk() { return 'event_host_' + S.d.ev.id; }
  function hostSave() { if (S.h && !keep(hk(), S.h)) toast('手機存不進資料，斷網時請不要關掉這一頁', true); }
  function hostRestore() { S.lost = ''; S.failed = null; S.net = ''; S.stop = ''; S.pick = {}; S.num = 0; clearTimeout(next.t); var o = kept(hk()); S.h = o && o.lease && Array.isArray(o.q) ? o : null; S.sync = ''; if (S.h) sync(true); }
  function hostTake() {
    act(api('hostTake', {}, 2)).then(function (r) { S.h = { lease: r.lease, members: r.members, cards: r.cards, prizes: r.prizes, draws: r.draws, wins: r.wins, q: [] }; S.pick = {}; S.lost = ''; S.failed = null; S.stop = ''; S.net = ''; hostSave(); next(20000); toast('開始主持'); render(); }, function () {});
  }
  /** 現在的樣子＝伺服器確認過的＋手機上還沒送到的 */
  function hv() { var H = S.h, st = { members: H.members, cards: H.cards, prizes: H.prizes, draws: H.draws.slice(), wins: H.wins.slice() }; H.q.forEach(function (o) { G.apply(st, o); }); return st; }
  function doOp(o) {
    var r = G.apply(hv(), o);
    if (!r.ok) { if (r.err !== 'TIE') toast(OPERR[r.err] || r.err, true); return r; }
    if (o.op === 'award') o.exp = r.winners;
    o.id = rid(); o.t = Date.now(); S.h.q.push(o); hostSave(); render(); sync();
    return r;
  }
  function sync(force) {
    if (!S.h || S.syncing || S.lost || S.failed || S.stop || (!force && !S.h.q.length)) return;
    var H = S.h, batch = H.q.slice(0, 60); S.syncing = true;
    api('hostSync', { lease: H.lease, ops: batch }, 1).then(function (r) {
      S.syncing = false; if (S.h !== H) { sync(true); return; }
      var ok = {}; r.accepted.forEach(function (id) { ok[id] = 1; });
      H.q = H.q.filter(function (o) { return !ok[o.id]; }); H.draws = r.draws; H.wins = r.wins; H.prizes = r.prizes; S.net = ''; S.syncAt = Date.now();
      if (r.failed) S.failed = r.failed;
      hostSave(); if (S.tab === 'host' && (S.d.ev.status === r.status || !r.status)) render();
      if (r.status === 'CLOSED' && !H.q.length) { keep(hk(), null); S.h = null; end('活動已關閉'); return; }
      next(H.q.length && !S.failed ? 0 : 20000);
    }, function (e) {
      S.syncing = false; if (S.h !== H) { sync(true); return; }
      if (e && e.errorCode === 'LEASE_LOST') { S.lost = e.message; if (S.tab === 'host') render(); return; }
      if (e && (e.errorCode === 'TICKET_EXPIRED' || /^LIFF_TOKEN_/.test(e.errorCode || '') || /^LINE_(NOT|BIND)_/.test(e.errorCode || ''))) { S.ticket = ''; tkPut(''); S.net = '身分過期：請關掉這一頁再從 LINE 打開，還沒送到的 ' + H.q.length + ' 步會留著'; if (S.tab === 'host') render(); return; }
      if (e && (e.errorCode === 'NOT_LIVE' || e.errorCode === 'PERM_DENIED' || e.errorCode === 'CARDS_CHANGED')) { S.stop = e.message || '伺服器不收'; if (S.tab === 'host') render(); return; }
      S.net = !e || e.net ? '離線' : (e.message || '伺服器忙線'); if (S.tab === 'host') render(); next(4000);
    });
  }
  function next(ms) { clearTimeout(next.t); if (document.hidden && !(S.h && S.h.q.length)) return; next.t = setTimeout(function () { sync(true); }, ms); }
  window.addEventListener('online', function () { if (S.snap) { if (S.snapBad) location.reload(); return; } sync(true); plan(0); });

  function opText(o) {
    var nm = function (m) { return S.h.members[m] ? S.h.members[m].name : m; }, p = o.prize && G.prizeOf(S.h, o.prize);
    return o.op === 'draw' ? '抽到 ' + o.num + ' 號' : o.op === 'undraw' ? '拿掉 ' + o.num + ' 號' : o.op === 'unaward' ? '取消 ' + nm(o.m) + ' 的獎' : (o.exp || o.members).map(nm).join('、') + ' 領 ' + (p ? p.name : o.prize);
  }
  function vHost(out) {
    var H = S.h;
    if (S.d.ev.status === 'LOCKED') { out.push(h('div', 'card', [h('h3', '', '準備開始'), h('div', 'muted', '卡片已鎖定。按下去之後，所有人的手機會切到現場畫面。'), h('div', 'bar', btn('開始抽獎', 'p w', function () { ask('開始抽獎', '確定要開始嗎？開始之後就不能再解鎖改卡。', '開始', function () { act(api('hostStart', {}, 1)).then(function () { init(S.d.ev.id, 'host'); }, function () { init(S.d.ev.id, 'host'); }); }); }))])); return; }
    if (!H || S.lost) {
      out.push(h('div', 'card', [S.lost ? h('div', 'hint warn', S.lost + (H && H.q.length ? '。這支手機還有 ' + H.q.length + ' 步沒送到，接手之後不會補送，請對照後重新記：\n' + H.q.map(opText).join('\n') : '')) : null, h('h3', '', '主持抽獎'), h('div', 'muted', '同一時間只有一支手機能主持。按下去之後由這支手機記錄，別支手機就不能再記。'),
        h('div', 'bar', btn(S.lost ? '接手主持' : '由這支手機主持', 'p w', function () { ask('主持抽獎', '如果別支手機正在主持，會換成由這支手機記錄。', '確定', function () { S.h = null; hostTake(); }); }))])); return;
    }
    if (S.stop) { out.push(h('div', 'card', [h('div', 'hint warn', S.stop + '。先停止記錄' + (H.q.length ? '；這支手機還有 ' + H.q.length + ' 步沒送到，會先留著' : '') + '。請系統管理員在電腦上重新開啟活動（或把你加回主持人），再按下面。'), h('div', 'bar', btn('再試一次', 'p w', function () { S.stop = ''; render(); sync(true); }))])); return; }
    var st = hv(), D = st.draws, E = G.eligible(st), nm = function (m) { return H.members[m] ? H.members[m].name : m; }, pn = function (id) { var p = G.prizeOf(st, id); return p ? p.name : id; };
    out.push(h('div', 'sync' + (S.net ? ' x' : H.q.length ? ' q' : ''), S.net ? S.net + (H.q.length ? '　還有 ' + H.q.length + ' 步沒送到，會自動補送，可以繼續主持' : '　可以繼續主持') : H.q.length ? '送出中…' : '✓ 都已存到伺服器'));
    if (S.failed) out.push(h('div', 'hint warn', ['有一步伺服器不接受：' + (OPERR[S.failed.err] || S.failed.err) + '（' + H.q.filter(function (o) { return o.id === S.failed.id; }).map(opText).join('') + '）。手機上還沒送到的 ' + H.q.length + ' 步先停住。', h('div', 'bar', [btn('只放棄這一步，其他照送', '', function () { H.q = H.q.filter(function (o) { return o.id !== S.failed.id; }); S.failed = null; S.pick = {}; hostSave(); render(); sync(true); }), btn('放棄這 ' + H.q.length + ' 步，以伺服器為準', 'p', function () { H.q = []; S.failed = null; S.pick = {}; hostSave(); render(); sync(true); })])]));
    out.push(h('div', 'card', D.length ? h('div', 'big', [h('div', 'ball', D[D.length - 1]), h('div', '', [h('b', '', '第 ' + D.length + ' 號'), h('div', 'muted', '還有 ' + (50 - D.length) + ' 顆'), btn('復原這一號', 's', function () { ask('復原', '把第 ' + D.length + ' 號（' + D[D.length - 1] + '）拿掉？', '拿掉', function () { S.pick = {}; doOp({ op: 'undraw', seq: D.length, num: D[D.length - 1] }); }); })])]) : h('div', 'muted', '抽到第一顆球後，在下面點那個號碼。')));
    S.pick = S.pick || {}; Object.keys(S.pick).forEach(function (m) { if (!E.some(function (e) { return e.m === m && e.prizes.indexOf(S.pick[m]) >= 0; })) delete S.pick[m]; });
    if (E.length) {
      var picked = Object.keys(S.pick);
      out.push(h('div', 'card', [h('h3', '', [h('span', '', '這一號可以領獎：' + E.length + ' 人'), h('span', 'muted', '不領就不用點')])].concat(E.map(function (e) {
        return h('div', 'row', h('div', 'g', [h('b', '', nm(e.m)), h('span', 'muted', '　' + e.lines + ' 線・中 ' + e.hits + ' 個'), h('div', 'pz', e.prizes.map(function (id) { var p = G.prizeOf(st, id); return h('button', 'b s' + (S.pick[e.m] === id ? ' on' : ''), p.name + '（剩 ' + G.leftOf(st, id) + '）', function () { if (S.pick[e.m] === id) delete S.pick[e.m]; else S.pick[e.m] = id; render(); }); }))]));
      }), h('div', 'bar', btn(picked.length ? '記錄 ' + picked.length + ' 人領獎' : '點獎項，再按這裡記錄', 'p w', award, !picked.length)))));
    }
    var pad = [], on = {}; D.forEach(function (n) { on[n] = 1; }); if (on[S.num]) S.num = 0;
    for (var n = 1; n <= 50; n++) (function (n) { var b = h('button', 'c' + (on[n] ? ' on' : S.num === n ? ' pick' : ''), n, function () { S.num = S.num === n ? 0 : n; render(); }); if (on[n]) b.disabled = true; pad.push(b); })(n);
    out.push(h('div', 'card', [h('h3', '', '點抽到的號碼'), h('div', 'pad five', pad)]));
    if (S.num) stick([btn('取消', '', function () { S.num = 0; render(); }), btn('抽到 ' + S.num + ' 號', 'p', drawNum)]);
    out.push(h('div', 'card', [h('h3', '', '剩餘獎項')].concat(st.prizes.map(function (p) { var l = G.leftOf(st, p.id); return h('div', 'row' + (l ? '' : ' out'), [h('div', 'g', [h('b', '', p.name), h('span', 'muted', '　' + p.item)]), h('div', 'r', (p.lines ? p.lines + ' 線' : '參加獎') + '・剩 ' + l + '／' + p.qty)]); }), st.prizes.some(function (p) { return !p.lines && G.leftOf(st, p.id); }) ? h('div', 'bar', btn('發參加獎', '', consol)) : null)));
    out.push(h('div', 'card', [h('h3', '', '得獎 ' + st.wins.length + ' 人')].concat(st.wins.slice().reverse().map(function (w) { return h('div', 'row', [h('div', 'g', [h('b', '', nm(w.m)), h('div', 'muted', pn(w.p) + (w.lines ? '・第 ' + w.s + ' 號（' + w.num + '）・' + w.lines + ' 線' : '') + (w.ball ? '・比球 ' + w.ball.replace('HIGH:', '比大 ').replace('LOW:', '比小 ') : ''))]), btn('取消', 's', function () { ask('取消得獎', '取消 ' + nm(w.m) + ' 的「' + pn(w.p) + '」？獎項會放回去。', '取消這筆', function () { doOp({ op: 'unaward', m: w.m }); }); })]); }))));
    var no = Object.keys(H.members).filter(function (m) { return !G.winOf(st, m); }).map(nm);
    out.push(h('div', 'card', [h('h3', '', '還沒得獎 ' + no.length + ' 人'), h('div', 'muted', no.join('、'))]));
  }
  function drawNum() {
    var n = S.num, st = hv(), E = G.eligible(st), go = function () { S.num = 0; S.pick = {}; doOp({ op: 'draw', seq: hv().draws.length + 1, num: n }); window.scrollTo(0, 0); };
    if (!E.length) { go(); return; }
    ask('還有人可以領獎', '第 ' + st.draws.length + ' 號還有 ' + E.length + ' 人可以領：' + E.map(function (e) { return S.h.members[e.m].name; }).join('、') + '。\n記錄下一號之後，他們這一次就不能領了。', '都不領，抽到 ' + n + ' 號', go);
  }
  /** 照獎項一個一個記；同分就跳比大小 */
  function award() {
    var by = {}, order = S.h.prizes.map(function (p) { return p.id; });
    Object.keys(S.pick).forEach(function (m) { (by[S.pick[m]] = by[S.pick[m]] || []).push(m); });
    var ids = order.filter(function (id) { return by[id]; });
    var step = function () {
      if (!ids.length) { S.pick = {}; render(); return; }
      var id = ids.shift(), ms = by[id], seq = hv().draws.length, r = doOp({ op: 'award', seq: seq, prize: id, members: ms });
      if (r.ok) { var lose = ms.filter(function (m) { return r.winners.indexOf(m) < 0; }); if (lose.length) toast(lose.map(function (m) { return S.h.members[m].name; }).join('、') + ' 連線或號碼數比較少，沒領到'); step(); }
      else if (r.err === 'TIE') tie(id, ms, r, step);
    };
    step();
  }
  function tie(prize, ms, r, done) {
    var st = hv(), left = []; for (var n = 1; n <= 50; n++) if (st.draws.indexOf(n) < 0) left.push(n);
    var dir = '', sels = {}, p = G.prizeOf(st, prize), box = h('div', 'pz'), d = function () { fill(box, [['HIGH', '比大'], ['LOW', '比小']].map(function (x) { return h('button', 'b s' + (dir === x[0] ? ' on' : ''), x[1], function () { dir = x[0]; d(); }); })); }; d();
    var rows = r.tied.map(function (m) { var s = h('select', '', [h('option', '', '抽到幾號')].concat(left.map(function (n) { var o = h('option', '', n); o.value = n; return o; }))); s.firstChild.value = ''; s.style.width = '130px'; sels[m] = s; return h('div', 'row', [h('b', 'l', S.h.members[m].name), s]); });
    dlg('比大小：' + p.name + '（' + r.slots + ' 個名額）', [h('div', 'msg', (r.sure.length ? r.sure.map(function (m) { return S.h.members[m].name; }).join('、') + ' 已經確定得獎。\n' : '') + '下面的人連線數和號碼數都一樣。先由抽籤人決定比大或比小，再各抽一顆還沒抽出的球；比完把球放回箱子。'), box].concat(rows), [btn('先不記', '', function () { shut(); render(); }), btn('記錄', 'p', function () {
      var balls = {}; r.tied.forEach(function (m) { balls[m] = Number(sels[m].value) || 0; });
      if (!dir) { toast('請選比大或比小', true); return; }
      var x = doOp({ op: 'award', seq: st.draws.length, prize: prize, members: ms, tb: { dir: dir, balls: balls } });
      if (x.ok) { shut(); toast(x.winners.map(function (m) { return S.h.members[m].name; }).join('、') + ' 得獎'); done(); }
    })]);
  }
  function consol() {
    var st = hv(), ps = st.prizes.filter(function (p) { return !p.lines && G.leftOf(st, p.id); }), no = Object.keys(st.members).filter(function (m) { return !G.winOf(st, m); }), cbs = {};
    var sel = h('select', '', ps.map(function (p) { var o = h('option', '', p.name + '　' + p.item + '（剩 ' + G.leftOf(st, p.id) + '）'); o.value = p.id; return o; }));
    var list = no.map(function (m) { var c = document.createElement('input'); c.type = 'checkbox'; c.checked = true; cbs[m] = c; return h('label', 'ck', [c, h('span', '', st.members[m].name)]); });
    dlg('發參加獎', [h('div', 'muted', '發給還沒得獎的人，發了之後就不能再領別的獎。'), sel].concat(list), [btn('取消', '', shut), btn('發給勾選的人', 'p', function () { var x = doOp({ op: 'consol', prize: sel.value, members: no.filter(function (m) { return cbs[m].checked; }) }); if (x.ok) { shut(); toast('發給 ' + x.winners.length + ' 人'); } })]);
  }

  S.dbg = function () { return { v: S.live && S.live.v, q: S.h && S.h.q.length, tab: S.tab, snap: S.snap }; };
  window.EVENT_APP = { dbg: S.dbg, ok: function () { return !!S.ticket; }, fail: function (t) { if (S.snap) snapBad(t); else { var s = $('status'); s.hidden = false; s.className = 'hint warn'; s.textContent = t; } } };
  snapShow();
  (B.ready || Promise.resolve()).then(function () { if (S.snap && S.snapU !== B.sub) snapDrop(); if (!S.snap) LANG = phoneLang(); init(''); }, function () { window.EVENT_APP.fail(B.dead || T('網路不通，請稍後再試')); });
})();
