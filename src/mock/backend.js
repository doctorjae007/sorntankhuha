// Mock backend สำหรับ npm run dev เท่านั้น (ไม่ถูกรวมในไฟล์ที่ build)
// ข้อมูลตัวอย่าง: ตารางวันจันทร์และศุกร์ รูปแบบเดียวกับชีต _flat
import { clean, dayName, leaveCovers } from '../logic.js';

// ชื่อสมมติทั้งหมด (ไม่ใช่ครูจริง)
const T = {
  โอ: 'นางสาวครูหนึ่ง ทดสอบ', จจ: 'นางสาวครูสอง ทดสอบ', นท: 'นางสาวครูสาม ทดสอบ', จร: 'นางสาวครูสี่ ทดสอบ',
  ศส: 'นางสาวครูห้า ทดสอบ', ธพ: 'นายครูหก ทดสอบ', ธล: 'นางครูเจ็ด ทดสอบ', ณก: 'นายครูแปด ทดสอบ',
  อร: 'นางสาวครูเก้า ทดสอบ', ธย: 'นางสาวครูสิบ ทดสอบ', ชพ: 'นางครูสิบเอ็ด ทดสอบ', ศด: 'นางสาวครูสิบสอง ทดสอบ',
  สน: 'นางสาวครูสิบสาม ทดสอบ', สร: 'นางสาวครูสิบสี่ ทดสอบ',
};
const P = [1, 2, 3, 5, 6, 7];
// [ชั้น, [[วิชา, ครู] x 6 คาบ]]
const MON = [
  ['ป1/1', [['คณิตศาสตร์', 'โอ'], ['สังคมศึกษา', 'ชพ'], ['ภาษาไทย', 'นท'], ['ภาษาอังกฤษเพิ่มเติม', 'สร'], ['การงานอาชีพ', 'อร'], ['วิถีพอเพียง', 'นท']]],
  ['ป2', [['ศิลปะ', 'ธย'], ['คณิตศาสตร์', 'โอ'], ['ภาษาไทย', 'จจ'], ['สุขศึกษาและพลศึกษา', 'ศด'], ['ภาษาอังกฤษ', 'นท'], ['วิถีพอเพียง', 'โอ']]],
  ['ป3', [['คณิตศาสตร์', 'นท'], ['ภาษาอังกฤษ', 'สร'], ['ภาษาอังกฤษเพิ่มเติม', 'ธล'], ['ภาษาไทย', 'นท'], ['การป้องกันการทุจริต', 'สน'], ['วิถีพอเพียง', 'สน']]],
  ['ป4', [['คณิตศาสตร์', 'ธพ'], ['ศิลปะ', 'ธย'], ['ภาษาอังกฤษ', 'ณก'], ['ภาษาไทย', 'ศส'], ['สุขศึกษาและพลศึกษา', 'ศด'], ['วิถีพอเพียง', 'ธล']]],
  ['ป5', [['คณิตศาสตร์', 'จร'], ['สังคมศึกษา', 'ศส'], ['ภาษาไทย', 'ศส'], ['ภาษาอังกฤษเพิ่มเติม', 'ณก'], ['ประวัติศาสตร์', 'ศส'], ['วิถีพอเพียง', 'ศส']]],
  ['ป6', [['ติววิทยาศาสตร์', 'ธล'], ['วิทยาศาสตร์และเทคโนโลยี', 'ธล'], ['คณิตศาสตร์', 'จร'], ['ภาษาอังกฤษ', 'จร'], ['เทคโนโลยี (วิทยาการคำนวณ)', 'สร'], ['วิทยาศาสตร์และเทคโนโลยี', 'ธล']]],
  ['ม1', [['ภาษาอังกฤษ', 'ณก'], ['วิชาชีพช่าง', 'สน'], ['วิชาชีพช่าง', 'สน'], ['วิทยาศาสตร์และเทคโนโลยี', 'ชพ'], ['วิทยาศาสตร์และเทคโนโลยี', 'ชพ'], ['วิถีพอเพียง', 'อร']]],
  ['ม2', [['สุขศึกษาและพลศึกษา', 'ศด'], ['ภาษาไทย', 'จจ'], ['การงานอาชีพ', 'อร'], ['คณิตศาสตร์', 'ธพ'], ['ศิลปะ', 'ธย'], ['วิถีพอเพียง', 'ธย']]],
  ['ม3', [['ติววิทยาศาสตร์', 'ชพ'], ['ภาษาอังกฤษ', 'ณก'], ['วิทยาศาสตร์และเทคโนโลยี', 'ชพ'], ['ศิลปะ', 'ธย'], ['สังคมศึกษา', 'จจ'], ['ภาษาไทย', 'จจ']]],
];
const FRI = [
  ['ป1/1', [['ภาษาไทย', 'นท'], ['ศิลปะ', 'ธย'], ['คณิตศาสตร์', 'โอ'], ['ภาษาอังกฤษเพิ่มเติม', 'สร'], ['สังคมศึกษา', 'ชพ'], ['กิจกรรมสุดสัปดาห์', 'นท']]],
  ['ป2', [['คณิตศาสตร์', 'โอ'], ['เทคโนโลยี (วิทยาการคำนวณ)', 'สร'], ['ภาษาไทย', 'จจ'], ['วิทยาศาสตร์และเทคโนโลยี', 'โอ'], ['สังคมศึกษา', 'โอ'], ['กิจกรรมสุดสัปดาห์', 'โอ']]],
  ['ป3', [['วิทยาศาสตร์และเทคโนโลยี', 'ธล'], ['สังคมศึกษา', 'สน'], ['ภาษาไทย', 'นท'], ['คณิตศาสตร์', 'นท'], ['การงานอาชีพ', 'อร'], ['กิจกรรมสุดสัปดาห์', 'สน']]],
  ['ป4', [['ภาษาไทย', 'ศส'], ['คณิตศาสตร์', 'ธพ'], ['ภาษาอังกฤษ', 'ณก'], ['การงานอาชีพ', 'อร'], ['ภาษาอังกฤษเพิ่มเติม', 'จร'], ['กิจกรรมสุดสัปดาห์', 'ธล']]],
  ['ป5', [['ศิลปะ', 'ธย'], ['ภาษาไทย', 'ศส'], ['คณิตศาสตร์', 'จร'], ['สุขศึกษาและพลศึกษา', 'ศด'], ['ภาษาอังกฤษ', 'ณก'], ['กิจกรรมสุดสัปดาห์', 'ศส']]],
  ['ป6', [['ติวภาษาอังกฤษ', 'จร'], ['สุขศึกษาและพลศึกษา', 'ศด'], ['ภาษาไทย', 'ศส'], ['ภาษาอังกฤษเพิ่มเติม', 'จร'], ['สังคมศึกษา', 'สร'], ['คณิตศาสตร์', 'จร']]],
  ['ม1', [['ภาษาไทย', 'จจ'], ['ป้องกันทุจริต', 'อร'], ['คณิตศาสตร์', 'ธพ'], ['ประวัติศาสตร์', 'ณก'], ['เทคโนโลยี (วิทยาการคำนวณ)', 'สน'], ['กิจกรรมสุดสัปดาห์', 'อร']]],
  ['ม2', [['สังคมศึกษา', 'ธพ'], ['ภาษาอังกฤษ', 'ณก'], ['เทคโนโลยี (วิทยาการคำนวณ)', 'สน'], ['ภาษาไทย', 'จจ'], ['คณิตศาสตร์', 'ธพ'], ['กิจกรรมสุดสัปดาห์', 'ธย']]],
  ['ม3', [['ติวภาษาอังกฤษ', 'ณก'], ['วิทยาศาสตร์และเทคโนโลยี', 'ชพ'], ['วิทยาศาสตร์และเทคโนโลยี', 'ชพ'], ['คณิตศาสตร์', 'ธพ'], ['สังคมศึกษา', 'จจ'], ['สุขศึกษาและพลศึกษา', 'ศด']]],
];
const lessons = [];
for (const [day, rows] of [['จันทร์', MON], ['ศุกร์', FRI]]) {
  for (const [cls, ls] of rows) ls.forEach(([subj, t], i) => lessons.push({ day, p: P[i], cls, subj, teacher: T[t] }));
}
// ครูร่วม (สอนพร้อมกันในชั้นเดียวกัน)
lessons.push({ day: 'จันทร์', p: 7, cls: 'ม1', subj: 'วิถีพอเพียง', teacher: T.ณก });
lessons.push({ day: 'ศุกร์', p: 7, cls: 'ม1', subj: 'กิจกรรมสุดสัปดาห์', teacher: T.ณก });

const TIMES = { 1: ['8.30', '9.30'], 2: ['9.30', '10.30'], 3: ['10.30', '11.30'], 5: ['12.30', '13.30'], 6: ['13.30', '14.30'], 7: ['14.30', '15.30'] };
const periods = P.map((p, i) => ({ p, no: i + 1, start: TIMES[p][0], end: TIMES[p][1], half: p < 4 ? 'เช้า' : 'บ่าย' }));

const KEY = 'sub-mock-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { leaves: [], subs: [], seq: 0 }; } catch { return { leaves: [], subs: [], seq: 0 }; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function day(date) {
  const s = load();
  const counts = { [T.ชพ]: 4, [T.จจ]: 5, [T.ธล]: 3, [T.ธย]: 4, [T.ศส]: 5 };
  s.subs.forEach((x) => (counts[x.sub] = (counts[x.sub] || 0) + 1));
  return {
    date, day: dayName(date),
    leaves: s.leaves.filter((l) => l.date === date),
    subs: s.subs.filter((x) => x.date === date),
    counts,
  };
}

const H = {
  api_bootstrap: () => ({ teachers: Object.values(T), lessons, periods, line: { ready: true, mode: 'push' }, today: new Date().toISOString().slice(0, 10) }),
  api_day: day,
  api_saveLeaves(date, entries) {
    const s = load();
    for (const e of entries) {
      const hit = s.leaves.find((l) => l.date === date && l.teacher === e.teacher);
      if (hit) Object.assign(hit, { reason: e.reason, span: e.span });
      else s.leaves.push({ date, teacher: e.teacher, reason: e.reason, span: e.span, id: `เว็บ-${String(++s.seq).padStart(4, '0')}` });
    }
    save(s);
    return day(date);
  },
  api_removeLeave(date, teacher) {
    const s = load();
    s.leaves = s.leaves.filter((l) => !(l.date === date && l.teacher === teacher));
    s.subs = s.subs.filter((x) => !(x.date === date && x.absent === teacher));
    save(s);
    return day(date);
  },
  api_assign(date, a) {
    const d = day(date);
    const period = periods.find((x) => x.p === a.p);
    if (lessons.some((l) => l.day === d.day && l.p === a.p && clean(l.teacher) === clean(a.sub))) throw new Error(`${a.sub} มีคาบสอนเองในคาบนี้`);
    if (d.leaves.some((l) => l.teacher === a.sub && leaveCovers(l, period))) throw new Error(`${a.sub} ลาในคาบนี้`);
    if (d.subs.some((x) => x.p === a.p && x.sub === a.sub)) throw new Error(`${a.sub} สอนแทนคาบนี้ไปแล้ว`);
    const s = load();
    s.subs.push({ date, p: a.p, cls: a.cls, subj: a.subj, absent: a.absent, sub: a.sub, notified: '' });
    save(s);
    return day(date);
  },
  api_unassign(date, a) {
    const s = load();
    s.subs = s.subs.filter((x) => !(x.date === date && x.p === a.p && x.cls === a.cls && x.absent === a.absent && x.sub === a.sub));
    save(s);
    return day(date);
  },
  api_previewMessage(date, onlyNew) {
    const d = day(date);
    const list = d.subs.filter((x) => !onlyNew || !x.notified);
    if (!list.length) return '';
    return ['📢 แจ้งครูสอนแทน', `วัน${d.day}`, '', ...list.map((x) => `คาบ ${periods.find((p) => p.p === x.p).no} ${x.cls} ${x.subj}\n     ➜ ${x.sub}`), '', 'ขอบคุณครูทุกท่านครับ 🙏'].join('\n');
  },
  api_notify(date, onlyNew) {
    const s = load();
    const list = s.subs.filter((x) => x.date === date && (!onlyNew || !x.notified));
    if (!list.length) throw new Error('ไม่มีรายการใหม่ที่ต้องแจ้ง');
    list.forEach((x) => (x.notified = new Date().toLocaleString('th-TH')));
    save(s);
    return day(date);
  },
};

export async function call(name, ...args) {
  await sleep(250);
  return structuredClone(H[name](...args));
}
