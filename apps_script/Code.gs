/**
 * ระบบจัดครูสอนแทน (เว็บแอป) — backend บน Google Apps Script
 *
 * โปรเจกต์นี้แยกจากบอตไลน์เดิม ไม่แตะโค้ดบอต แต่ใช้ชีตเดียวกัน:
 *   _flat           ตารางสอนแบบแบน (วัน คาบ ชั้น วิชา ลำดับวัน ครู) รวมคาบติวแล้ว
 *   ครู             รายชื่อครู (คอลัมน์ B)
 *   ตั้งค่า          เวลาคาบ (D:F)
 *   การลา           บันทึกครูลา
 *   สอนแทน          บันทึกครูสอนแทน (คาบนับแบบบอต: ไม่นับพักกลางวัน)
 *   บันทึกการสอนแทน  สำเนาประวัติ
 *
 * Script Properties ที่ต้องตั้ง (Project Settings > Script Properties):
 *   API_KEY                    รหัสผ่านที่หน้าเว็บต้องใส่ (ตั้งเองให้เดายาก)
 *   SPREADSHEET_ID             ID ของชีตตารางสอน (ส่วนใน URL ระหว่าง /d/ กับ /edit)
 *   LINE_CHANNEL_ACCESS_TOKEN  token ของ LINE OA (ตัวเดียวกับบอต)
 *   LINE_TO                    (ไม่บังคับ) groupId / userId ที่จะส่ง ถ้าเว้นว่างจะ broadcast ถึงเพื่อนทุกคนของ OA
 */

var TZ = 'Asia/Bangkok';
var DAY_NAMES = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
var RECORDER = 'เว็บแอป';
var NOTIFY_HEADER = 'แจ้งไลน์';

/* ---------------- JSON API (หน้าเว็บบน GitHub Pages เรียกผ่าน fetch) ---------------- */

var API = {
  bootstrap: function () { return apiBootstrap_(); },
  day: function (a) { return apiDay_(a[0]); },
  saveLeaves: function (a) { return apiSaveLeaves_(a[0], a[1]); },
  removeLeave: function (a) { return apiRemoveLeave_(a[0], a[1]); },
  assign: function (a) { return apiAssign_(a[0], a[1]); },
  unassign: function (a) { return apiUnassign_(a[0], a[1]); },
  previewMessage: function (a) { return apiPreviewMessage_(a[0], a[1]); },
  notify: function (a) { return apiNotify_(a[0], a[1]); }
};

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return json_({ ok: true, service: 'substitute-api' });
}

/** body: {fn, args, key} — key ต้องตรงกับ Script Property API_KEY */
function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty('API_KEY');
    if (!key) return json_({ ok: false, error: 'ยังไม่ได้ตั้ง API_KEY ใน Script Properties' });
    if (String(req.key || '') !== key) {
      Utilities.sleep(800);
      return json_({ ok: false, auth: false, error: 'รหัสผ่านไม่ถูกต้อง' });
    }
    if (!Object.prototype.hasOwnProperty.call(API, req.fn)) return json_({ ok: false, error: 'ไม่รู้จักคำสั่ง ' + req.fn });
    return json_({ ok: true, data: API[req.fn](req.args || []) });
  } catch (err) {
    return json_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

/* ---------------- helpers ---------------- */

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') ||
    (typeof DEFAULT_SPREADSHEET_ID !== 'undefined' ? DEFAULT_SPREADSHEET_ID : '');
  if (!id) throw new Error('ยังไม่ได้ตั้ง SPREADSHEET_ID ใน Script Properties');
  return SpreadsheetApp.openById(id);
}
function sh_(name) {
  var s = ss_().getSheetByName(name);
  if (!s) throw new Error('ไม่พบชีต "' + name + '"');
  return s;
}
function clean_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
function sameName_(a, b) { return clean_(a) === clean_(b); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'd/M/yyyy, H:mm:ss'); }

/** "2026-11-06" | "6/11/2026" | Date → "2026-11-06" */
function normDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  var s = clean_(v);
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    var y = +m[3]; if (y > 2400) y -= 543;
    return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  return s;
}
function dayName_(dateStr) {
  var p = dateStr.split('-');
  return DAY_NAMES[new Date(+p[0], +p[1] - 1, +p[2]).getDay()];
}

/** อ่านชีตเป็น display values + เลขแถวจริง */
function rows_(name) {
  var s = sh_(name);
  var last = s.getLastRow();
  if (last < 2) return { sheet: s, header: s.getRange(1, 1, 1, Math.max(1, s.getLastColumn())).getDisplayValues()[0], rows: [] };
  var w = s.getLastColumn();
  var vals = s.getRange(1, 1, last, w).getDisplayValues();
  var header = vals[0];
  var rows = [];
  for (var i = 1; i < vals.length; i++) rows.push({ r: i + 1, v: vals[i] });
  return { sheet: s, header: header, rows: rows };
}

/** คอลัมน์ "แจ้งไลน์" ในชีตสอนแทน (สร้างถ้ายังไม่มี) */
function notifyCol_(s) {
  var w = Math.max(12, s.getLastColumn());
  var head = s.getRange(1, 1, 1, w).getDisplayValues()[0];
  var idx = head.indexOf(NOTIFY_HEADER);
  if (idx >= 0) return idx + 1;
  var col = 13; // M ต่อจาก เลขรายการ (L)
  if (clean_(head[col - 1])) col = w + 1;
  s.getRange(1, col).setValue(NOTIFY_HEADER);
  return col;
}

function nextId_() {
  var p = PropertiesService.getScriptProperties();
  var n = (+p.getProperty('WEB_SEQ') || 0) + 1;
  p.setProperty('WEB_SEQ', String(n));
  return 'เว็บ-' + ('000' + n).slice(-4);
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ---------------- ข้อมูลตาราง ---------------- */

function timetable_() {
  var flat = sh_('_flat').getDataRange().getDisplayValues();
  var lessons = [];
  var used = {};
  for (var i = 1; i < flat.length; i++) {
    var r = flat[i];
    var p = +r[1];
    if (!r[0] || !p) continue;
    used[p] = true;
    var t = clean_(r[5]);
    if (!t) continue;
    lessons.push({ day: clean_(r[0]), p: p, cls: clean_(r[2]), subj: clean_(r[3]), teacher: t });
  }
  var usedList = Object.keys(used).map(Number).sort(function (a, b) { return a - b; });

  // เวลาคาบจากชีตตั้งค่า (D:F)
  var times = {};
  try {
    var set = sh_('ตั้งค่า').getRange('D3:F20').getDisplayValues();
    set.forEach(function (r) { var n = +r[0]; if (n) times[n] = { start: clean_(r[1]), end: clean_(r[2]) }; });
  } catch (e) {}

  // ช่วงเช้า = คาบก่อนช่องว่างแรก (พักกลางวัน)
  var lunch = null;
  for (var k = 1; k < usedList.length; k++) if (usedList[k] - usedList[k - 1] > 1) { lunch = usedList[k - 1] + 1; break; }

  var periods = usedList.map(function (p, i) {
    return {
      p: p, no: i + 1,
      start: (times[p] || {}).start || '', end: (times[p] || {}).end || '',
      half: lunch ? (p < lunch ? 'เช้า' : 'บ่าย') : (i < Math.ceil(usedList.length / 2) ? 'เช้า' : 'บ่าย')
    };
  });
  return { lessons: lessons, periods: periods };
}

function teachers_() {
  var v = sh_('ครู').getRange('B2:B200').getDisplayValues();
  var out = [];
  v.forEach(function (r) { var n = clean_(r[0]); if (n && out.indexOf(n) < 0) out.push(n); });
  return out;
}

/* ---------------- API (เรียกจากหน้าเว็บผ่าน google.script.run) ---------------- */

function apiBootstrap_() {
  var tt = timetable_();
  var props = PropertiesService.getScriptProperties();
  return {
    teachers: teachers_(),
    lessons: tt.lessons,
    periods: tt.periods,
    line: {
      ready: !!props.getProperty('LINE_CHANNEL_ACCESS_TOKEN'),
      mode: props.getProperty('LINE_TO') ? 'push' : 'broadcast'
    },
    today: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd')
  };
}

function apiDay_(dateStr) {
  var date = normDate_(dateStr);
  var tt = timetable_();
  var byNo = {};
  tt.periods.forEach(function (x) { byNo[x.no] = x.p; });

  var leaves = [];
  rows_('การลา').rows.forEach(function (x) {
    if (normDate_(x.v[0]) !== date || !clean_(x.v[1])) return;
    if (clean_(x.v[4]) === 'ยกเลิก') return;
    leaves.push({ row: x.r, teacher: clean_(x.v[1]), reason: clean_(x.v[2]), span: clean_(x.v[3]) || 'ทั้งวัน', id: clean_(x.v[7]) });
  });

  var subData = rows_('สอนแทน');
  var nIdx = subData.header.indexOf(NOTIFY_HEADER);
  var subs = [];
  var counts = {};
  subData.rows.forEach(function (x) {
    var sub = clean_(x.v[6]);
    if (!sub || clean_(x.v[8]) === 'ยกเลิก') return;
    counts[sub] = (counts[sub] || 0) + 1;
    if (normDate_(x.v[0]) !== date) return;
    subs.push({
      row: x.r, p: byNo[+x.v[2]] || +x.v[2], cls: clean_(x.v[3]), subj: clean_(x.v[4]),
      absent: clean_(x.v[5]), sub: sub, id: clean_(x.v[11]),
      notified: nIdx >= 0 ? clean_(x.v[nIdx]) : ''
    });
  });

  return { date: date, day: dayName_(date), leaves: leaves, subs: subs, counts: counts };
}

/** บันทึกครูลาหลายคนในครั้งเดียว: entries = [{teacher, reason, span}] */
function apiSaveLeaves_(dateStr, entries) {
  var date = normDate_(dateStr);
  return withLock_(function () {
    var data = rows_('การลา');
    var s = data.sheet;
    var add = [];
    (entries || []).forEach(function (e) {
      var t = clean_(e.teacher);
      if (!t) return;
      var reason = clean_(e.reason) || 'ลา';
      var span = clean_(e.span) || 'ทั้งวัน';
      var hit = data.rows.filter(function (x) {
        return normDate_(x.v[0]) === date && sameName_(x.v[1], t) && clean_(x.v[4]) !== 'ยกเลิก';
      })[0];
      if (hit) {
        s.getRange(hit.r, 3, 1, 2).setValues([[reason, span]]);
      } else {
        add.push([date, t, reason, span, 'แจ้งลา', RECORDER, now_(), nextId_()]);
      }
    });
    if (add.length) {
      var start = s.getLastRow() + 1;
      s.getRange(start, 1, add.length, 1).setNumberFormat('@');
      s.getRange(start, 1, add.length, 8).setValues(add);
    }
    return apiDay_(date);
  });
}

/** ลบการลา (และยกเลิกการสอนแทนของครูคนนั้นในวันนั้น) */
function apiRemoveLeave_(dateStr, teacher) {
  var date = normDate_(dateStr);
  return withLock_(function () {
    var subData = rows_('สอนแทน');
    var subRows = subData.rows.filter(function (x) { return normDate_(x.v[0]) === date && sameName_(x.v[5], teacher); });
    deleteRows_(subData.sheet, subRows.map(function (x) { return x.r; }));
    var logData = rows_('บันทึกการสอนแทน');
    deleteRows_(logData.sheet, logData.rows.filter(function (x) { return normDate_(x.v[0]) === date && sameName_(x.v[1], teacher); }).map(function (x) { return x.r; }));
    var leave = rows_('การลา');
    deleteRows_(leave.sheet, leave.rows.filter(function (x) { return normDate_(x.v[0]) === date && sameName_(x.v[1], teacher); }).map(function (x) { return x.r; }));
    return apiDay_(date);
  });
}

/** ครูคนนี้ไม่ว่างคาบนี้หรือไม่ (มีสอนเอง / ลา / สอนแทนไปแล้ว) */
function busyReason_(date, p, teacher, tt, day) {
  var dn = dayName_(date);
  var teaching = tt.lessons.some(function (l) { return l.day === dn && l.p === p && sameName_(l.teacher, teacher); });
  if (teaching) return 'มีคาบสอนเองในคาบนี้';
  var half = (tt.periods.filter(function (x) { return x.p === p; })[0] || {}).half;
  var lv = day.leaves.filter(function (l) { return sameName_(l.teacher, teacher); })[0];
  if (lv && (lv.span === 'ทั้งวัน' || lv.span === half)) return 'ลาในคาบนี้';
  if (day.subs.some(function (s) { return s.p === p && sameName_(s.sub, teacher); })) return 'สอนแทนคาบนี้ไปแล้ว';
  return '';
}

/** เลือกครูสอนแทน: a = {p, cls, subj, absent, sub} (p = เลขคาบในชีต) */
function apiAssign_(dateStr, a) {
  var date = normDate_(dateStr);
  return withLock_(function () {
    var tt = timetable_();
    var day = apiDay_(date);
    var period = tt.periods.filter(function (x) { return x.p === +a.p; })[0];
    if (!period) throw new Error('ไม่พบคาบ ' + a.p);
    var why = busyReason_(date, +a.p, a.sub, tt, day);
    if (why) throw new Error(clean_(a.sub) + ' ' + why);
    if (day.subs.some(function (s) { return s.p === +a.p && s.cls === clean_(a.cls) && sameName_(s.absent, a.absent); })) {
      throw new Error('คาบนี้มีครูสอนแทนแล้ว ให้ยกเลิกคนเดิมก่อน');
    }
    var leave = day.leaves.filter(function (l) { return sameName_(l.teacher, a.absent); })[0];
    var id = leave ? leave.id : nextId_();
    var count = (day.counts[clean_(a.sub)] || 0) + 1;
    var stamp = now_();

    var s = sh_('สอนแทน');
    var r = s.getLastRow() + 1;
    s.getRange(r, 1).setNumberFormat('@');
    s.getRange(r, 1, 1, 12).setValues([[date, day.day, period.no, clean_(a.cls), clean_(a.subj), clean_(a.absent), clean_(a.sub), count, 'ยืนยันแล้ว', RECORDER, stamp, id]]);

    var log = sh_('บันทึกการสอนแทน');
    var r2 = log.getLastRow() + 1;
    log.getRange(r2, 1).setNumberFormat('@');
    log.getRange(r2, 1, 1, 12).setValues([[date, clean_(a.absent), leave ? leave.reason : '', period.no, clean_(a.cls), clean_(a.subj), clean_(a.sub), count, RECORDER, stamp, 'ยืนยันแล้ว', id]]);

    return apiDay_(date);
  });
}

/** ยกเลิกครูสอนแทนของคาบหนึ่ง */
function apiUnassign_(dateStr, a) {
  var date = normDate_(dateStr);
  return withLock_(function () {
    var tt = timetable_();
    var period = tt.periods.filter(function (x) { return x.p === +a.p; })[0];
    var no = period ? period.no : +a.p;
    var match = function (vDate, vNo, vCls, vAbsent, vSub) {
      return normDate_(vDate) === date && +vNo === no && clean_(vCls) === clean_(a.cls) && sameName_(vAbsent, a.absent) && sameName_(vSub, a.sub);
    };
    var subData = rows_('สอนแทน');
    deleteRows_(subData.sheet, subData.rows.filter(function (x) { return match(x.v[0], x.v[2], x.v[3], x.v[5], x.v[6]); }).map(function (x) { return x.r; }));
    var log = rows_('บันทึกการสอนแทน');
    deleteRows_(log.sheet, log.rows.filter(function (x) { return match(x.v[0], x.v[3], x.v[4], x.v[1], x.v[6]); }).map(function (x) { return x.r; }));
    return apiDay_(date);
  });
}

function deleteRows_(s, rowNums) {
  rowNums.sort(function (a, b) { return b - a; }).forEach(function (r) { s.deleteRow(r); });
}

/** ข้อความที่จะส่งไลน์ (onlyNew = เฉพาะรายการที่ยังไม่เคยแจ้ง) */
function buildMessage_(day, tt, onlyNew) {
  var subs = day.subs.filter(function (s) { return !onlyNew || !s.notified; });
  if (!subs.length) return { text: '', rows: [] };
  var pInfo = {};
  tt.periods.forEach(function (x) { pInfo[x.p] = x; });
  var d = day.date.split('-');
  var months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var lines = ['📢 แจ้งครูสอนแทน', 'วัน' + day.day + 'ที่ ' + (+d[2]) + ' ' + months[+d[1] - 1] + ' ' + (+d[0] + 543), ''];

  var absents = [];
  subs.forEach(function (s) { if (absents.indexOf(s.absent) < 0) absents.push(s.absent); });
  absents.forEach(function (a) {
    var lv = day.leaves.filter(function (l) { return sameName_(l.teacher, a); })[0];
    lines.push('👤 ' + a + (lv ? ' (' + lv.reason + (lv.span !== 'ทั้งวัน' ? ' ครึ่งวัน' + lv.span : '') + ')' : ''));
    subs.filter(function (s) { return s.absent === a; })
      .sort(function (x, y) { return x.p - y.p; })
      .forEach(function (s) {
        var pi = pInfo[s.p] || { no: s.p, start: '', end: '' };
        lines.push('  คาบ ' + pi.no + (pi.start ? ' (' + pi.start + '-' + pi.end + ')' : '') + ' ' + s.cls + ' ' + s.subj);
        lines.push('     ➜ ' + s.sub);
      });
    lines.push('');
  });
  lines.push('ขอบคุณครูทุกท่านครับ 🙏');
  return { text: lines.join('\n'), rows: subs.map(function (s) { return s.row; }) };
}

function apiPreviewMessage_(dateStr, onlyNew) {
  var day = apiDay_(dateStr);
  return buildMessage_(day, timetable_(), onlyNew !== false).text;
}

function apiNotify_(dateStr, onlyNew) {
  var date = normDate_(dateStr);
  return withLock_(function () {
    var day = apiDay_(date);
    var msg = buildMessage_(day, timetable_(), onlyNew !== false);
    if (!msg.text) throw new Error('ไม่มีรายการใหม่ที่ต้องแจ้ง');
    sendLine_(msg.text);
    var s = sh_('สอนแทน');
    var col = notifyCol_(s);
    var stamp = now_();
    msg.rows.forEach(function (r) { s.getRange(r, col).setValue(stamp); });
    return apiDay_(date);
  });
}

function sendLine_(text) {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('LINE_CHANNEL_ACCESS_TOKEN');
  if (!token) throw new Error('ยังไม่ได้ตั้ง LINE_CHANNEL_ACCESS_TOKEN ใน Script Properties');
  var to = props.getProperty('LINE_TO');
  var chunks = [];
  for (var i = 0; i < text.length; i += 4900) chunks.push({ type: 'text', text: text.slice(i, i + 4900) });
  var url = to ? 'https://api.line.me/v2/bot/message/push' : 'https://api.line.me/v2/bot/message/broadcast';
  var body = to ? { to: to, messages: chunks.slice(0, 5) } : { messages: chunks.slice(0, 5) };
  var res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('ส่งไลน์ไม่สำเร็จ (' + res.getResponseCode() + '): ' + res.getContentText().slice(0, 300));
  }
}

/** รันจากเอดิเตอร์เพื่อทดสอบว่าส่งไลน์ได้ */
function testLine() {
  sendLine_('ทดสอบระบบสอนแทน (เว็บแอป) ✅');
}
