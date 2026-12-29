/**
 * 鋁創賓果規則引擎（純計算，不碰任何服務）。伺服器（event-clasp\Rules.js）與手機頁（event\rules-1.js）是【同一份檔案、一字不差】（harness R-0 比雜湊）。
 *   規則（HUGO 2026-12-22）：
 *     - 卡片 5×5，1～50 不重複、沒有免費格；連線＝橫 5、直 5、斜 2，最多 12。一張一張算，不跨卡相加。
 *     - 要領獎：這一次抽到的號碼要在那張卡上，而且在這次連成的線上；那張卡的總連線數 ≥ 獎項門檻；一人只有一個獎，領過就出局。
 *     - 達標可以領，也可以不領繼續拚（不領＝不送出 award，下次自己的卡又連線時再說）。
 *     - 不夠分：先比連線數，再比那張卡中的號碼數；還是同分 ⇒ 各抽一顆還沒抽出的球比大小（抽籤人決定比大或比小），那些球放回箱子、不算抽中。
 *   活動過程＝一串動作（op），從頭重放就是現在的狀態；兩邊都用 apply()。
 *     draw{seq,num}　undraw{seq,num}　award{seq,prize,members,tb}　consol{prize,members}（0 線的參加獎）　unaward{m}
 */
var BINGO = (function () {
  'use strict';
  var MAX = 50, SIZE = 25;
  var LINES = (function () {
    var out = [], r, c, a;
    for (r = 0; r < 5; r++) { a = []; for (c = 0; c < 5; c++) a.push(r * 5 + c); out.push(a); }
    for (c = 0; c < 5; c++) { a = []; for (r = 0; r < 5; r++) a.push(r * 5 + c); out.push(a); }
    out.push([0, 6, 12, 18, 24]); out.push([4, 8, 12, 16, 20]);
    return out;
  })();
  function isNum(n) { return typeof n === 'number' && n >= 1 && n <= MAX && Math.floor(n) === n; }
  function setOf(list) { var s = {}; for (var i = 0; i < list.length; i++) s[list[i]] = 1; return s; }
  /** 一張卡填得對不對 ⇒ ''＝對；LEN 沒填滿、RANGE 超出 1～50、DUP 重複 */
  function cardProblem(nums) {
    if (!Array.isArray(nums) || nums.length !== SIZE) return 'LEN';
    var seen = {};
    for (var i = 0; i < SIZE; i++) {
      if (!isNum(nums[i])) return 'RANGE';
      if (seen[nums[i]]) return 'DUP';
      seen[nums[i]] = 1;
    }
    return '';
  }
  /** 卡片現況 ⇒ { lines 連線數, hits 中幾個, done 連成的線（索引）, near 差這一號就會多連線的號碼 { 號碼: 會多幾條 } } */
  function look(nums, draws) {
    var S = setOf(draws), hits = 0, done = [], near = {}, i, k, miss, at;
    for (i = 0; i < SIZE; i++) if (S[nums[i]]) hits++;
    for (i = 0; i < LINES.length; i++) {
      miss = 0; at = -1;
      for (k = 0; k < 5; k++) if (!S[nums[LINES[i][k]]]) { miss++; at = LINES[i][k]; }
      if (miss === 0) done.push(i);
      else if (miss === 1) near[nums[at]] = (near[nums[at]] || 0) + 1;
    }
    return { lines: done.length, hits: hits, done: done, near: near };
  }
  /** 最後抽出的那一號，讓這張卡新連成幾條線（號碼不在卡上、或沒連成 ⇒ 0） */
  function gained(nums, draws) {
    if (!draws.length) return 0;
    var x = draws[draws.length - 1], pos = nums.indexOf(x), S, n = 0, i, k, ok;
    if (pos < 0) return 0;
    S = setOf(draws);
    for (i = 0; i < LINES.length; i++) {
      if (LINES[i].indexOf(pos) < 0) continue;
      ok = true;
      for (k = 0; k < 5; k++) if (!S[nums[LINES[i][k]]]) { ok = false; break; }
      if (ok) n++;
    }
    return n;
  }
  function winOf(st, m) { for (var i = 0; i < st.wins.length; i++) if (st.wins[i].m === m) return st.wins[i]; return null; }
  function prizeOf(st, id) { for (var i = 0; i < st.prizes.length; i++) if (st.prizes[i].id === id) return st.prizes[i]; return null; }
  function leftOf(st, id) {
    var p = prizeOf(st, id), n = 0;
    if (!p) return 0;
    for (var i = 0; i < st.wins.length; i++) if (st.wins[i].p === id) n++;
    return Math.max(0, p.qty - n);
  }
  /** 這一號可以領獎的人 ⇒ [{ m, c 卡號, lines, hits, prizes:[獎項 id，門檻高的在前] }]（每人取最好的一張；連線多的人在前） */
  function eligible(st) {
    var best = {}, out = [], i;
    for (i = 0; i < st.cards.length; i++) {
      var cd = st.cards[i];
      if (cardProblem(cd.nums) || winOf(st, cd.m) || !gained(cd.nums, st.draws)) continue;
      var L = look(cd.nums, st.draws), b = best[cd.m];
      if (!b || L.lines > b.lines || (L.lines === b.lines && L.hits > b.hits)) best[cd.m] = { m: cd.m, c: cd.id, lines: L.lines, hits: L.hits };
    }
    var ps = st.prizes.filter(function (p) { return p.lines >= 1 && leftOf(st, p.id) > 0; }).slice().sort(function (a, b) { return b.lines - a.lines || a.sort - b.sort; });
    Object.keys(best).forEach(function (m) {
      var e = best[m];
      e.prizes = ps.filter(function (p) { return e.lines >= p.lines; }).map(function (p) { return p.id; });
      if (e.prizes.length) out.push(e);
    });
    return out.sort(function (a, b) { return b.lines - a.lines || b.hits - a.hits || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0); });
  }
  /**
   * 這幾個人要領同一個獎，誰拿到 ⇒ { ok:true, winners:[eligible 的項目] }
   *   或 { ok:false, err:'TIE', tied:[m…], slots:幾個名額, sure:[m…] }（要比大小）；其他 err：NO_PRIZE、NO_LEFT、NOT_ELIGIBLE、EMPTY、BAD_BALLS
   *   tb＝{ dir:'HIGH'|'LOW', balls:{ m: 球號 } }
   */
  function settle(st, prizeId, members, tb) {
    var p = prizeOf(st, prizeId), left = leftOf(st, prizeId), E = {}, list = [], seen = {}, i;
    if (!p || p.lines < 1) return { ok: false, err: 'NO_PRIZE' };
    if (!left) return { ok: false, err: 'NO_LEFT' };
    if (!Array.isArray(members) || !members.length) return { ok: false, err: 'EMPTY' };
    eligible(st).forEach(function (e) { E[e.m] = e; });
    for (i = 0; i < members.length; i++) {
      var e = E[members[i]];
      if (!e || e.prizes.indexOf(prizeId) < 0 || seen[members[i]]) return { ok: false, err: 'NOT_ELIGIBLE', m: members[i] };
      seen[members[i]] = 1; list.push(e);
    }
    if (list.length <= left) return { ok: true, winners: list };
    var score = function (x) { return x.lines * 100 + x.hits; };
    list.sort(function (a, b) { return score(b) - score(a); });
    var cut = score(list[left - 1]);
    var sure = list.filter(function (x) { return score(x) > cut; }), tied = list.filter(function (x) { return score(x) === cut; }), slots = left - sure.length;
    if (tied.length === slots) return { ok: true, winners: sure.concat(tied) };
    var need = { ok: false, err: 'TIE', tied: tied.map(function (x) { return x.m; }), slots: slots, sure: sure.map(function (x) { return x.m; }) };
    if (!tb) return need;
    var D = setOf(st.draws), used = {}, balls = tb.balls || {};
    if (tb.dir !== 'HIGH' && tb.dir !== 'LOW') { need.err = 'BAD_BALLS'; return need; }
    for (i = 0; i < tied.length; i++) {
      var n = balls[tied[i].m];
      if (!isNum(n) || D[n] || used[n]) { need.err = 'BAD_BALLS'; return need; }   // 只能是還沒抽出的球、每人不同號
      used[n] = 1;
    }
    tied.sort(function (a, b) { var d = balls[b.m] - balls[a.m]; return tb.dir === 'HIGH' ? d : -d; });
    return { ok: true, winners: sure.concat(tied.slice(0, slots)), byBall: true };
  }
  function bad(code, extra) { var o = { ok: false, err: code }; if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; }); return o; }
  /** 做一個動作（直接改 st）⇒ { ok:true } 或 { ok:false, err }；不 ok 時 st 完全沒變 */
  function apply(st, op) {
    var i, r, p;
    if (!op || typeof op !== 'object') return bad('BAD_OP');
    switch (op.op) {
      case 'draw':
        if (!isNum(op.num)) return bad('BAD_NUM');
        if (op.seq !== st.draws.length + 1) return bad('OUT_OF_ORDER');
        if (st.draws.indexOf(op.num) >= 0) return bad('DRAWN');
        st.draws.push(op.num);
        return { ok: true };
      case 'undraw':
        if (!st.draws.length || op.seq !== st.draws.length || op.num !== st.draws[st.draws.length - 1]) return bad('OUT_OF_ORDER');
        for (i = 0; i < st.wins.length; i++) if (st.wins[i].s === op.seq) return bad('HAS_WIN');
        st.draws.pop();
        return { ok: true };
      case 'award':
        if (op.seq !== st.draws.length || !st.draws.length) return bad('OUT_OF_ORDER');
        r = settle(st, op.prize, op.members, op.tb);
        if (!r.ok) return r;
        if (op.exp) {   // 主持人手機當場宣布的得獎人：伺服器只能照那個結果記；對不上就停，不可以默默換人
          var said = r.winners.filter(function (w) { return op.exp.indexOf(w.m) >= 0; });
          if (said.length !== op.exp.length) return bad('WINNERS_DIFF');
          r.winners = said;
        }
        r.winners.forEach(function (w) {
          st.wins.push({ m: w.m, p: op.prize, c: w.c, s: st.draws.length, num: st.draws[st.draws.length - 1], lines: w.lines, hits: w.hits,
                         ball: ((r.byBall || op.exp) && op.tb && op.tb.balls[w.m]) ? op.tb.dir + ':' + op.tb.balls[w.m] : '' });
        });
        return { ok: true, winners: r.winners.map(function (w) { return w.m; }) };
      case 'consol':
        p = prizeOf(st, op.prize);
        if (!p || p.lines !== 0) return bad('NO_PRIZE');
        if (!Array.isArray(op.members) || !op.members.length) return bad('EMPTY');
        if (op.members.length > leftOf(st, op.prize)) return bad('NO_LEFT');
        var seen = {};
        for (i = 0; i < op.members.length; i++) {
          var m = op.members[i];
          if (!st.members[m] || winOf(st, m) || seen[m]) return bad('NOT_ELIGIBLE', { m: m });
          seen[m] = 1;
        }
        op.members.forEach(function (m) { st.wins.push({ m: m, p: op.prize, c: '', s: st.draws.length, num: 0, lines: 0, hits: 0, ball: '' }); });
        return { ok: true, winners: op.members.slice() };
      case 'unaward':
        for (i = 0; i < st.wins.length; i++) if (st.wins[i].m === op.m) { st.wins.splice(i, 1); return { ok: true }; }
        return bad('NO_WIN');
    }
    return bad('BAD_OP');
  }
  /** rnd：0～1 的亂數函式；keep＝已經填好的格子（25 格，沒填放 0）⇒ 補滿的 25 個號碼 */
  function fillRandom(keep, rnd) {
    var out = [], used = {}, pool = [], i, n;
    for (i = 0; i < SIZE; i++) { n = keep && isNum(keep[i]) && !used[keep[i]] ? keep[i] : 0; out.push(n); if (n) used[n] = 1; }
    for (n = 1; n <= MAX; n++) if (!used[n]) pool.push(n);
    for (i = pool.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    for (i = 0; i < SIZE; i++) if (!out[i]) out[i] = pool.pop();
    return out;
  }
  return { MAX: MAX, SIZE: SIZE, LINES: LINES, isNum: isNum, cardProblem: cardProblem, look: look, gained: gained, winOf: winOf, prizeOf: prizeOf, leftOf: leftOf,
           eligible: eligible, settle: settle, apply: apply, fillRandom: fillRandom };
})();
