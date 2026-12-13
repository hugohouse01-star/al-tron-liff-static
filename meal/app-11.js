/*
 * 點餐系統 LINE 頁內容（app-10.js；meal-liff-12，v0.10.0：多語言——同仁頁、外殼的訊息照 Portal 的預設語言（中／英／泰）；開頁先用 LINE 的語言，init 回來改用 Portal 設的。
 *   以下是 app-9.js 原本的說明（v0.9.0：投票卡每家店可以看介紹與菜單；開頁的 init 用外殼（boot.js）在 LINE 初始化好就先送的那一個，少等一輪。
 *   以下是 app-8.js 原本的說明（v0.8.4：沒有團又展開過投票時不再畫兩張投票卡；送資料的方式跟 v0.8.2 的 app-7.js 一樣；舊的 app-7.js～app-1.js 原封不動留著給退版用）。
 *   同仁頁＝下面 STAFF_UI BEGIN～END 那一段，跟點餐網頁版 Index.html 裡的一字不差（C:\ClaudeWorkSpace\meal-clasp\_build_liff.py 從 Index.html 抄過來；harness S-29 比對）。
 *   這支只多「怎麼跟伺服器講話」：每個請求都帶 LINE 現拿的 idToken（只放 body），伺服器不開 session；忙線自動重送一次（同一個請求識別碼）；v0.8.2 起等太久也自動再送（最多 3 次，同一個請求識別碼）。
 *   網址的 ?go=vote|order|balance|board 只決定先顯示哪一頁，不執行任何動作（規格 3.1）。
 */
(function () {
  'use strict';
  var B = window.MEAL_BOOT; if (!B) return;
  var $ = function (id) { return document.getElementById(id); };
  //  v0.10.0：外殼自己的字（確認框按鈕、方案 B 提示）用的語言；開頁先照 LINE（boot.js 給的），init 回來改成 Portal 設的
  var LANG = 'zh';
  try { var lg = String(B.lang || '').toLowerCase(); LANG = /^th/.test(lg) ? 'th' : /^zh/.test(lg) || !lg ? 'zh' : 'en'; } catch (eLg) { LANG = 'zh'; }
  /* ==== STAFF_UI BEGIN（同仁頁：網頁版跟 LINE 頁同一份；這一段跟 GitHub meal/app-<版號>.js（v0.9.0 起 app-9.js）裡的一字不差，改這裡要用 _build_liff.py 重產，harness S-29 比對） ==== */
  /* 說明（2 行）搬到 _程式說明.md【Index.html #58】 */
  var MEAL_I18N = {   // 中文原句 ⇒ [英文, 泰文]
    '確定': ['OK', 'ตกลง'], '取消': ['Cancel', 'ยกเลิก'], '連線失敗，請稍後再試': ['Connection failed, please try again later', 'เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่ภายหลัง'], '連線失敗': ['Connection failed', 'เชื่อมต่อไม่สำเร็จ'], '⏳ 處理中，約 10 秒，請不要關閉這一頁': ['⏳ Working… about 10 seconds, please keep this page open', '⏳ กำลังดำเนินการ ประมาณ 10 วินาที กรุณาอย่าปิดหน้านี้'],
    '送出中…': ['Sending…', 'กำลังส่ง…'], '處理中…': ['Working…', 'กำลังดำเนินการ…'], '⏳ 處理中，請稍候': ['⏳ Working, please wait', '⏳ กำลังดำเนินการ กรุณารอสักครู่'], '系統忙線中，還沒送出：等一下再按一次（不會重複）': ['The system is busy and nothing was sent yet: tap again in a moment (it will not be duplicated)', 'ระบบไม่ว่าง ยังไม่ได้ส่ง: รอสักครู่แล้วกดอีกครั้ง (จะไม่ซ้ำ)'],
    '存檔時出了問題，不確定有沒有存到：同一個按鈕再按一次不會重複（存過了就只會顯示結果）': ['Something went wrong while saving and we are not sure it was saved: tap the same button again, it will not be duplicated', 'เกิดปัญหาขณะบันทึก ไม่แน่ใจว่าบันทึกแล้วหรือยัง: กดปุ่มเดิมอีกครั้งได้ จะไม่ซ้ำ'],
    '（不確定有沒有送到：同一個按鈕再按一次不會重複）': [' (not sure it was sent: tapping the same button again will not duplicate it)', ' (ไม่แน่ใจว่าส่งถึงหรือยัง: กดปุ่มเดิมอีกครั้งได้ จะไม่ซ้ำ)'], 'D:這天': ['that day', 'วันนั้น'], 'D:今天': ['today', 'วันนี้'], '今天': ['Today', 'วันนี้'],
    '讀取中…': ['Loading…', 'กำลังโหลด…'], '目前沒有開放點餐': ['Meal ordering is not open right now', 'ขณะนี้ยังไม่เปิดสั่งอาหาร'], '點餐': ['Order', 'สั่งอาหาร'], '餘額': ['Balance', 'ยอดเงิน'], '歷史': ['History', 'ประวัติ'], '我的': ['Me', 'ของฉัน'], '看板': ['Board', 'บอร์ด'],
    '餘額 {0}': ['Balance {0}', 'ยอดเงิน {0}'], '收單到 {0}': ['Order by {0}', 'สั่งได้ถึง {0}'], '✓已點': ['✓ Ordered', '✓ สั่งแล้ว'], '不訂': ['Skipped', 'ไม่สั่ง'], '未點': ['Not ordered', 'ยังไม่สั่ง'], '已取消': ['Cancelled', 'ยกเลิกแล้ว'], '已收單': ['Closed', 'ปิดรับแล้ว'],
    '換看別天': ['Switch day', 'เปลี่ยนวัน'], '這一頁還沒送出的內容會清掉，確定要換？': ['Anything not yet sent on this page will be cleared. Switch anyway?', 'รายการที่ยังไม่ได้ส่งในหน้านี้จะถูกล้าง ต้องการเปลี่ยนหรือไม่?'], '換過去': ['Switch', 'เปลี่ยน'],
    '收起投票': ['Hide vote', 'ซ่อนการโหวต'], '🗳 下個上班日（{0}）投票': ['🗳 Vote for the next workday ({0})', '🗳 โหวตวันทำงานถัดไป ({0})'], '已投': ['Voted', 'โหวตแล้ว'], '美瑛正在處理這一團（鎖單／結帳中）': ['Meiying is processing this group order (locking / settling)', 'เหม่ยอิงกำลังจัดการรอบนี้ (ล็อกออเดอร์ / ชำระเงิน)'],
    '已截止，要更改請找美瑛': ['Ordering has closed. To change it, please ask Meiying', 'ปิดรับแล้ว ถ้าต้องการแก้ไขกรุณาติดต่อเหม่ยอิง'], '已扣款 {0}，餘額 {1}': ['Charged {0}, balance {1}', 'หักเงินแล้ว {0} ยอดเงินคงเหลือ {1}'], '這一團作廢了（停班）': ['This group order was voided (day off)', 'รอบนี้ถูกยกเลิก (วันหยุดงาน)'],
    '這一團取消了': ['This group order was cancelled', 'รอบนี้ถูกยกเลิก'], '已退款 {0}': ['Refunded {0}', 'คืนเงินแล้ว {0}'], '今天沒有點餐': ['No meal ordering today', 'วันนี้ไม่มีการสั่งอาหาร'], '🗳 下個上班日（{0}）想吃哪家？': ['🗳 Next workday ({0}): which restaurant?', '🗳 วันทำงานถัดไป ({0}) อยากกินร้านไหน?'],
    '投票到 {0}': ['Vote by {0}', 'โหวตได้ถึง {0}'], '收起菜單': ['Hide menu', 'ซ่อนเมนู'], '📋 菜單': ['📋 Menu', '📋 เมนู'], '{0} 票': ['{0} votes', '{0} โหวต'], '上次 {0}': ['last {0}', 'ครั้งก่อน {0}'], '你投這家': ['Your vote', 'คุณโหวตร้านนี้'], '投這家': ['Vote', 'โหวตร้านนี้'],
    '你選了：下個上班日不訂': ['You chose: not ordering next workday', 'คุณเลือก: วันทำงานถัดไปไม่สั่ง'], '下個上班日不訂': ['Not ordering next workday', 'วันทำงานถัดไปไม่สั่ง'], '沒有候選店家': ['No restaurants to vote for', 'ไม่มีร้านให้เลือก'], '讀取菜單中…': ['Loading menu…', 'กำลังโหลดเมนู…'],
    '再試一次': ['Try again', 'ลองอีกครั้ง'], '外送門檻 {0}': ['Delivery minimum {0}', 'ยอดขั้นต่ำสำหรับส่ง {0}'], '公休 {0}': ['Closed on {0}', 'หยุดทุก {0}'], '臨時公休 {0}': ['Temporarily closed {0}', 'หยุดพิเศษ {0}'], '週日': ['Sun', 'อา.'], '週一': ['Mon', 'จ.'],
    '週二': ['Tue', 'อ.'], '週三': ['Wed', 'พ.'], '週四': ['Thu', 'พฤ.'], '週五': ['Fri', 'ศ.'], '週六': ['Sat', 'ส.'], '這家店還沒有菜單': ['This restaurant has no menu yet', 'ร้านนี้ยังไม่มีเมนู'], '可選：': ['Options: ', 'ตัวเลือก: '], '只能看；開團之後才能點': ['View only; you can order once the order opens', 'ดูได้อย่างเดียว สั่งได้เมื่อเปิดรอบแล้ว'],
    '✅ 投好了': ['✅ Vote saved', '✅ โหวตแล้ว'], '你{0}不訂': ['You are not ordering {0}', '{0}คุณไม่สั่ง'], '改成要點': ['Order after all', 'เปลี่ยนเป็นสั่ง'], '你{0}沒有點': ['You did not order {0}', '{0}คุณไม่ได้สั่ง'], '✅ 已送出（可修改到 {0}）': ['✅ Sent (you can change it until {0})', '✅ ส่งแล้ว (แก้ไขได้ถึง {0})'],
    '我的點單': ['My order', 'ออเดอร์ของฉัน'], '備註：': ['Note: ', 'หมายเหตุ: '], '合計': ['Total', 'รวม'], '價格已調整，目前 {0}': ['Price adjusted, now {0}', 'ราคาถูกปรับ ตอนนี้ {0}'], '修改': ['Change', 'แก้ไข'], '取消這份': ['Cancel my order', 'ยกเลิกออเดอร์'],
    '取消這份點單': ['Cancel my order', 'ยกเลิกออเดอร์'], '確定{0}不點了？（收單截止前可以再點）': ['Not ordering {0}? (You can order again before ordering closes)', '{0}ไม่สั่งแล้วใช่ไหม? (สั่งใหม่ได้ก่อนปิดรับ)'], '菜單讀不到，請重新整理': ['Could not load the menu, please refresh', 'โหลดเมนูไม่ได้ กรุณารีเฟรช'],
    '跟上次一樣（{0}）': ['Same as last time ({0})', 'เหมือนครั้งก่อน ({0})'], '這幾道{0}沒有、沒帶入：{1}': ['Not available {0}, not added: {1}', '{0}ไม่มีรายการเหล่านี้ จึงไม่ได้ใส่: {1}'], '其他': ['Other', 'อื่น ๆ'], '今日 ': ['Today ', 'วันนี้ '], '{0} 項 {1}': ['{0} items {1}', '{0} รายการ {1}'],
    '點完餘額 {0}': ['Balance after {0}', 'ยอดเงินหลังสั่ง {0}'], '點完餘額已經算進你在別的團點的、還沒扣款的 {0}': ['Balance after already includes {0} you ordered in another order that is not charged yet', 'ยอดเงินหลังสั่งรวม {0} ที่คุณสั่งในรอบอื่นและยังไม่ได้หักเงินแล้ว'],
    '欠超過下限 {0}：請先找美瑛儲值': ['Over the credit limit {0}: please top up with Meiying first', 'ค้างเกินวงเงิน {0}: กรุณาเติมเงินกับเหม่ยอิงก่อน'], '餘額不足，點完會欠 {0}': ['Not enough balance: you will owe {0}', 'ยอดเงินไม่พอ สั่งแล้วจะค้าง {0}'],
    '送出': ['Send', 'ส่ง'], '{0}不訂': ['Not ordering {0}', '{0}ไม่สั่ง'], '不改了': ['Keep as is', 'ไม่แก้แล้ว'], '確定{0}不訂？（收單截止前可以改）': ['Not ordering {0}? (You can change this before ordering closes)', '{0}ไม่สั่งใช่ไหม? (เปลี่ยนได้ก่อนปิดรับ)'],
    '好，{0}不訂': ['OK, not ordering {0}', 'ตกลง {0}ไม่สั่ง'], '備註（例：飯少一點）': ['Note (e.g. less rice)', 'หมายเหตุ (เช่น ข้าวน้อย)'], '必選 {0}': ['pick {0}', 'ต้องเลือก {0}'], '可選，最多 {0}': ['optional, up to {0}', 'เลือกได้ สูงสุด {0}'], '可選': ['optional', 'เลือกได้'],
    '你的固定需求「{0}」這道沒有這個選項，要寫在備註嗎？': ['This dish has no option for your usual request "{0}". Add it as a note?', 'เมนูนี้ไม่มีตัวเลือกสำหรับความต้องการประจำ "{0}" ต้องการเขียนในหมายเหตุไหม?'], '數量': ['Qty', 'จำนวน'], '還要選：{0}': ['Still need: {0}', 'ยังต้องเลือก: {0}'],
    '加入': ['Add', 'เพิ่ม'], '目前餘額 {0}': ['Current balance {0}', 'ยอดเงินปัจจุบัน {0}'], '期初': ['Opening balance', 'ยอดยกมา'], '儲值': ['Top-up', 'เติมเงิน'], '扣款': ['Charge', 'หักเงิน'], '更正': ['Correction', 'แก้ไข'], '攤提': ['Shared cost', 'หารค่าใช้จ่าย'],
    '退款': ['Refund', 'คืนเงิน'], '還沒有明細': ['No records yet', 'ยังไม่มีรายการ'], '最近 30 天沒有點過': ['No orders in the last 30 days', 'ไม่มีการสั่งใน 30 วันที่ผ่านมา'], '例：不要香菜、飯少': ['e.g. no cilantro, less rice', 'เช่น ไม่ใส่ผักชี, ข้าวน้อย'],
    '我的固定需求': ['My usual requests', 'ความต้องการประจำของฉัน'], '點到有這個選項的菜會自動勾；沒有的會提醒你寫備註（用頓號或逗號分開）': ['Dishes with a matching option get it ticked automatically; otherwise you will be reminded to add a note (separate with commas)', 'เมนูที่มีตัวเลือกตรงกันจะถูกเลือกให้อัตโนมัติ ถ้าไม่มีจะเตือนให้เขียนหมายเหตุ (คั่นด้วยจุลภาค)'],
    '存檔': ['Save', 'บันทึก'], '已存': ['Saved', 'บันทึกแล้ว'], 'LINE 身分過期了，重新登入中…（這一下沒有送出）': ['Your LINE login expired, signing in again… (this tap was not sent)', 'การเข้าสู่ระบบ LINE หมดอายุ กำลังเข้าสู่ระบบใหม่… (ครั้งนี้ยังไม่ได้ส่ง)'],
    '等太久，不確定有沒有送到：請重新整理看看，再決定要不要再按一次': ['No reply for too long, not sure it was sent: refresh and check before tapping again', 'รอนานเกินไป ไม่แน่ใจว่าส่งถึงหรือยัง: กรุณารีเฟรชเพื่อตรวจสอบก่อนกดอีกครั้ง'], '連線失敗，請稍後再按一次': ['Connection failed, please tap again later', 'เชื่อมต่อไม่สำเร็จ กรุณากดอีกครั้งภายหลัง'],
    '網路太慢、等不到回應，請稍後再按一次': ['The network is too slow and there was no reply, please tap again later', 'เครือข่ายช้าเกินไปและไม่มีการตอบกลับ กรุณากดอีกครั้งภายหลัง'], '伺服器的回應看不懂：請關掉這一頁，再從 LINE 打開': ['Unexpected reply from the server: close this page and open it again from LINE', 'เซิร์ฟเวอร์ตอบกลับผิดปกติ: กรุณาปิดหน้านี้แล้วเปิดใหม่จาก LINE'],
    '伺服器沒有回應內容': ['The server sent an empty reply', 'เซิร์ฟเวอร์ไม่ได้ส่งข้อมูลกลับมา'], 'LINE 身分過期了：請關掉這一頁，再從 LINE 選單打開': ['Your LINE login expired: close this page and open it again from the LINE menu', 'การเข้าสู่ระบบ LINE หมดอายุ: กรุณาปิดหน้านี้แล้วเปิดใหม่จากเมนู LINE'],
    'LINE 身分一直過期：請關掉這一頁，從 LINE 打開': ['Your LINE login keeps expiring: close this page and open it from LINE', 'การเข้าสู่ระบบ LINE หมดอายุซ้ำ ๆ: กรุณาปิดหน้านี้แล้วเปิดจาก LINE'], 'LINE 身分過期了，重新登入中…': ['Your LINE login expired, signing in again…', 'การเข้าสู่ระบบ LINE หมดอายุ กำลังเข้าสู่ระบบใหม่…'],
    '已在這個聊天室送出「{0}」，稍後會收到確認卡': ['Sent "{0}" in this chat; you will get a confirmation card shortly', 'ส่ง "{0}" ในแชตนี้แล้ว อีกสักครู่จะได้รับการ์ดยืนยัน'], 'E:AUTH_REQUIRED': ['Please open it again from the AL-TRON portal', 'กรุณาเปิดใหม่จากพอร์ทัล AL-TRON'],
    'E:SSO_LOGGED_OUT': ['You logged out of the portal, please log in again', 'คุณออกจากระบบพอร์ทัลแล้ว กรุณาเข้าสู่ระบบใหม่'], 'E:PERM_DENIED': ['You do not have permission', 'คุณไม่มีสิทธิ์'], 'E:MEAL_CLOSED': ['Meal ordering is not open right now', 'ขณะนี้ยังไม่เปิดสั่งอาหาร'],
    'E:NOT_FOUND': ['Not found', 'ไม่พบข้อมูล'], 'E:GROUP_STATE': ['This group order is no longer taking orders', 'รอบนี้ไม่รับออเดอร์แล้ว'], 'E:GROUP_LOCKING': ['This group order is being processed, please try again shortly', 'รอบนี้กำลังดำเนินการ กรุณาลองใหม่อีกสักครู่'],
    'E:POLL_CLOSED': ['Voting has closed', 'ปิดโหวตแล้ว'], 'E:POLL_VOID': ['This vote was cancelled', 'การโหวตนี้ถูกยกเลิก'], 'E:POLL_TOO_LATE': ['Voting for that day has closed', 'ปิดโหวตของวันนั้นแล้ว'], 'E:ORDER_CLOSED': ['Ordering has closed', 'ปิดรับออเดอร์แล้ว'],
    'E:OVER_FLOOR': ['Not enough balance', 'ยอดเงินไม่พอ'], 'E:VERSION_CONFLICT': ['Your order was changed somewhere else and has been reloaded: please check and send again', 'ออเดอร์ของคุณถูกแก้ไขจากที่อื่นและโหลดใหม่แล้ว: กรุณาตรวจสอบแล้วส่งอีกครั้ง'],
    'E:NO_MENU': ['The menu could not be loaded', 'โหลดเมนูไม่ได้'], 'E:BAD_VALUE': ['Please check what you entered', 'กรุณาตรวจสอบข้อมูลที่กรอก'], 'E:BAD_REQUEST': ['Invalid request', 'คำขอไม่ถูกต้อง'], 'E:BUSY': ['The system is busy, please try again later', 'ระบบไม่ว่าง กรุณาลองใหม่ภายหลัง'],
    'E:WRITE_UNCERTAIN': ['Error while saving: refresh to check whether it worked', 'เกิดข้อผิดพลาดขณะบันทึก: กรุณารีเฟรชเพื่อตรวจสอบ'], 'E:UNEXPECTED': ['Something went wrong, please try again later', 'เกิดข้อผิดพลาด กรุณาลองใหม่ภายหลัง'],
    'E:REQ_REUSED': ['This request was already handled: please tap again', 'คำขอนี้ถูกดำเนินการแล้ว: กรุณากดอีกครั้ง'], 'E:NOTHING_CHANGED': ['Nothing to change', 'ไม่มีอะไรต้องเปลี่ยน'], 'E:STORE_NOT_ACTIVE': ['This restaurant is not open', 'ร้านนี้ไม่ได้เปิด'],
    'E:TOO_LARGE': ['Too much data', 'ข้อมูลมากเกินไป'], 'E:LIFF_TOKEN_INVALID': ['Invalid LINE login: close this page and open it again from LINE', 'การเข้าสู่ระบบ LINE ไม่ถูกต้อง: กรุณาปิดหน้านี้แล้วเปิดใหม่จาก LINE'], 'E:LIFF_TOKEN_EXPIRED': ['Your LINE login expired', 'การเข้าสู่ระบบ LINE หมดอายุ'],
    'E:LINE_NOT_BOUND': ['Please link your LINE to the AL-TRON official account first (ask the admin for a link code)', 'กรุณาเชื่อม LINE กับบัญชีทางการของ AL-TRON ก่อน (ขอรหัสเชื่อมจากผู้ดูแล)'], 'S:取消': ['Cancelled', 'ยกเลิกแล้ว'], 'E:PORTAL_UNAVAILABLE': ['Cannot check your account right now, please try again later', 'ตรวจสอบบัญชีไม่ได้ในขณะนี้ กรุณาลองใหม่ภายหลัง'], 'E:LINE_UNAVAILABLE': ['Cannot confirm your LINE login right now, please try again later', 'ยืนยันตัวตน LINE ไม่ได้ในขณะนี้ กรุณาลองใหม่ภายหลัง'], 'E:ACCOUNT_UNKNOWN': ['No account is linked to this LINE, please contact the admin', 'ไม่พบบัญชีที่เชื่อมกับ LINE นี้ กรุณาติดต่อผู้ดูแล'], 'E:ACCOUNT_DISABLED': ['This account is disabled', 'บัญชีนี้ถูกปิดใช้งาน'], 'E:SOLD_OUT': ['This item is sold out or no longer available', 'รายการนี้หมดแล้วหรือไม่มีขายแล้ว'], 'E:LINE_BIND_BROKEN': ['There is a problem with your LINE link, please contact the admin', 'การเชื่อม LINE มีปัญหา กรุณาติดต่อผู้ดูแล'],
    'G:不要香菜': ['No cilantro', 'ไม่ใส่ผักชี'], 'G:不要蔥': ['No scallions', 'ไม่ใส่ต้นหอม'], 'G:不要蒜': ['No garlic', 'ไม่ใส่กระเทียม'], 'G:不要辣': ['Not spicy', 'ไม่เผ็ด'], 'G:不辣': ['Not spicy', 'ไม่เผ็ด'], 'G:小辣': ['Mild', 'เผ็ดน้อย'], 'G:中辣': ['Medium spicy', 'เผ็ดกลาง'],
    'G:大辣': ['Extra spicy', 'เผ็ดมาก'], 'G:辣': ['Spicy', 'เผ็ด'], 'G:辣度': ['Spice level', 'ระดับความเผ็ด'], 'G:飯少': ['Less rice', 'ข้าวน้อย'], 'G:飯多': ['More rice', 'ข้าวเยอะ'], 'G:加飯': ['Extra rice', 'เพิ่มข้าว'], 'G:飯量': ['Rice amount', 'ปริมาณข้าว'],
    'G:白飯': ['White rice', 'ข้าวสวย'], 'G:飯': ['Rice', 'ข้าว'], 'G:麵': ['Noodles', 'บะหมี่'], 'G:米粉': ['Rice vermicelli', 'เส้นหมี่'], 'G:冬粉': ['Glass noodles', 'วุ้นเส้น'], 'G:粄條': ['Flat rice noodles', 'เส้นใหญ่'], 'G:主食': ['Staple', 'อาหารหลัก'],
    'G:主菜': ['Main dish', 'อาหารจานหลัก'], 'G:湯': ['Soup', 'ซุป'], 'G:湯品': ['Soups', 'ซุป'], 'G:小菜': ['Side dishes', 'เครื่องเคียง'], 'G:配菜': ['Side dishes', 'กับข้าวเคียง'], 'G:飲料': ['Drinks', 'เครื่องดื่ม'], 'G:便當': ['Lunch box', 'ข้าวกล่อง'],
    'G:套餐': ['Set meal', 'อาหารชุด'], 'G:加購': ['Add-ons', 'สั่งเพิ่ม'], 'G:加點': ['Add-ons', 'สั่งเพิ่ม'], 'G:飯類': ['Rice dishes', 'เมนูข้าว'], 'G:麵類': ['Noodle dishes', 'เมนูเส้น'], 'G:大': ['Large', 'ใหญ่'], 'G:中': ['Medium', 'กลาง'], 'G:小': ['Small', 'เล็ก'],
    'G:大碗': ['Large bowl', 'ชามใหญ่'], 'G:小碗': ['Small bowl', 'ชามเล็ก'], 'G:加大': ['Upsize', 'เพิ่มขนาด'], 'G:加蛋': ['Add egg', 'เพิ่มไข่'], 'G:滷蛋': ['Braised egg', 'ไข่พะโล้'], 'G:荷包蛋': ['Fried egg', 'ไข่ดาว'], 'G:煎蛋': ['Fried egg', 'ไข่ดาว'],
    'G:湯麵': ['Noodle soup', 'บะหมี่น้ำ'], 'G:乾麵': ['Dry noodles', 'บะหมี่แห้ง'], 'G:乾': ['Dry', 'แห้ง'], 'G:冰': ['Iced', 'เย็น'], 'G:熱': ['Hot', 'ร้อน'], 'G:去冰': ['No ice', 'ไม่ใส่น้ำแข็ง'], 'G:少冰': ['Less ice', 'น้ำแข็งน้อย'], 'G:無糖': ['No sugar', 'ไม่ใส่น้ำตาล'],
    'G:半糖': ['Half sugar', 'หวานครึ่งเดียว'], 'G:正常': ['Regular', 'ปกติ'], 'G:其他': ['Other', 'อื่น ๆ']
  };
  var MEAL_WD = { zh: ['日', '一', '二', '三', '四', '五', '六'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], th: ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'] };
  function mealLang(x) { x = String(x || '').toLowerCase(); return x === 'en' || x === 'th' ? x : 'zh'; }
  function mealT(lang, s, a) {
    var i = lang === 'en' ? 0 : lang === 'th' ? 1 : -1, r = i >= 0 && Object.prototype.hasOwnProperty.call(MEAL_I18N, s) ? MEAL_I18N[s][i] : s;
    return a ? String(r).replace(/\{(\d)\}/g, function (m, n) { return a[n] === undefined || a[n] === null ? '' : String(a[n]); }) : r;
  }
  /* 說明（1 行）搬到 _程式說明.md【Index.html #59】 */
  function mealWd(lang, ymd, long) {
    var p = String(ymd || '').split('-'), dt = p.length === 3 ? new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]))) : null;
    if (!dt || isNaN(dt.getTime())) return '';
    var w = (MEAL_WD[lang] || MEAL_WD.zh)[dt.getUTCDay()];
    return lang === 'zh' && long ? '週' + w : w;
  }
  /* 說明（1 行）搬到 _程式說明.md【Index.html #60】 */
  function mealName(lang, zh, it) {
    if (lang === 'zh' || !it) return zh;
    var t = String(it['name_' + lang] || (lang === 'th' ? it.name_en : '') || '').trim();
    return t && t !== zh ? t + '（' + zh + '）' : zh;
  }
  //  選項、分類：先查這家店的譯文（v0.10.1 說明助理翻的，tr＝{中文: [英, 泰]}），再查固定對照表，都沒有就中文
  function mealGl(lang, x, tr) {
    if (lang === 'zh' || !x) return x;
    var a = tr && Object.prototype.hasOwnProperty.call(tr, x) ? tr[x] : null, t = a ? (lang === 'th' ? a[1] || a[0] : a[0]) : '';
    t = String(t || '').trim();
    if (t) return t !== x ? t + '（' + x + '）' : x;
    var k = 'G:' + x; t = mealT(lang, k);
    return t !== k ? t + '（' + x + '）' : x;
  }
  function mealStaffUi(root, api, opt) {
    opt = opt || {};
    var U = { lang: mealLang(opt.lang), d: null, tab: opt.tab || 'today', cart: [], editing: false, busy: false, btn: null, pick: '', at: 0, req: '', reqHold: false, reqSig: '', showVote: !!opt.vote, seq: 0, photos: {}, sheet: null, menus: {}, menuOpen: '' };
    function h(tag, cls, kids) {
      var e = document.createElement(tag); if (cls) e.className = cls;
      (Array.isArray(kids) ? kids : [kids]).forEach(function (k) { if (k === null || k === undefined || k === false || k === '') return; e.appendChild(typeof k === 'object' && k.nodeType ? k : document.createTextNode(String(k))); });
      return e;
    }
    function wipe(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }
    function b(label, cls, fn) { var x = h('button', 'b' + (cls ? ' ' + cls : ''), label); x.type = 'button'; x.addEventListener('click', function () { if (!U.busy) { U.btn = x; fn(); } }); return x; }
    function $m(n) { return '$' + String(Number(n) || 0); }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #61】 */
    function T(s, a) { return mealT(U.lang, s, a); }
    function SEP() { return U.lang === 'zh' ? '、' : ', '; }
    function nmOf(it) { return mealName(U.lang, String(it.name_zh || it.name || ''), it); }
    function gl(x, tr) { return mealGl(U.lang, x, tr && typeof tr === 'object' ? tr : (snap() || {}).tr); }   // .map(gl) 會把序號當第二個參數傳進來
    function wdS(ymd, long) { return mealWd(U.lang, ymd, long); }
    function lineName(l) { var it = itemOf(l.item_id); return U.lang === 'zh' || !it || it.name_zh !== l.name ? l.name : mealName(U.lang, l.name, it); }   // 品項改過名（點的時候的名稱跟今天不一樣）⇒ 只顯示中文，不配今天的譯名   // 中文照舊用點的時候的名稱（常點按鈕：品項改名後還是舊名，跟以前一樣）
    function toast(m, bad) { if (opt.toast) opt.toast(m, bad); }
    function confirmBox(t, m, ok) { return opt.ask ? opt.ask(t, m, ok || T('確定'), T('取消')) : Promise.resolve(true); }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #62】 */
    function errMsg(e) {
      if (!e || !e.message) return T('連線失敗，請稍後再試');
      if (U.lang === 'zh' || e.uncertain) return e.message;
      var k = 'E:' + (e.errorCode || ''), t = mealT(U.lang, k);
      return t !== k ? t + '（' + e.message + '）' : T(e.message);
    }
    function rid() {
      if (U.reqHold && U.req) return U.req;
      var a = new Uint8Array(12); try { crypto.getRandomValues(a); } catch (x) { for (var i = 0; i < 12; i++) a[i] = Math.floor(Math.random() * 256); }
      U.req = Array.prototype.map.call(a, function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); return U.req;
    }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #63】 */
    function busyShow(word, note) {
      var x = U.btn, s = { btn: null, label: '', bar: h('div', 'hint su-busy', note || T('⏳ 處理中，約 10 秒，請不要關閉這一頁')) };
      if (x && !x.disabled) { s.btn = x; s.label = x.textContent; x.textContent = word || T('送出中…'); x.disabled = true; }   // 已經灰的（另一筆寫入正在用它）不接手；按得到的按鈕本來就不是灰的 ⇒ 結束時直接放開
      s.bar.setAttribute('role', 'status'); s.bar.style.cssText = 'position:sticky;top:60px;z-index:4';
      root.insertBefore(s.bar, root.firstChild);
      return s;
    }
    function busyHide(s) {
      if (s.bar.parentNode) s.bar.parentNode.removeChild(s.bar);
      if (s.btn) { s.btn.textContent = s.label; s.btn.disabled = false; }
    }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #64】 */
    function ask2(action, args) {
      U.busy = true; var bs = busyShow(T('處理中…'), T('⏳ 處理中，請稍候')), pr;
      try { pr = api(action, args); } catch (eQ) { pr = Promise.reject(eQ); }
      return pr.then(function (r) { U.busy = false; busyHide(bs); return r; }, function (e) { U.busy = false; busyHide(bs); throw e; });
    }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #65】 */
    function write(action, args) {
      var sig = action + '|' + JSON.stringify(args);
      if (U.reqSig !== sig) U.reqHold = false;
      args.reqId = rid(); U.reqSig = sig; U.busy = true;
      var bs = busyShow(), pr;
      try { pr = api(action, args); } catch (eS) { pr = Promise.reject(eS); }   // 送的當下就丟例外也要走失敗那條路恢復畫面（不然會一直卡在送出中）
      return pr.then(function (r) { U.busy = false; U.reqHold = false; busyHide(bs); return r; }, function (e) {
        U.busy = false; busyHide(bs); var c = e && e.errorCode; U.reqHold = !c || c === 'UNEXPECTED' || c === 'WRITE_UNCERTAIN' || c === 'BUSY';
        if (U.reqHold) {
          var um = c === 'BUSY' ? T('系統忙線中，還沒送出：等一下再按一次（不會重複）') : c === 'WRITE_UNCERTAIN' ? T('存檔時出了問題，不確定有沒有存到：同一個按鈕再按一次不會重複（存過了就只會顯示結果）') : (e && e.message ? errMsg(e) : T('連線失敗')) + T('（不確定有沒有送到：同一個按鈕再按一次不會重複）');
          e = { message: um, errorCode: c || '', uncertain: true };
        }
        throw e;
      });
    }
    function hm(ts) { return String(ts || '').substring(11, 16); }
    function md(ymd) { var p = String(ymd || '').split('-'); return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) : String(ymd || ''); }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #66】 */
    function closeTxt(ts) { var day = String(ts || '').substring(0, 10), sd = U.d && U.d.serverDay; return (sd && day && day !== sd ? md(day) + ' ' : '') + hm(ts); }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #67】 */
    function notToday() { var t = U.d && U.d.today; return t && t.isToday === false ? '（' + md(t.date) + '）' : ''; }
    function whichDay() { var t = U.d && U.d.today; return t && t.isToday === false ? '⚠ 這是 ' + md(t.date) + '（' + String(t.wd || '').replace('週', '') + '）的團，不是今天的\n' : ''; }
    function dayW() { var x = U.d && U.d.today && U.d.today.isToday === false; return U.lang === 'zh' ? (x ? '這天' : '今天') : T(x ? 'D:這天' : 'D:今天'); }   // 句子中間的「今天／這天」（英文小寫）；分頁的「今天」另外一句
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
    /* 說明（1 行）搬到 _程式說明.md【Index.html #68】 */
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
      wipe(root).appendChild(h('div', 'muted', T('讀取中…')));
      return api('init', { pick: U.pick || '', m: 1 }).then(function (d) {
        if (seq !== U.seq) return;
        U.d = d; U.lang = mealLang(d.me && d.me.lang); U.editing = false; U.sheet = null;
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
      if (!d.open) { root.appendChild(h('div', 'empty', T('目前沒有開放點餐'))); return; }
      var tabs = [['today', d.today && d.today.isToday === false ? T('點餐') : T('今天')], ['bal', T('餘額')], ['hist', T('歷史')], ['me', T('我的')]], adv = !!(opt.board && d.me && d.me.can && d.me.can.advanced);
      if (adv) tabs.push(['board', T('看板')]);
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
      var line = h('div', 'su-head', [h('b', '', '🍱 ' + md(t.date) + '（' + wdS(t.date) + '）'), h('span', 'su-bal' + (d.balance < 0 ? ' neg' : ''), T('餘額 {0}', [$m(d.balance)]))]);
      var sub = g ? h('div', 'muted', (g.store_name || g.store_id) + ' · ' + (g.status === 'OPEN' ? T('收單到 {0}', [closeTxt(g.order_close_at)]) : '')) : null;
      return h('div', 'card su-top', [line, sub]);
    }
    //  v0.8.0 日期籤：可以看的團有兩個以上才出現；按了就換看那一團（重讀）
    function drawPicker(box) {
      var d = U.d, gs = d.groups || [], cur = d.today && d.today.group ? d.today.group.group_id : '';
      if (gs.length < 2) return;
      var bar = h('div', 'mtabs su-days');
      gs.forEach(function (x) {
        var tag = ' ' + (x.my === 'ORDERED' ? T('✓已點') : x.my === 'SKIPPED' ? T('不訂') : x.stage === 'ORDERING' ? T('未點') : x.stage === 'CANCELLED' ? T('已取消') : T('已收單'));
        var bt = b(md(x.date) + '（' + wdS(x.date) + '）' + (x.store_name ? ' ' + x.store_name : '') + tag, '', function () {
          if (x.group_id === cur) return;
          var go = function () { U.pick = x.group_id; U.showVote = false; load(); }, mo = d.today && d.today.myOrder;
          if (U.tab === 'today' && U.cart.length && (U.editing || !(mo && mo.status === 'ORDERED'))) confirmBox(T('換看別天'), T('這一頁還沒送出的內容會清掉，確定要換？'), T('換過去')).then(function (y) { if (y) go(); });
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
      if (d.poll && t.stage !== 'NONE' && t.stage !== 'CANCELLED') box.appendChild(b((U.showVote ? T('收起投票') : T('🗳 下個上班日（{0}）投票', [wdS(d.poll.date, true) + ' ' + md(d.poll.date)])) + (d.poll.mine ? '　' + T('已投') : ''), '', function () { U.showVote = !U.showVote; render(); }));
      var voteBelow = ['ORDERING', 'CLOSED_WAIT', 'LOCKED', 'CANCELLED'].indexOf(t.stage) < 0;   // 下面那串最後一句會自己畫投票卡（沒有團）
      if (U.showVote && d.poll && !voteBelow) drawVote(box);   // v0.8.4：沒有團又展開過 ⇒ 以前會畫兩張一樣的
      if (t.stage === 'ORDERING') { if (t.myOrder && t.myOrder.status === 'ORDERED' && !U.editing) drawMine(box, true); else if (t.myOrder && t.myOrder.status === 'SKIPPED' && !U.editing) drawSkipped(box); else drawMenu(box); }
      else if (t.stage === 'CLOSED_WAIT') { drawMine(box, false); box.appendChild(h('div', 'hint', t.group && t.group.status !== 'OPEN' ? T('美瑛正在處理這一團（鎖單／結帳中）') : T('已截止，要更改請找美瑛'))); }
      else if (t.stage === 'LOCKED') { drawMine(box, false); box.appendChild(h('div', 'hint', T('已扣款 {0}，餘額 {1}', [$m(t.net), $m(d.balance)]))); }
      else if (t.stage === 'CANCELLED') box.appendChild(h('div', 'card', [h('b', '', t.group.status === 'VOID' ? T('這一團作廢了（停班）') : T('這一團取消了')), h('div', 'muted', t.group.cancel_reason || ''), t.refund ? h('div', '', T('已退款 {0}', [$m(t.refund)])) : null]));
      else if (d.poll) drawVote(box);
      else box.appendChild(h('div', 'empty', T('今天沒有點餐')));
    }
    function drawVote(box) {
      var p = U.d.poll, card = h('div', 'card su-vote', [h('h3', '', T('🗳 下個上班日（{0}）想吃哪家？', [wdS(p.date, true) + ' ' + md(p.date)])), h('div', 'muted', T('投票到 {0}', [md(p.close_at.substring(0, 10)) + ' ' + hm(p.close_at)]))]);
      p.candidates.forEach(function (c) {
        var mb = b(U.menuOpen === c.store_id ? T('收起菜單') : T('📋 菜單'), 'su-mb', function () { toggleMenu(c.store_id); });
        card.appendChild(h('div', 'su-cand' + (p.mine === c.store_id ? ' mine' : ''), [h('div', '', [h('b', '', c.name), '　' + T('{0} 票', [c.votes]) + (c.last ? '　' + T('上次 {0}', [md(c.last)]) : '')]), h('div', 'muted', [c.voters.join(' '), ' ', mb]),
          p.mine === c.store_id ? h('span', 'badge on', T('你投這家')) : b(T('投這家'), 'p', function () { vote(c.store_id); })]));
        if (U.menuOpen === c.store_id) card.appendChild(drawStoreMenu(c.store_id));
      });
      card.appendChild(p.mine === 'NONE' ? h('div', 'badge off', T('你選了：下個上班日不訂')) : b(T('下個上班日不訂'), '', function () { vote('NONE'); }));
      if (!p.candidates.length) card.appendChild(h('div', 'muted', T('沒有候選店家')));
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
      if (m.loading) { box.appendChild(h('div', 'muted', T('讀取菜單中…'))); return box; }
      if (m.err) { box.appendChild(h('div', 'hint warn', m.err)); box.appendChild(b(T('再試一次'), '', function () { U.menus[id] = null; U.menuOpen = ''; toggleMenu(id); })); return box; }
      var d = m.d || {}, st = d.store || {}, info = [];
      var itr = U.lang === 'zh' ? '' : (U.lang === 'th' && st.intro_th) || st.intro_en || '';
      if (st.intro) box.appendChild(h('div', 'su-intro', itr ? [itr, h('div', 'muted', st.intro)] : st.intro));
      if (st.min_order) info.push(T('外送門檻 {0}', [$m(st.min_order)]));
      if (st.closed_weekdays && st.closed_weekdays.length) info.push(T('公休 {0}', [st.closed_weekdays.map(function (w) { return T(w); }).join(SEP())]));
      if (st.closed_dates && st.closed_dates.length) info.push(T('臨時公休 {0}', [st.closed_dates.map(md).join(SEP())]));
      if (info.length) box.appendChild(h('div', 'muted', info.join('　')));
      var cats = d.categories || [];
      if (!cats.length) box.appendChild(h('div', 'muted', T('這家店還沒有菜單')));
      cats.forEach(function (cg) {
        box.appendChild(h('div', 'su-cat', gl(cg.name, d.tr)));
        cg.items.forEach(function (it) { box.appendChild(h('div', 'su-line', [h('span', '', [nmOf(it), it.opts ? h('span', 'muted', '　' + T('可選：') + (Array.isArray(it.optList) ? it.optList.map(function (x) { return gl(x, d.tr); }).join(SEP()) : it.opts)) : null]), h('span', '', $m(it.price))])); });
      });
      box.appendChild(h('div', 'muted', T('只能看；開團之後才能點')));
      return box;
    }
    function vote(ch) { write('vote', { pollId: U.d.poll.poll_id, choice: ch }).then(function () { toast(T('✅ 投好了')); load(); }, function (e) { toast(errMsg(e), true); if (e && e.errorCode && !e.uncertain) load(); }); }
    function drawSkipped(box) { box.appendChild(h('div', 'card', [h('b', '', T('你{0}不訂', [dayW()])), h('div', 'bar', [b(T('改成要點'), 'p', function () { U.editing = true; render(); })])])); }
    function drawMine(box, canEdit) {
      var t = U.d.today, o = t.myOrder;
      if (!o || o.status !== 'ORDERED') { box.appendChild(h('div', 'empty', o && o.status === 'SKIPPED' ? T('你{0}不訂', [dayW()]) : T('你{0}沒有點', [dayW()]))); return; }
      var card = h('div', 'card', [h('h3', '', canEdit ? T('✅ 已送出（可修改到 {0}）', [closeTxt(t.group.order_close_at)]) : T('我的點單'))]);
      o.lines.forEach(function (l) { card.appendChild(h('div', 'su-line', [h('span', '', lineName(l) + (l.options.length ? '（' + l.options.map(function (x) { return gl(x.name); }).join(SEP()) + '）' : '') + (l.remark ? '　' + T('備註：') + l.remark : '')), h('span', '', $m(l.unit) + ' × ' + l.qty)])); });
      var tot = o.lines.reduce(function (a, l) { return a + l.unit * l.qty; }, 0);
      card.appendChild(h('div', 'su-line su-sum', [h('b', '', T('合計')), h('b', '', $m(o.locked_total !== null && t.stage === 'LOCKED' ? o.locked_total : tot))]));
      if (t.priceAdjusted && canEdit) card.appendChild(h('div', 'hint warn', T('價格已調整，目前 {0}', [$m(tot)])));
      if (canEdit) card.appendChild(h('div', 'bar', [b(T('修改'), 'p', function () { U.editing = true; U.cart = fromOrder(o); render(); }), b(T('取消這份'), '', cancelMine)]));
      box.appendChild(card);
    }
    function cancelMine() {
      confirmBox(T('取消這份點單'), T('確定{0}不點了？（收單截止前可以再點）', [dayW()]), T('取消這份')).then(function (y) {
        if (!y) return;
        write('cancel', { groupId: U.d.today.group.group_id, expected: U.d.today.myOrder.version }).then(function () { toast(T('已取消')); load(); }, function (e) { toast(errMsg(e), true); if (e && e.errorCode && !e.uncertain) load(); });
      });
    }
    function drawMenu(box) {
      var t = U.d.today, s = t.menu, d = U.d;
      if (!s) { box.appendChild(h('div', 'empty', T('菜單讀不到，請重新整理'))); return; }
      var quick = h('div', 'bar');
      if (t.lastTime && t.lastTime.lines.length) quick.appendChild(b(T('跟上次一樣（{0}）', [md(t.lastTime.date)]), '', function () { U.cart = t.lastTime.lines.map(function (l) { return { item_id: l.item_id, qty: l.qty, opts: l.opts, remark: l.remark || '' }; }); if (t.lastTime.dropped.length) toast(T('這幾道{0}沒有、沒帶入：{1}', [dayW(), t.lastTime.dropped.join(SEP())]), true); render(); }));
      (t.favorites || []).forEach(function (f) { quick.appendChild(b('⭐ ' + lineName(f) + (f.options.length ? '（' + f.options.map(gl).join(SEP()) + '）' : ''), '', function () { U.cart.push({ item_id: f.item_id, qty: 1, opts: f.opts, remark: '' }); render(); })); });
      if (quick.firstChild) box.appendChild(quick);
      var cats = (s.categories || []).slice(); s.items.forEach(function (it) { if (cats.indexOf(it.category) < 0) cats.push(it.category); });
      var want = [];
      cats.forEach(function (c) {
        var its = s.items.filter(function (it) { return it.category === c; }); if (!its.length) return;
        box.appendChild(h('div', 'su-cat', '── ' + (c ? gl(c) : T('其他')) + ' ──'));
        its.forEach(function (it) {
          var im = h('img', 'su-th'); im.alt = ''; if (U.photos[it.item_id]) im.src = U.photos[it.item_id]; else if (it.thumb_file_id) want.push(it.item_id);
          im.setAttribute('data-item', it.item_id);
          var p = dayBase(it), row = h('div', 'su-item', [im, h('div', 'su-nm', [h('div', '', nmOf(it)), it.note ? h('div', 'muted', it.note) : null]), h('div', 'su-pr', (p !== Number(it.price) ? T('今日 ') : '') + $m(p)), b('＋', 'p', function () { openSheet(it); })]);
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
      var card = h('div', 'card su-cart', [h('div', 'su-line', [h('b', '', '🛒 ' + T('{0} 項 {1}', [U.cart.reduce(function (a, l) { return a + l.qty; }, 0), $m(tot)])), h('span', after < 0 ? 'neg' : '', T('點完餘額 {0}', [$m(after)]))])]);
      U.cart.forEach(function (l, i) {
        var it = itemOf(l.item_id), nm = (it ? nmOf(it) : l.item_id) + (optNames(l).length ? '（' + optNames(l).map(gl).join(SEP()) + '）' : '') + (l.remark ? '　' + l.remark : '');
        card.appendChild(h('div', 'su-line', [h('span', '', nm), h('span', '', [$m(units[i]) + ' ', b('−', '', function () { if (l.qty > 1) l.qty--; else U.cart.splice(i, 1); render(); }), ' ' + l.qty + ' ', b('＋', '', function () { if (l.qty < 20) l.qty++; render(); })])]));
      });
      if (other > 0) card.appendChild(h('div', 'muted', T('點完餘額已經算進你在別的團點的、還沒扣款的 {0}', [$m(other)])));
      if (after < 0) card.appendChild(h('div', 'hint warn', bad ? T('欠超過下限 {0}：請先找美瑛儲值', [$m(d.floor)]) : T('餘額不足，點完會欠 {0}', [$m(-after)])));
      var send = b(T('送出'), 'p', submit); send.disabled = bad || !U.cart.length;
      card.appendChild(h('div', 'bar', [b(T('{0}不訂', [dayW()]), '', skip), U.editing ? b(T('不改了'), '', function () { U.editing = false; U.cart = fromOrder(t.myOrder); render(); }) : null, send]));
      box.appendChild(card);
    }
    function submit() {
      var t = U.d.today, o = t.myOrder;
      write('order', { groupId: t.group.group_id, lines: U.cart.map(function (l) { return { item_id: l.item_id, qty: l.qty, opts: l.opts, remark: l.remark || '' }; }), expected: o ? o.version : 0 })
        .then(function (r) { toast(T('✅ 已送出（可修改到 {0}）', [closeTxt(t.group.order_close_at)]) + '　' + T('合計') + ' ' + $m(r.order.total)); load(); },
              function (e) { toast(errMsg(e), true); if (e && !e.uncertain && e.errorCode === 'VERSION_CONFLICT') load(); });
    }
    function skip() {
      var t = U.d.today, o = t.myOrder;
      var w = dayW();
      confirmBox(T('{0}不訂', [w]), T('確定{0}不訂？（收單截止前可以改）', [w]), T('{0}不訂', [w])).then(function (y) {
        if (!y) return;
        write('skip', { groupId: t.group.group_id, expected: o ? o.version : 0 }).then(function () { toast(T('好，{0}不訂', [w])); load(); }, function (e) { toast(errMsg(e), true); if (e && e.errorCode && !e.uncertain) load(); });
      });
    }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #69】 */
    function openSheet(it) {
      var s = snap(), picked = {}, qty = 1, needs = (U.d.needs || []), hint = [];
      var shown = function (G) { if (!G.show_when_option) return true; var p = String(G.show_when_option).split(':'); return (picked[p[0]] || []).indexOf(p[1]) >= 0; };
      /* 說明（1 行）搬到 _程式說明.md【Index.html #70】 */
      var startOf = function (g) {
        var G = s.groups[g]; picked[g] = G.options.filter(function (o) { return o['default']; }).map(function (o) { return o.id; }).slice(0, G.max_pick);
        needs.forEach(function (n) { G.options.forEach(function (o) { if (o.name === n && picked[g].indexOf(o.id) < 0) { if (G.max_pick === 1) picked[g] = [o.id]; else if (picked[g].length < G.max_pick) picked[g].push(o.id); } }); });
      };
      (it.group_ids || []).forEach(function (g) { if (s.groups[g]) startOf(g); });
      needs.forEach(function (n) { if (!(it.group_ids || []).some(function (g) { var G = s.groups[g]; return G && G.options.some(function (o) { return o.name === n; }); })) hint.push(n); });
      Object.keys(picked).forEach(function (k) { var GG = s.groups[k]; if (GG && !shown(GG)) picked[k] = []; });   // 條件還沒成立的群組：一開始就是空的（預設、固定需求都不算）
      var remark = document.createElement('input'); remark.type = 'text'; remark.maxLength = 100; remark.placeholder = T('備註（例：飯少一點）'); remark.setAttribute('autocomplete', 'off');
      var box = h('div', 'su-sheet');
      var draw = function () {
        wipe(box);
        var unit = dayBase(it);
        box.appendChild(h('div', 'su-line', [h('b', '', nmOf(it)), h('b', 'su-u', '')]));
        (it.group_ids || []).forEach(function (g) {
          var G = s.groups[g]; if (!G || !shown(G)) return;
          var lab = gl(G.name) + '（' + (G.min_pick ? T('必選 {0}', [G.min_pick === G.max_pick ? G.min_pick : G.min_pick + '～' + G.max_pick]) : (G.max_pick > 1 ? T('可選，最多 {0}', [G.max_pick]) : T('可選'))) + '）';
          var row = h('div', 'su-grp', h('div', 'muted', lab));
          G.options.forEach(function (o) {
            var on = picked[g].indexOf(o.id) >= 0; if (on) unit += Number(o.delta) || 0;
            var x = b((on ? '● ' : '○ ') + gl(o.name) + (o.delta ? (o.delta > 0 ? ' +' : ' ') + o.delta : ''), on ? 'p' : '', function () {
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
        if (hint.length) box.appendChild(h('div', 'hint', T('你的固定需求「{0}」這道沒有這個選項，要寫在備註嗎？', [hint.join(SEP())])));
        box.appendChild(h('div', 'su-grp', [h('span', 'muted', T('數量') + ' '), b('−', '', function () { if (qty > 1) { qty--; draw(); } }), ' ' + qty + ' ', b('＋', '', function () { if (qty < 20) { qty++; draw(); } })]));
        box.appendChild(remark);
        var missing = (it.group_ids || []).filter(function (g) { var G = s.groups[g]; return G && shown(G) && picked[g].length < G.min_pick; }).map(function (g) { return s.groups[g].name; });
        var addB = b(missing.length ? T('還要選：{0}', [missing.map(gl).join(SEP())]) : T('加入') + '　' + $m(unit * qty), 'p', function () {
          if (missing.length) return;
          var opts = {}; Object.keys(picked).forEach(function (k) { var GG = s.groups[k]; if (picked[k].length && GG && shown(GG)) opts[k] = picked[k].slice(); });
          U.cart.push({ item_id: it.item_id, qty: qty, opts: opts, remark: remark.value.trim() }); U.sheet = null; render();
        });
        addB.disabled = missing.length > 0;
        box.appendChild(h('div', 'bar', [b(T('取消'), '', function () { U.sheet = null; render(); }), addB]));
      };
      draw(); U.sheet = box; render();
      try { box.scrollIntoView({ block: 'nearest' }); } catch (x) {}
    }
    function drawLedger(box) {
      box.appendChild(h('div', 'muted', T('讀取中…')));
      api('ledger', { ym: '' }).then(function (r) {
        wipe(box).appendChild(h('div', 'card', [h('b', '', T('目前餘額 {0}', [$m(r.balance)]))]));
        var KZ = { OPENING: T('期初'), TOPUP: T('儲值'), CHARGE: T('扣款'), ADJUST: T('更正'), ALLOC: T('攤提'), REFUND: T('退款') };
        if (!r.rows.length) box.appendChild(h('div', 'empty', T('還沒有明細')));
        r.rows.slice(0, 100).forEach(function (x) { box.appendChild(h('div', 'su-line', [h('span', '', String(x.ts).substring(5, 16) + '　' + (KZ[x.kind] || x.kind) + (x.reason ? '　' + x.reason : '')), h('span', x.amount < 0 ? 'neg' : '', (x.amount > 0 ? '+' : '') + x.amount)])); });
      }, function (e) { wipe(box).appendChild(h('div', 'empty', errMsg(e))); });
    }
    function drawHistory(box) {
      box.appendChild(h('div', 'muted', T('讀取中…')));
      api('history', {}).then(function (r) {
        wipe(box);
        if (!r.rows.length) box.appendChild(h('div', 'empty', T('最近 30 天沒有點過')));
        r.rows.forEach(function (x) {
          box.appendChild(h('div', 'card', [h('div', 'su-line', [h('b', '', md(x.date) + '　' + x.store), h('span', '', x.status === 'ORDERED' ? $m(x.locked_total !== null ? x.locked_total : x.total) : (U.lang === 'zh' ? '取消' : T('S:取消')))]),
            h('div', 'muted', x.lines.map(function (l) { return l.name + (l.qty > 1 ? '×' + l.qty : '') + (l.options.length ? '（' + l.options.map(gl).join(SEP()) + '）' : ''); }).join(SEP()))]));
        });
      }, function (e) { wipe(box).appendChild(h('div', 'empty', errMsg(e))); });
    }
    function drawMe(box) {
      var inp = document.createElement('input'); inp.type = 'text'; inp.value = (U.d.needs || []).join('、'); inp.placeholder = T('例：不要香菜、飯少'); inp.setAttribute('autocomplete', 'off');
      box.appendChild(h('div', 'card', [h('h3', '', T('我的固定需求')), h('div', 'muted', T('點到有這個選項的菜會自動勾；沒有的會提醒你寫備註（用頓號或逗號分開）')), inp,
        h('div', 'bar', [b(T('存檔'), 'p', function () {
          var needs = inp.value.split(/[、,，]/).map(function (x) { return x.trim(); }).filter(Boolean);
          write('prefs', { needs: needs }).then(function (r) { U.d.needs = r.needs; toast(T('已存')); }, function (e) { toast(errMsg(e), true); });
        })])]));
    }
    /* 說明（1 行）搬到 _程式說明.md【Index.html #71】 */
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
    /* 說明（1 行）搬到 _程式說明.md【Index.html #72】 */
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
      $('askTitle').textContent = title; $('askMsg').textContent = msg; $('askOk').textContent = okLabel || mealT(LANG, '確定'); $('askNo').textContent = cancelLabel || mealT(LANG, '取消');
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
      B.liff.sendMessages([{ type: 'text', text: t }]).then(function () { toast(mealT(LANG, '已在這個聊天室送出「{0}」，稍後會收到確認卡', [t])); }, function () {});   // 送出的那句一定是中文（Portal 只認這兩句）
    } catch (e) {}
  }
  var ui = mealStaffUi($('root'), function (a, x) {
    return api(a, x).then(function (r) {
      if (a === 'init' && r) { if (r.me) { $('who').textContent = r.me.name; LANG = mealLang(r.me.lang); } planB = r.planB === true; }
      planBSay(a);
      return r;
    });
  }, { toast: toast, ask: ask, board: true, tab: tab, vote: go === 'vote', lang: LANG });
  $('status').textContent = '';
  ui.load();
})();
