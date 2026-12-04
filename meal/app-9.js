/*
 * 點餐系統 LINE 頁內容（app-9.js；meal-liff-11，v0.9.0：投票卡每家店可以看介紹與菜單；開頁的 init 用外殼（boot.js）在 LINE 初始化好就先送的那一個，少等一輪。
 *   以下是 app-8.js 原本的說明（v0.8.4：沒有團又展開過投票時不再畫兩張投票卡；送資料的方式跟 v0.8.2 的 app-7.js 一樣；舊的 app-7.js～app-1.js 原封不動留著給退版用）。
 *   同仁頁＝下面 STAFF_UI BEGIN～END 那一段，跟點餐網頁版 Index.html 裡的一字不差（C:\ClaudeWorkSpace\meal-clasp\_build_liff.py 從 Index.html 抄過來；harness S-29 比對）。
 *   這支只多「怎麼跟伺服器講話」：每個請求都帶 LINE 現拿的 idToken（只放 body），伺服器不開 session；忙線自動重送一次（同一個請求識別碼）；v0.8.2 起等太久也自動再送（最多 3 次，同一個請求識別碼）。
 *   網址的 ?go=vote|order|balance|board 只決定先顯示哪一頁，不執行任何動作（規格 3.1）。
 */
(function () {
  'use strict';
  var B = window.MEAL_BOOT; if (!B) return;
  var $ = function (id) { return document.getElementById(id); };
  /* ==== STAFF_UI BEGIN（同仁頁：網頁版跟 LINE 頁同一份；這一段跟 GitHub meal/app-<版號>.js（v0.9.0 起 app-9.js）裡的一字不差，改這裡要用 _build_liff.py 重產，harness S-29 比對） ==== */
  function mealStaffUi(root, api, opt) {
    opt = opt || {};
    var U = { d: null, tab: opt.tab || 'today', cart: [], editing: false, busy: false, btn: null, pick: '', at: 0, req: '', reqHold: false, reqSig: '', showVote: !!opt.vote, seq: 0, photos: {}, sheet: null, menus: {}, menuOpen: '' };
    function h(tag, cls, kids) {
      var e = document.createElement(tag); if (cls) e.className = cls;
      (Array.isArray(kids) ? kids : [kids]).forEach(function (k) { if (k === null || k === undefined || k === false || k === '') return; e.appendChild(typeof k === 'object' && k.nodeType ? k : document.createTextNode(String(k))); });
      return e;
    }
    function wipe(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }
    function b(label, cls, fn) { var x = h('button', 'b' + (cls ? ' ' + cls : ''), label); x.type = 'button'; x.addEventListener('click', function () { if (!U.busy) { U.btn = x; fn(); } }); return x; }
    function $m(n) { return '$' + String(Number(n) || 0); }
    function toast(m, bad) { if (opt.toast) opt.toast(m, bad); }
    function confirmBox(t, m, ok) { return opt.ask ? opt.ask(t, m, ok || '確定', '取消') : Promise.resolve(true); }
    function errMsg(e) { return (e && e.message) || '連線失敗，請稍後再試'; }
    function rid() {
      if (U.reqHold && U.req) return U.req;
      var a = new Uint8Array(12); try { crypto.getRandomValues(a); } catch (x) { for (var i = 0; i < 12; i++) a[i] = Math.floor(Math.random() * 256); }
      U.req = Array.prototype.map.call(a, function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); return U.req;
    }
    //  送出中（M7）：寫入要等伺服器約 10 秒 ⇒ 最後按的那顆按鈕變灰、字換成「送出中…」，最上面多一條提示；結束（成功、失敗都算）就恢復。只動畫面，請求識別碼那一套不碰
    function busyShow(word, note) {
      var x = U.btn, s = { btn: null, label: '', bar: h('div', 'hint su-busy', note || '⏳ 處理中，約 10 秒，請不要關閉這一頁') };
      if (x && !x.disabled) { s.btn = x; s.label = x.textContent; x.textContent = word || '送出中…'; x.disabled = true; }   // 已經灰的（另一筆寫入正在用它）不接手；按得到的按鈕本來就不是灰的 ⇒ 結束時直接放開
      s.bar.setAttribute('role', 'status'); s.bar.style.cssText = 'position:sticky;top:60px;z-index:4';
      root.insertBefore(s.bar, root.firstChild);
      return s;
    }
    function busyHide(s) {
      if (s.bar.parentNode) s.bar.parentNode.removeChild(s.bar);
      if (s.btn) { s.btn.textContent = s.label; s.btn.disabled = false; }
    }
    //  先問伺服器、再跳確認框的那兩顆（提醒點餐、鎖單）：問的這一段也要看得出來在動、擋住再按。不是寫入：不帶請求識別碼、不碰 reqHold
    function ask2(action, args) {
      U.busy = true; var bs = busyShow('處理中…', '⏳ 處理中，請稍候'), pr;
      try { pr = api(action, args); } catch (eQ) { pr = Promise.reject(eQ); }
      return pr.then(function (r) { U.busy = false; busyHide(bs); return r; }, function (e) { U.busy = false; busyHide(bs); throw e; });
    }
    //  寫入：拿到明確結果才換新的識別碼；結果不明（沒有代碼、UNEXPECTED、WRITE_UNCERTAIN、BUSY）⇒ 同一個動作、同樣內容再按一次照用同一個（伺服器認得出是同一件、不做兩次）；內容變了就換新的
    function write(action, args) {
      var sig = action + '|' + JSON.stringify(args);
      if (U.reqSig !== sig) U.reqHold = false;
      args.reqId = rid(); U.reqSig = sig; U.busy = true;
      var bs = busyShow(), pr;
      try { pr = api(action, args); } catch (eS) { pr = Promise.reject(eS); }   // 送的當下就丟例外也要走失敗那條路恢復畫面（不然會一直卡在送出中）
      return pr.then(function (r) { U.busy = false; U.reqHold = false; busyHide(bs); return r; }, function (e) {
        U.busy = false; busyHide(bs); var c = e && e.errorCode; U.reqHold = !c || c === 'UNEXPECTED' || c === 'WRITE_UNCERTAIN' || c === 'BUSY';
        if (U.reqHold) {
          var um = c === 'BUSY' ? '系統忙線中，還沒送出：等一下再按一次（不會重複）' : c === 'WRITE_UNCERTAIN' ? '存檔時出了問題，不確定有沒有存到：同一個按鈕再按一次不會重複（存過了就只會顯示結果）' : ((e && e.message) || '連線失敗') + '（不確定有沒有送到：同一個按鈕再按一次不會重複）';
          e = { message: um, errorCode: c || '', uncertain: true };
        }
        throw e;
      });
    }
    function hm(ts) { return String(ts || '').substring(11, 16); }
    function md(ymd) { var p = String(ymd || '').split('-'); return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) : String(ymd || ''); }
    //  v0.8.0：看的可能不是今天的團 ⇒ 收單時間不是今天就帶日期；「今天不訂」之類的字，不是今天的團寫「這天」。是今天時跟以前一字不差
    function closeTxt(ts) { var day = String(ts || '').substring(0, 10), sd = U.d && U.d.serverDay; return (sd && day && day !== sd ? md(day) + ' ' : '') + hm(ts); }
    //  看板的提醒／鎖單：不是今天的團，確認框標題與第一行寫清楚是哪一天（今天的團一字不改）
    function notToday() { var t = U.d && U.d.today; return t && t.isToday === false ? '（' + md(t.date) + '）' : ''; }
    function whichDay() { var t = U.d && U.d.today; return t && t.isToday === false ? '⚠ 這是 ' + md(t.date) + '（' + String(t.wd || '').replace('週', '') + '）的團，不是今天的\n' : ''; }
    function dayW() { return U.d && U.d.today && U.d.today.isToday === false ? '這天' : '今天'; }
    function snap() { return U.d && U.d.today && U.d.today.menu; }
    function itemOf(id) { var s = snap(); return s ? s.items.filter(function (x) { return x.item_id === id; })[0] : null; }
    function dayBase(it) {
      var base = Number(it.price) || 0, hi = null, ha = null;
      ((U.d.today && U.d.today.dayPrices) || []).forEach(function (d) { if (d.scope === 'ITEM' && d.item_id === it.item_id) hi = d; else if (d.scope === 'ALL') ha = d; });
      var d = hi || ha; if (!d) return base;
      return d.mode === 'SET' ? d.value : d.mode === 'DELTA' ? base + d.value : Math.floor((base * d.value + 50) / 100);
    }
    function unitOf(line) {
      var it = itemOf(line.item_id), s = snap(); if (!it || !s) return 0;
      var u = dayBase(it);
      Object.keys(line.opts || {}).forEach(function (g) { var G = s.groups[g]; if (!G) return; (line.opts[g] || []).forEach(function (o) { G.options.forEach(function (x) { if (x.id === o) u += Number(x.delta) || 0; }); }); });
      return u;
    }
    function optNames(line) {
      var s = snap(), out = []; if (!s) return out;
      Object.keys(line.opts || {}).sort().forEach(function (g) { var G = s.groups[g]; if (!G) return; (line.opts[g] || []).forEach(function (o) { G.options.forEach(function (x) { if (x.id === o) out.push(x.name); }); }); });
      return out;
    }
    //  購物車每行的單價：跟伺服器一樣，「品項＋選項」對得上原本那份單的行就沿用那一行的單價（鎖過、逐筆更正過的照那個價），依序配；其他照今天的價
    function sigOf(line) {
      var a = []; Object.keys(line.opts || {}).forEach(function (g) { (line.opts[g] || []).forEach(function (o) { a.push([g, o]); }); });
      a.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0); });
      return line.item_id + '#' + a.map(function (x) { return x[0] + ':' + x[1]; }).join(',');
    }
    function cartUnits() {
      var mo = U.d && U.d.today && U.d.today.myOrder, pool = {};
      if (mo && mo.status === 'ORDERED') mo.lines.forEach(function (l) { var k = l.item_id + '#' + (l.options || []).map(function (x) { return x.g + ':' + x.o; }).join(','); (pool[k] = pool[k] || []).push(Number(l.unit) || 0); });
      return U.cart.map(function (l) { var q = pool[sigOf(l)]; return q && q.length ? q.shift() : unitOf(l); });
    }
    function cartTotal() { var u = cartUnits(); return U.cart.reduce(function (a, l, i) { return a + u[i] * l.qty; }, 0); }
    function fromOrder(o) {
      return (o && o.lines || []).map(function (l) { var opts = {}; (l.options || []).forEach(function (x) { (opts[x.g] = opts[x.g] || []).push(x.o); }); return { item_id: l.item_id, qty: l.qty, opts: opts, remark: l.remark || '' }; });
    }
    function load() {
      var seq = ++U.seq;
      wipe(root).appendChild(h('div', 'muted', '讀取中…'));
      return api('init', { pick: U.pick || '', m: 1 }).then(function (d) {
        if (seq !== U.seq) return;
        U.d = d; U.editing = false; U.sheet = null;
        U.pick = d.today && d.today.group ? d.today.group.group_id : '';   // 存檔後重讀要留在同一團（不然會跳回預設的那一團）
        U.at = Date.now();
        var mo = d.today && d.today.myOrder;
        U.cart = mo && mo.status === 'ORDERED' ? fromOrder(mo) : [];
        render();
      }, function (e) { if (seq === U.seq) { wipe(root).appendChild(h('div', 'empty', errMsg(e))); } });
    }
    function render() {
      var d = U.d; wipe(root);
      if (!d) return;
      if (d.foreign) root.appendChild(h('div', 'hint su-lang', '點餐功能目前只有中文，如需協助請找美瑛。Meal ordering is in Chinese only — please ask Meiying for help. ระบบสั่งอาหารมีแต่ภาษาจีน หากต้องการความช่วยเหลือโปรดติดต่อเหม่ยอิง'));
      if (!d.open) { root.appendChild(h('div', 'empty', '目前沒有開放點餐')); return; }
      var tabs = [['today', d.today && d.today.isToday === false ? '點餐' : '今天'], ['bal', '餘額'], ['hist', '歷史'], ['me', '我的']], adv = !!(opt.board && d.me && d.me.can && d.me.can.advanced);
      if (adv) tabs.push(['board', '看板']);
      if (U.tab === 'board' && !adv) U.tab = 'today';
      var bar = h('div', 'mtabs su-tabs');
      tabs.forEach(function (t) { var x = b(t[1], 'mtab' + (U.tab === t[0] ? ' on' : ''), function () { U.tab = t[0]; render(); }); x.className = 'mtab' + (U.tab === t[0] ? ' on' : ''); bar.appendChild(x); });
      root.appendChild(bar);
      var body = h('div', 'su-body'); root.appendChild(body);
      if (U.tab === 'today') drawToday(body);
      else if (U.tab === 'bal') drawLedger(body);
      else if (U.tab === 'hist') drawHistory(body);
      else if (U.tab === 'me') drawMe(body);
      else if (U.tab === 'board') drawBoard(body);
    }
    function head(t) {
      var d = U.d, g = t.group;
      var line = h('div', 'su-head', [h('b', '', '🍱 ' + md(t.date) + '（' + String(t.wd || '').replace('週', '') + '）'), h('span', 'su-bal' + (d.balance < 0 ? ' neg' : ''), '餘額 ' + $m(d.balance))]);
      var sub = g ? h('div', 'muted', (g.store_name || g.store_id) + ' · ' + (g.status === 'OPEN' ? '收單到 ' + closeTxt(g.order_close_at) : '')) : null;
      return h('div', 'card su-top', [line, sub]);
    }
    //  v0.8.0 日期籤：可以看的團有兩個以上才出現；按了就換看那一團（重讀）
    function drawPicker(box) {
      var d = U.d, gs = d.groups || [], cur = d.today && d.today.group ? d.today.group.group_id : '';
      if (gs.length < 2) return;
      var bar = h('div', 'mtabs su-days');
      gs.forEach(function (x) {
        var tag = x.my === 'ORDERED' ? ' ✓已點' : x.my === 'SKIPPED' ? ' 不訂' : x.stage === 'ORDERING' ? ' 未點' : x.stage === 'CANCELLED' ? ' 已取消' : ' 已收單';
        var bt = b(md(x.date) + '（' + String(x.wd || '').replace('週', '') + '）' + (x.store_name ? ' ' + x.store_name : '') + tag, '', function () {
          if (x.group_id === cur) return;
          var go = function () { U.pick = x.group_id; U.showVote = false; load(); }, mo = d.today && d.today.myOrder;
          if (U.tab === 'today' && U.cart.length && (U.editing || !(mo && mo.status === 'ORDERED'))) confirmBox('換看別天', '這一頁還沒送出的內容會清掉，確定要換？', '換過去').then(function (y) { if (y) go(); });
          else go();
        });
        bt.className = 'mtab' + (x.group_id === cur ? ' on' : '');
        bar.appendChild(bt);
      });
      box.appendChild(bar);
    }
    function drawToday(box) {
      var d = U.d, t = d.today;
      drawPicker(box);
      box.appendChild(head(t));
      if (d.poll && t.stage !== 'NONE' && t.stage !== 'CANCELLED') box.appendChild(b((U.showVote ? '收起投票' : '🗳 下個上班日（' + d.poll.wd + ' ' + md(d.poll.date) + '）投票') + (d.poll.mine ? '　已投' : ''), '', function () { U.showVote = !U.showVote; render(); }));
      var voteBelow = ['ORDERING', 'CLOSED_WAIT', 'LOCKED', 'CANCELLED'].indexOf(t.stage) < 0;   // 下面那串最後一句會自己畫投票卡（沒有團）
      if (U.showVote && d.poll && !voteBelow) drawVote(box);   // v0.8.4：沒有團又展開過 ⇒ 以前會畫兩張一樣的
      if (t.stage === 'ORDERING') { if (t.myOrder && t.myOrder.status === 'ORDERED' && !U.editing) drawMine(box, true); else if (t.myOrder && t.myOrder.status === 'SKIPPED' && !U.editing) drawSkipped(box); else drawMenu(box); }
      else if (t.stage === 'CLOSED_WAIT') { drawMine(box, false); box.appendChild(h('div', 'hint', t.group && t.group.status !== 'OPEN' ? '美瑛正在處理這一團（鎖單／結帳中）' : '已截止，要更改請找美瑛')); }
      else if (t.stage === 'LOCKED') { drawMine(box, false); box.appendChild(h('div', 'hint', '已扣款 ' + $m(t.net) + '，餘額 ' + $m(d.balance))); }
      else if (t.stage === 'CANCELLED') box.appendChild(h('div', 'card', [h('b', '', '這一團' + (t.group.status === 'VOID' ? '作廢了（停班）' : '取消了')), h('div', 'muted', t.group.cancel_reason || ''), t.refund ? h('div', '', '已退款 ' + $m(t.refund)) : null]));
      else if (d.poll) drawVote(box);
      else box.appendChild(h('div', 'empty', '今天沒有點餐'));
    }
    function drawVote(box) {
      var p = U.d.poll, card = h('div', 'card su-vote', [h('h3', '', '🗳 下個上班日（' + p.wd + ' ' + md(p.date) + '）想吃哪家？'), h('div', 'muted', '投票到 ' + md(p.close_at.substring(0, 10)) + ' ' + hm(p.close_at))]);
      p.candidates.forEach(function (c) {
        var mb = b(U.menuOpen === c.store_id ? '收起菜單' : '📋 菜單', 'su-mb', function () { toggleMenu(c.store_id); });
        card.appendChild(h('div', 'su-cand' + (p.mine === c.store_id ? ' mine' : ''), [h('div', '', [h('b', '', c.name), '　' + c.votes + ' 票' + (c.last ? '　上次 ' + md(c.last) : '')]), h('div', 'muted', [c.voters.join(' '), ' ', mb]),
          p.mine === c.store_id ? h('span', 'badge on', '你投這家') : b('投這家', 'p', function () { vote(c.store_id); })]));
        if (U.menuOpen === c.store_id) card.appendChild(drawStoreMenu(c.store_id));
      });
      card.appendChild(p.mine === 'NONE' ? h('div', 'badge off', '你選了：下個上班日不訂') : b('下個上班日不訂', '', function () { vote('NONE'); }));
      if (!p.candidates.length) card.appendChild(h('div', 'muted', '沒有候選店家'));
      box.appendChild(card);
    }
    //  v0.9.0：投票時看店家介紹與菜單（只看、不能點；同一家 10 分鐘內不重讀）
    var MENU_KEEP_MS = 600000;
    function toggleMenu(id) {
      if (U.menuOpen === id) { U.menuOpen = ''; render(); return; }
      U.menuOpen = id;
      var m = U.menus[id];
      if (m && (m.loading || (m.d && Date.now() - m.at < MENU_KEEP_MS))) { render(); return; }
      U.menus[id] = { loading: true }; render();
      var seq0 = U.seq, redraw = function () { if (U.menuOpen === id && !U.busy && U.seq === seq0 && U.d) render(); };   // 晚回來：正在送出、或頁面重讀過了 ⇒ 不整頁重畫（下次畫面更新時就看得到）
      var pr; try { pr = api('storeMenu', { storeId: id }); } catch (eM) { pr = Promise.reject(eM); }
      pr.then(function (r) { U.menus[id] = { at: Date.now(), d: r }; redraw(); },
        function (e) { U.menus[id] = { at: 0, err: errMsg(e) }; redraw(); });
    }
    function drawStoreMenu(id) {
      var m = U.menus[id] || {}, box = h('div', 'su-menu');
      if (m.loading) { box.appendChild(h('div', 'muted', '讀取菜單中…')); return box; }
      if (m.err) { box.appendChild(h('div', 'hint warn', m.err)); box.appendChild(b('再試一次', '', function () { U.menus[id] = null; U.menuOpen = ''; toggleMenu(id); })); return box; }
      var d = m.d || {}, st = d.store || {}, info = [];
      if (st.intro) box.appendChild(h('div', 'su-intro', st.intro));
      if (st.min_order) info.push('外送門檻 ' + $m(st.min_order));
      if (st.closed_weekdays && st.closed_weekdays.length) info.push('公休 ' + st.closed_weekdays.join('、'));
      if (st.closed_dates && st.closed_dates.length) info.push('臨時公休 ' + st.closed_dates.map(md).join('、'));
      if (info.length) box.appendChild(h('div', 'muted', info.join('　')));
      var cats = d.categories || [];
      if (!cats.length) box.appendChild(h('div', 'muted', '這家店還沒有菜單'));
      cats.forEach(function (cg) {
        box.appendChild(h('div', 'su-cat', cg.name));
        cg.items.forEach(function (it) { box.appendChild(h('div', 'su-line', [h('span', '', [it.name, it.opts ? h('span', 'muted', '　可選：' + it.opts) : null]), h('span', '', $m(it.price))])); });
      });
      box.appendChild(h('div', 'muted', '只能看；開團之後才能點'));
      return box;
    }
    function vote(ch) { write('vote', { pollId: U.d.poll.poll_id, choice: ch }).then(function () { toast('✅ 投好了'); load(); }, function (e) { toast(errMsg(e), true); if (e && e.errorCode && !e.uncertain) load(); }); }
    function drawSkipped(box) { box.appendChild(h('div', 'card', [h('b', '', '你' + dayW() + '不訂'), h('div', 'bar', [b('改成要點', 'p', function () { U.editing = true; render(); })])])); }
    function drawMine(box, canEdit) {
      var t = U.d.today, o = t.myOrder;
      if (!o || o.status !== 'ORDERED') { box.appendChild(h('div', 'empty', o && o.status === 'SKIPPED' ? '你' + dayW() + '不訂' : '你' + dayW() + '沒有點')); return; }
      var card = h('div', 'card', [h('h3', '', canEdit ? '✅ 已送出（可修改到 ' + closeTxt(t.group.order_close_at) + '）' : '我的點單')]);
      o.lines.forEach(function (l) { card.appendChild(h('div', 'su-line', [h('span', '', l.name + (l.options.length ? '（' + l.options.map(function (x) { return x.name; }).join('、') + '）' : '') + (l.remark ? '　備註：' + l.remark : '')), h('span', '', $m(l.unit) + ' × ' + l.qty)])); });
      var tot = o.lines.reduce(function (a, l) { return a + l.unit * l.qty; }, 0);
      card.appendChild(h('div', 'su-line su-sum', [h('b', '', '合計'), h('b', '', $m(o.locked_total !== null && t.stage === 'LOCKED' ? o.locked_total : tot))]));
      if (t.priceAdjusted && canEdit) card.appendChild(h('div', 'hint warn', '價格已調整，目前 ' + $m(tot)));
      if (canEdit) card.appendChild(h('div', 'bar', [b('修改', 'p', function () { U.editing = true; U.cart = fromOrder(o); render(); }), b('取消這份', '', cancelMine)]));
      box.appendChild(card);
    }
    function cancelMine() {
      confirmBox('取消這份點單', '確定' + dayW() + '不點了？（收單截止前可以再點）', '取消這份').then(function (y) {
        if (!y) return;
        write('cancel', { groupId: U.d.today.group.group_id, expected: U.d.today.myOrder.version }).then(function () { toast('已取消'); load(); }, function (e) { toast(errMsg(e), true); if (e && e.errorCode && !e.uncertain) load(); });
      });
    }
    function drawMenu(box) {
      var t = U.d.today, s = t.menu, d = U.d;
      if (!s) { box.appendChild(h('div', 'empty', '菜單讀不到，請重新整理')); return; }
      var quick = h('div', 'bar');
      if (t.lastTime && t.lastTime.lines.length) quick.appendChild(b('跟上次一樣（' + md(t.lastTime.date) + '）', '', function () { U.cart = t.lastTime.lines.map(function (l) { return { item_id: l.item_id, qty: l.qty, opts: l.opts, remark: l.remark || '' }; }); if (t.lastTime.dropped.length) toast('這幾道' + dayW() + '沒有、沒帶入：' + t.lastTime.dropped.join('、'), true); render(); }));
      (t.favorites || []).forEach(function (f) { quick.appendChild(b('⭐ ' + f.name + (f.options.length ? '（' + f.options.join('、') + '）' : ''), '', function () { U.cart.push({ item_id: f.item_id, qty: 1, opts: f.opts, remark: '' }); render(); })); });
      if (quick.firstChild) box.appendChild(quick);
      var cats = (s.categories || []).slice(); s.items.forEach(function (it) { if (cats.indexOf(it.category) < 0) cats.push(it.category); });
      var want = [];
      cats.forEach(function (c) {
        var its = s.items.filter(function (it) { return it.category === c; }); if (!its.length) return;
        box.appendChild(h('div', 'su-cat', '── ' + (c || '其他') + ' ──'));
        its.forEach(function (it) {
          var im = h('img', 'su-th'); im.alt = ''; if (U.photos[it.item_id]) im.src = U.photos[it.item_id]; else if (it.thumb_file_id) want.push(it.item_id);
          im.setAttribute('data-item', it.item_id);
          var p = dayBase(it), row = h('div', 'su-item', [im, h('div', 'su-nm', [h('div', '', it.name_zh), it.note ? h('div', 'muted', it.note) : null]), h('div', 'su-pr', (p !== Number(it.price) ? '今日 ' : '') + $m(p)), b('＋', 'p', function () { openSheet(it); })]);
          box.appendChild(row);
        });
      });
      drawCart(box);
      if (U.sheet) box.appendChild(U.sheet);
      loadPhotos(want);
    }
    function loadPhotos(ids) {
      ids = ids.filter(function (x) { return !Object.prototype.hasOwnProperty.call(U.photos, x); }).slice(0, 20);
      if (!ids.length) return;
      ids.forEach(function (x) { U.photos[x] = null; });
      api('photos', { ids: ids, groupId: U.d && U.d.today && U.d.today.group ? U.d.today.group.group_id : '' }).then(function (r) {
        Object.keys(r.photos || {}).forEach(function (k) { if (r.photos[k]) U.photos[k] = r.photos[k]; });
        Array.prototype.forEach.call(root.querySelectorAll('img.su-th'), function (im) { var k = im.getAttribute('data-item'); if (U.photos[k] && !im.getAttribute('src')) im.src = U.photos[k]; });
      }, function () {});
    }
    function drawCart(box) {
      var d = U.d, t = d.today, units = cartUnits(), tot = cartTotal(), other = Number(d.pendingOther) || 0, after = d.balance - (tot - (t.net || 0)) - other, bad = after < d.floor;
      var card = h('div', 'card su-cart', [h('div', 'su-line', [h('b', '', '🛒 ' + U.cart.reduce(function (a, l) { return a + l.qty; }, 0) + ' 項 ' + $m(tot)), h('span', after < 0 ? 'neg' : '', '點完餘額 ' + $m(after))])]);
      U.cart.forEach(function (l, i) {
        var it = itemOf(l.item_id), nm = (it ? it.name_zh : l.item_id) + (optNames(l).length ? '（' + optNames(l).join('、') + '）' : '') + (l.remark ? '　' + l.remark : '');
        card.appendChild(h('div', 'su-line', [h('span', '', nm), h('span', '', [$m(units[i]) + ' ', b('−', '', function () { if (l.qty > 1) l.qty--; else U.cart.splice(i, 1); render(); }), ' ' + l.qty + ' ', b('＋', '', function () { if (l.qty < 20) l.qty++; render(); })])]));
      });
      if (other > 0) card.appendChild(h('div', 'muted', '點完餘額已經算進你在別的團點的、還沒扣款的 ' + $m(other)));
      if (after < 0) card.appendChild(h('div', 'hint warn', bad ? '欠超過下限 ' + $m(d.floor) + '：請先找美瑛儲值' : '餘額不足，點完會欠 ' + $m(-after)));
      var send = b('送出', 'p', submit); send.disabled = bad || !U.cart.length;
      card.appendChild(h('div', 'bar', [b(dayW() + '不訂', '', skip), U.editing ? b('不改了', '', function () { U.editing = false; U.cart = fromOrder(t.myOrder); render(); }) : null, send]));
      box.appendChild(card);
    }
    function submit() {
      var t = U.d.today, o = t.myOrder;
      write('order', { groupId: t.group.group_id, lines: U.cart.map(function (l) { return { item_id: l.item_id, qty: l.qty, opts: l.opts, remark: l.remark || '' }; }), expected: o ? o.version : 0 })
        .then(function (r) { toast('✅ 已送出（可修改到 ' + closeTxt(t.group.order_close_at) + '）　合計 ' + $m(r.order.total)); load(); },
              function (e) { toast(errMsg(e), true); if (e && !e.uncertain && e.errorCode === 'VERSION_CONFLICT') load(); });
    }
    function skip() {
      var t = U.d.today, o = t.myOrder;
      var w = dayW();
      confirmBox(w + '不訂', '確定' + w + '不訂？（收單截止前可以改）', w + '不訂').then(function (y) {
        if (!y) return;
        write('skip', { groupId: t.group.group_id, expected: o ? o.version : 0 }).then(function () { toast('好，' + w + '不訂'); load(); }, function (e) { toast(errMsg(e), true); if (e && e.errorCode && !e.uncertain) load(); });
      });
    }
    //  點一道菜 ⇒ 選項頁：必選／可選、條件群組（選了某個選項才出現）、數量、備註；固定需求有對應的選項就自動勾、沒有就提示寫備註（不擅自加）
    function openSheet(it) {
      var s = snap(), picked = {}, qty = 1, needs = (U.d.needs || []), hint = [];
      var shown = function (G) { if (!G.show_when_option) return true; var p = String(G.show_when_option).split(':'); return (picked[p[0]] || []).indexOf(p[1]) >= 0; };
      //  一個群組的起始選項：預設的，再套固定需求（群組一開始藏著、之後才出現時也照這樣）
      var startOf = function (g) {
        var G = s.groups[g]; picked[g] = G.options.filter(function (o) { return o['default']; }).map(function (o) { return o.id; }).slice(0, G.max_pick);
        needs.forEach(function (n) { G.options.forEach(function (o) { if (o.name === n && picked[g].indexOf(o.id) < 0) { if (G.max_pick === 1) picked[g] = [o.id]; else if (picked[g].length < G.max_pick) picked[g].push(o.id); } }); });
      };
      (it.group_ids || []).forEach(function (g) { if (s.groups[g]) startOf(g); });
      needs.forEach(function (n) { if (!(it.group_ids || []).some(function (g) { var G = s.groups[g]; return G && G.options.some(function (o) { return o.name === n; }); })) hint.push(n); });
      Object.keys(picked).forEach(function (k) { var GG = s.groups[k]; if (GG && !shown(GG)) picked[k] = []; });   // 條件還沒成立的群組：一開始就是空的（預設、固定需求都不算）
      var remark = document.createElement('input'); remark.type = 'text'; remark.maxLength = 100; remark.placeholder = '備註（例：飯少一點）'; remark.setAttribute('autocomplete', 'off');
      var box = h('div', 'su-sheet');
      var draw = function () {
        wipe(box);
        var unit = dayBase(it);
        box.appendChild(h('div', 'su-line', [h('b', '', it.name_zh), h('b', 'su-u', '')]));
        (it.group_ids || []).forEach(function (g) {
          var G = s.groups[g]; if (!G || !shown(G)) return;
          var lab = G.name + '（' + (G.min_pick ? '必選 ' + (G.min_pick === G.max_pick ? G.min_pick : G.min_pick + '～' + G.max_pick) : '可選' + (G.max_pick > 1 ? '，最多 ' + G.max_pick : '')) + '）';
          var row = h('div', 'su-grp', h('div', 'muted', lab));
          G.options.forEach(function (o) {
            var on = picked[g].indexOf(o.id) >= 0; if (on) unit += Number(o.delta) || 0;
            var x = b((on ? '● ' : '○ ') + o.name + (o.delta ? (o.delta > 0 ? ' +' : ' ') + o.delta : ''), on ? 'p' : '', function () {
              var before = {}; Object.keys(picked).forEach(function (k) { var GG = s.groups[k]; before[k] = !!GG && shown(GG); });
              var cur = picked[g];
              if (cur.indexOf(o.id) >= 0) cur.splice(cur.indexOf(o.id), 1);
              else if (G.max_pick === 1) picked[g] = [o.id];
              else if (cur.length < G.max_pick) cur.push(o.id);
              //  條件群組：藏起來的清空；剛出現的帶回預設選項
              Object.keys(picked).forEach(function (k) { var GG = s.groups[k]; if (!GG) return; if (!shown(GG)) picked[k] = []; else if (!before[k]) startOf(k); });
              draw();
            });
            row.appendChild(x);
          });
          box.appendChild(row);
        });
        box.querySelector('.su-u').textContent = $m(unit * qty);
        if (hint.length) box.appendChild(h('div', 'hint', '你的固定需求「' + hint.join('、') + '」這道沒有這個選項，要寫在備註嗎？'));
        box.appendChild(h('div', 'su-grp', [h('span', 'muted', '數量 '), b('−', '', function () { if (qty > 1) { qty--; draw(); } }), ' ' + qty + ' ', b('＋', '', function () { if (qty < 20) { qty++; draw(); } })]));
        box.appendChild(remark);
        var missing = (it.group_ids || []).filter(function (g) { var G = s.groups[g]; return G && shown(G) && picked[g].length < G.min_pick; }).map(function (g) { return s.groups[g].name; });
        var addB = b(missing.length ? '還要選：' + missing.join('、') : '加入　' + $m(unit * qty), 'p', function () {
          if (missing.length) return;
          var opts = {}; Object.keys(picked).forEach(function (k) { var GG = s.groups[k]; if (picked[k].length && GG && shown(GG)) opts[k] = picked[k].slice(); });
          U.cart.push({ item_id: it.item_id, qty: qty, opts: opts, remark: remark.value.trim() }); U.sheet = null; render();
        });
        addB.disabled = missing.length > 0;
        box.appendChild(h('div', 'bar', [b('取消', '', function () { U.sheet = null; render(); }), addB]));
      };
      draw(); U.sheet = box; render();
      try { box.scrollIntoView({ block: 'nearest' }); } catch (x) {}
    }
    function drawLedger(box) {
      box.appendChild(h('div', 'muted', '讀取中…'));
      api('ledger', { ym: '' }).then(function (r) {
        wipe(box).appendChild(h('div', 'card', [h('b', '', '目前餘額 ' + $m(r.balance))]));
        var KZ = { OPENING: '期初', TOPUP: '儲值', CHARGE: '扣款', ADJUST: '更正', ALLOC: '攤提', REFUND: '退款' };
        if (!r.rows.length) box.appendChild(h('div', 'empty', '還沒有明細'));
        r.rows.slice(0, 100).forEach(function (x) { box.appendChild(h('div', 'su-line', [h('span', '', String(x.ts).substring(5, 16) + '　' + (KZ[x.kind] || x.kind) + (x.reason ? '　' + x.reason : '')), h('span', x.amount < 0 ? 'neg' : '', (x.amount > 0 ? '+' : '') + x.amount)])); });
      }, function (e) { wipe(box).appendChild(h('div', 'empty', errMsg(e))); });
    }
    function drawHistory(box) {
      box.appendChild(h('div', 'muted', '讀取中…'));
      api('history', {}).then(function (r) {
        wipe(box);
        if (!r.rows.length) box.appendChild(h('div', 'empty', '最近 30 天沒有點過'));
        r.rows.forEach(function (x) {
          box.appendChild(h('div', 'card', [h('div', 'su-line', [h('b', '', md(x.date) + '　' + x.store), h('span', '', x.status === 'ORDERED' ? $m(x.locked_total !== null ? x.locked_total : x.total) : '取消')]),
            h('div', 'muted', x.lines.map(function (l) { return l.name + (l.qty > 1 ? '×' + l.qty : '') + (l.options.length ? '（' + l.options.join('、') + '）' : ''); }).join('、'))]));
        });
      }, function (e) { wipe(box).appendChild(h('div', 'empty', errMsg(e))); });
    }
    function drawMe(box) {
      var inp = document.createElement('input'); inp.type = 'text'; inp.value = (U.d.needs || []).join('、'); inp.placeholder = '例：不要香菜、飯少'; inp.setAttribute('autocomplete', 'off');
      box.appendChild(h('div', 'card', [h('h3', '', '我的固定需求'), h('div', 'muted', '點到有這個選項的菜會自動勾；沒有的會提醒你寫備註（用頓號或逗號分開）'), inp,
        h('div', 'bar', [b('存檔', 'p', function () {
          var needs = inp.value.split(/[、,，]/).map(function (x) { return x.trim(); }).filter(Boolean);
          write('prefs', { needs: needs }).then(function (r) { U.d.needs = r.needs; toast('已存'); }, function (e) { toast(errMsg(e), true); });
        })])]));
    }
    //  手機看板（LINE 頁、進階使用者；規格 3.1）：已點／不訂／還沒回／名單外、合計、門檻；提醒點餐、鎖單／重鎖（二次確認）
    function drawBoard(box) {
      var d = U.d, g = d.today && d.today.group, bd = d.board;
      drawPicker(box);
      if (!g || !bd) { box.appendChild(h('div', 'empty', '今天沒有開團')); return; }
      var tg = (d.groups || []).filter(function (x) { return x.isToday; })[0];
      if (d.today.isToday === false && tg && tg.stage === 'CLOSED_WAIT') box.appendChild(h('div', 'hint warn', '⚠ 今天的團已經收單、還沒鎖單：要鎖今天的，請先按上面今天那一顆'));
      box.appendChild(h('div', 'card', [h('b', '', (d.today.isToday === false ? md(g.date) + ' 看板' : '今日看板') + '　' + (g.store_name || '') + ' · ' + closeTxt(g.order_close_at) + ' 截止'),
        h('div', '', '已點 ' + bd.count + ' · 不訂 ' + bd.skipped.length + ' · 還沒回 ' + bd.notReplied.length + (bd.notReplied.length ? '（' + bd.notReplied.map(function (x) { return x.name; }).join('、') + '）' : '') + ' · 名單外 ' + bd.outside),
        h('div', '', '合計 ' + $m(bd.total) + '　外送門檻 ' + $m(bd.minOrder) + (bd.gap ? '（還差 ' + $m(bd.gap) + '）' : ' ✓'))]));
      if (bd.quota) box.appendChild(h('div', 'muted', quotaText(bd.quota)));
      bd.ordered.forEach(function (r) { box.appendChild(h('div', 'su-line', [h('span', '', r.name + (r.outside ? '（名單外）' : '') + (r.excluded ? '（' + r.excluded + '）' : '') + '　' + r.items), h('span', '', $m(r.total))])); });
      var ZH = { LOCKING: '鎖單中', LOCKED: '已鎖單', SETTLING: '結帳中', SETTLED: '已結帳', REVERSING: '撤銷結帳中', CANCELLING: '取消中', CANCELLED: '已取消', VOID: '作廢' };
      if (g.status !== 'OPEN') { box.appendChild(h('div', 'hint', '這一團現在是「' + (ZH[g.status] || g.status) + '」；其他操作請到電腦版')); return; }
      box.appendChild(h('div', 'bar', [b('提醒點餐', '', remind), b(g.relock_pending ? '重鎖' : '鎖單', 'p', lockIt)]));
    }
    //  看板那一行額度（M6）：通知總開關關著 ⇒ 直接講不會送；有數字才寫數字
    function quotaText(q) {
      if (!q.master) return 'LINE 通知：總開關關著（不會送出）';
      if (q.exhausted) return 'LINE 通知：本月額度用完了，全部停發';
      var t = 'LINE 通知';
      if (q.remaining !== null && q.remaining !== undefined) t += '：本月還剩 ' + q.remaining + (q.limit ? '／' + q.limit : '') + ' 則' + (q.asOf ? '（' + String(q.asOf).substring(5, 16).replace('-', '/') + '）' : '');
      if (q.combo) t += '　今天用組合' + q.combo + (q.state === 'PROVISIONAL' ? '（暫定）' : '');
      return t;
    }
    function remind() {
      var g = U.d.today.group;
      ask2('remindPreview', { groupId: g.group_id }).then(function (p) {
        var pick = {}; p.maybe.forEach(function (x) { pick[x.account] = 1; });
        var ext = null, lines = '這次會用掉 ' + p.count + ' 則（通知總開關關著時只記下來、不會送）';
        if (p.closed) { ext = prompt0(); if (!ext) { toast('太晚了、沒辦法再延長收單：請到電腦版處理', true); return; } lines += '\n已經過了收單截止：送出提醒時會把收單延到 ' + closeTxt(ext + ':00') + '（要別的時間請到電腦版）。'; }
        confirmBox('提醒點餐' + notToday(), whichDay() + '預設提醒：' + (p.maybe.map(function (x) { return x.name; }).join('、') || '（沒有人）') + '\n' + lines, '送出提醒').then(function (y) {
          if (!y) return;
          write('remindSend', { groupId: g.group_id, accounts: Object.keys(pick), extendUntil: ext || '' }).then(function (r) { toast('已排 ' + r.queued + ' 則提醒'); load(); }, function (e) { toast(errMsg(e), true); });
        });
      }, function (e) { toast(errMsg(e), true); });
    }
    //  延長收單：從「現在」（伺服器時間）和原本截止兩個裡晚的那個再加 30 分（v0.8.1 起是完整的日期時間：提前收單的團不會被延到別天）；會超過用餐那一天就不延
    function prompt0() {
      var g = U.d.today.group, close = String(g.order_close_at).substring(0, 16), nowMs = (Number(U.d.serverMs) || Date.now()) + (U.at ? Date.now() - U.at : 0), now = new Date(nowMs + 8 * 3600000).toISOString().substring(0, 16).replace('T', ' ');   // 用伺服器的時間（手機時鐘可能不準）
      var base = now > close ? now : close, day = base.substring(0, 10), p = base.substring(11, 16).split(':'), m = Number(p[0]) * 60 + Number(p[1]) + 30;
      if (m >= 24 * 60 || day > String(g.date)) return null;
      return day + ' ' + ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2);
    }
    function lockIt() {
      var g = U.d.today.group;
      ask2('lockPreview', { groupId: g.group_id }).then(function (p) {
        var msg = p.count + ' 人・' + $m(p.total) + '・' + (p.store || '') + '，' + (p.relock ? '重鎖會照新的金額調整扣款並通知有變的人' : '鎖單後會扣款並通知 ' + p.count + ' 人') + '；解鎖要到電腦版';
        if (p.relock) msg += '\n' + p.people.filter(function (x) { return x.delta; }).map(function (x) { return x.name + '：' + $m(x.net) + ' → ' + $m(x.target); }).join('\n');
        if (p.notReplied.length) msg += '\n還沒回：' + p.notReplied.map(function (x) { return x.name; }).join('、');
        if (p.excluded.length) msg += '\n不成立：' + p.excluded.map(function (x) { return x.name + '（' + x.why + '）'; }).join('、');
        if (p.minsLeft > 0) msg += '\n⚠ 還有 ' + p.minsLeft + ' 分鐘才截止';
        confirmBox((p.relock ? '重鎖' : '鎖單') + notToday(), whichDay() + msg, p.relock ? '確定重鎖' : '確定鎖單').then(function (y) {
          if (!y) return;
          write(p.relock ? 'relock' : 'lock', { groupId: g.group_id, hash: p.hash }).then(function () { toast(p.relock ? '已重鎖' : '已鎖單'); load(); }, function (e) { toast(errMsg(e), true); load(); });
        });
      }, function (e) { toast(errMsg(e), true); });
    }
    return { load: load, render: render };
  }
  /* ==== STAFF_UI END ==== */
  function toast(m, bad) { var t = $('toast'); t.textContent = m; t.className = bad ? 'err' : ''; t.style.display = 'block'; clearTimeout(toast._t); toast._t = setTimeout(function () { t.style.display = 'none'; }, bad ? 7000 : 2600); }
  function ask(title, msg, okLabel, cancelLabel) {
    return new Promise(function (resolve) {
      $('askTitle').textContent = title; $('askMsg').textContent = msg; $('askOk').textContent = okLabel || '確定'; $('askNo').textContent = cancelLabel || '取消';
      $('ask').hidden = false;
      var done = function (v) { $('ask').hidden = true; $('askOk').onclick = null; $('askNo').onclick = null; resolve(v); };
      $('askOk').onclick = function () { done(true); };
      $('askNo').onclick = function () { done(false); };
    });
  }
  //  v0.8.2 時間記錄：只記慢的——開頁到頁面開始跑超過 3 秒、init 超過 3 秒、其他請求超過 5 秒、重送過或沒回應；只記動作名稱、毫秒、次數，不含身分與內容；
  //    存在這支手機（最多 5 筆），下一個請求順便帶給伺服器（body.tm；再送的每一次都帶，伺服器去重），伺服器記最近 30 筆（Liff.js liffTm_；aaaMealLiffTiming 看）
  var TM = (function () {
    var KEY = 'meal_tm', q = [];
    try { q = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(q)) q = []; } catch (e) { q = []; }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch (e) {} }
    function add(x) { x.t = Date.now(); q.push(x); q = q.slice(-5); save(); }
    var bt = B.tm, app = Date.now() - (Number(B.t0) || Date.now()); if (bt && typeof bt === 'object' && (app > 3000 || bt.pings > 1)) add({ k: 'boot', liff: bt.liff, ver: bt.ver, pings: bt.pings, app: app });
    return {
      add: add,
      take: function () { var out = q; q = []; save(); return out.length ? out : null; },
      back: function (arr) { if (arr && arr.length) { q = arr.concat(q).slice(-5); save(); } }
    };
  })();
  //  v0.8.2：等不到回應就自動再送一次（同一個 body；寫入動作帶同一個請求識別碼，伺服器收到重複的直接回上次的結果，不會重複投票、點餐、扣款）
  //    讀取（沒有請求識別碼）送出後 15 秒、寫入 22 秒（要排隊等鎖：最多 10 秒＋處理）還沒回 ⇒ 再送一次（太早再送只會讓大家一起等）；
  //    前面那次不取消，誰先回就用誰；但失敗的回應（忙線、身分過期、看不懂…）只要還有別次在路上就先不算（等真正的結果）；
  //    45 秒到了手上只有「忙線」或看不懂的 ⇒ 當成「結果不明」（不帶錯誤代碼：同仁頁讓他再按一次、沿用同一個請求識別碼，不會自動再整個重來）；
  //    連線馬上失敗也算一次、1 秒後再送；最多 3 次；45 秒都沒有回應 ⇒ 放棄（跟以前一樣的訊息）
  var RESEND_AT = [15000], RESEND_WRITE_AT = [22000], TRIES_MAX = 3, GIVE_UP_MS = 45000;
  function post(action, args) {
    var tok = null;
    try { tok = B.liff.getIDToken(); } catch (e) { tok = null; }
    if (!tok) { B.liff.login({ redirectUri: location.href }); return Promise.reject({ errorCode: 'LIFF_RELOGIN', message: 'LINE 身分過期了，重新登入中…（這一下沒有送出）' }); }
    var base = { action: action, idToken: tok, reqId: (args && args.reqId) || '', args: args || {} }, tmOut = TM.take();
    if (tmOut) base.tm = tmOut;   // 每一次都帶（第一次可能根本沒到伺服器）；伺服器看 t 去重，不會記兩次
    var body = JSON.stringify(base);
    var t0 = Date.now(), n = 0, live = 0, win = 0, done = false, acs = [], timers = [], pend = null, pendK = 0;
    var final = function (t) { var j = null; try { j = JSON.parse(t); } catch (eF) { return false; } return !!j && typeof j === 'object' && j.success !== false; };
    var vague = function (t) { var j = null; try { j = JSON.parse(t); } catch (eV) { return true; } return !j || typeof j !== 'object' || j.errorCode === 'BUSY'; };
    var UNSURE = { message: '等太久，不確定有沒有送到：請重新整理看看，再決定要不要再按一次' };
    var got = new Promise(function (resolve, reject) {
      function finish(ok, v) {
        if (done) return; done = true;
        timers.forEach(function (x) { clearTimeout(x); });
        acs.forEach(function (ac) { try { ac.abort(); } catch (eX) {} });
        if (ok) resolve(v); else reject(v);
      }
      function send() {
        if (done || n >= TRIES_MAX) return;
        var k = ++n, ac = null; live++;
        try { ac = new AbortController(); acs.push(ac); } catch (eA) { ac = null; }
        var o = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body }; if (ac) o.signal = ac.signal;
        fetch(B.GAS_URL + '?api=liff', o).then(function (r) { return r.text(); }).then(function (t) {
          live--; if (done) return;
          if (!final(t) && live > 0) { pend = t; pendK = k; return; }   // 失敗的回應：還有別次在路上就先等它
          win = k; finish(true, t);
        }, function () {
          live--; if (done) return;
          if (n < TRIES_MAX) timers.push(setTimeout(function () { send(); }, 1000));
          else if (live === 0) { if (pend !== null) { win = pendK; finish(true, pend); } else finish(false, { message: '連線失敗，請稍後再按一次' }); }
        });
      }
      send();
      (base.reqId ? RESEND_WRITE_AT : RESEND_AT).forEach(function (ms) { timers.push(setTimeout(function () { send(); }, ms)); });
      timers.push(setTimeout(function () { if (pend !== null && !vague(pend)) { win = pendK; finish(true, pend); } else finish(false, pend !== null ? UNSURE : { message: '網路太慢、等不到回應，請稍後再按一次' }); }, GIVE_UP_MS));
    });
    var note = function (ok) { var ms = Date.now() - t0; if (ms > (action === 'init' ? 3000 : 5000) || n > 1 || !ok) TM.add({ k: action, ms: ms, n: n, w: win, ok: ok ? 1 : 0 }); };
    return got.then(function (t) { note(true); return t; }, function (e) { TM.back(tmOut); note(false); throw e; })
      .then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (eJ) { throw { message: '伺服器的回應看不懂：請關掉這一頁，再從 LINE 打開' }; }
        if (!j || typeof j !== 'object') throw { message: '伺服器沒有回應內容' };
        if (j.success === false && (j.errorCode === 'LIFF_TOKEN_INVALID' || j.errorCode === 'LIFF_TOKEN_EXPIRED')) {
          //  LINE 裡的身分證明是快取的、過期了不會自己換：在 LINE 裡請他重開；在外部瀏覽器就登出再登入
          var inClient = false; try { inClient = B.liff.isInClient(); } catch (eC) { inClient = false; }
          if (inClient) throw { errorCode: j.errorCode, message: 'LINE 身分過期了：請關掉這一頁，再從 LINE 選單打開' };
          //  外部瀏覽器：登出再登入；同一個分頁 10 分鐘內最多自動試 2 次（不會一直跳來跳去）
          var n = 0, now = Date.now(); try { var rec = JSON.parse(sessionStorage.getItem('meal_relogin') || '{}'); n = rec.t && now - rec.t < 600000 ? rec.n || 0 : 0; sessionStorage.setItem('meal_relogin', JSON.stringify({ n: n + 1, t: now })); } catch (eS) { n = 2; }   // 記不住次數就不要自動跳（寧可請他重開）
          if (n >= 2) throw { errorCode: j.errorCode, message: 'LINE 身分一直過期：請關掉這一頁，從 LINE 打開' };
          try { B.liff.logout(); B.liff.login({ redirectUri: location.href }); } catch (eL) {}
          throw { errorCode: j.errorCode, message: 'LINE 身分過期了，重新登入中…' };
        }
        if (j.success === false) throw j;
        return j;
      });
  }
  //  v0.9.0：外殼在 LINE 初始化好就先送了開頁的 init（MEAL_BOOT.initP，15 秒沒回＝作廢）⇒ 第一次 init 先用它；沒有、失敗、或要看的不是預設那一團 ⇒ 照舊自己送
  //  開頁的 init 用了先送的那一次（它沒帶時間記錄）⇒ 手機上有慢的記錄就另外送一下（只在有記錄時；伺服器 tm 動作只記不讀表）
  function sendTm() { var q = null; try { q = JSON.parse(localStorage.getItem('meal_tm') || '[]'); } catch (e) { q = null; } if (q && q.length) post('tm', {}).catch(function () {}); }
  function api(action, args) {
    if (action === 'init' && B.initP && !(args && args.pick)) {
      var ep = B.initP; B.initP = null;
      var good = function (t) { var j = null; try { j = JSON.parse(t); } catch (eE) { j = null; } return j && typeof j === 'object' && j.success !== false && j.me ? j : null; };
      return ep.then(function (r) {
        r = r || {};
        var j = good(r.t);
        if (j) { if (r.ms > 3000) TM.add({ k: 'init', ms: r.ms, n: 1, w: 0, ok: 1 }); sendTm(); return j; }
        if (r.why === 'timeout') TM.add({ k: 'init', ms: r.ms, n: 1, w: 0, ok: 0 });
        //  作廢了（15 秒沒回）：自己再送一次，但先送的那一次還在路上 ⇒ 兩個誰先成功回來就用誰
        var mine = api(action, args);
        if (!r.late) return mine;
        return new Promise(function (resolve, reject) {
          var done = false;
          r.late.then(function (t) { var j2 = good(t); if (j2 && !done) { done = true; resolve(j2); } });
          mine.then(function (x) { if (!done) { done = true; resolve(x); } }, function (e) { if (!done) { done = true; reject(e); } });
        });
      }, function () { return api(action, args); });
    }
    var send = function (again) { return post(action, args).catch(function (e) { if (e && e.errorCode === 'BUSY' && !again) return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return send(true); }); throw e; }); };
    return send(false);
  }
  var go = null; try { go = new URLSearchParams(location.search).get('go'); } catch (e) { go = null; }
  var tab = go === 'balance' ? 'bal' : go === 'board' ? 'board' : 'today';
  //  方案 B（規格 4.5；M6）：點單存好之後，以同仁自己的名義在跟官方帳號的一對一聊天室送一句話，Portal 收到後用免費回覆回確認卡。
  //    三個條件都要：伺服器說方案 B 開著（init 回的 planB）、這一頁是從一對一聊天室打開的、存檔成功。任何一步失敗都不管（頁面照樣已送出）。
  var planB = false;
  function planBSay(a) {
    if (!planB) return;
    var t = a === 'order' ? '🍱 我點好了' : (a === 'skip' || a === 'cancel') ? '🍱 我不訂了' : '';
    if (!t) return;
    try {
      var ctx = B.liff.getContext && B.liff.getContext();
      if (!ctx || ctx.type !== 'utou' || !B.liff.isInClient()) return;
      //  LIFF 分不出一對一聊天的對象是官方帳號還是同事：送出後跳一句提示，讓本人知道那句話送去哪裡了（審查 11-12）
      B.liff.sendMessages([{ type: 'text', text: t }]).then(function () { toast('已在這個聊天室送出「' + t + '」，稍後會收到確認卡'); }, function () {});
    } catch (e) {}
  }
  var ui = mealStaffUi($('root'), function (a, x) {
    return api(a, x).then(function (r) {
      if (a === 'init' && r) { if (r.me) $('who').textContent = r.me.name; planB = r.planB === true; }
      planBSay(a);
      return r;
    });
  }, { toast: toast, ask: ask, board: true, tab: tab, vote: go === 'vote' });
  $('status').textContent = '';
  ui.load();
})();
