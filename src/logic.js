export const DAY_NAMES = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

export const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

export function dayName(date) {
  const [y, m, d] = date.split('-').map(Number);
  return DAY_NAMES[new Date(y, m - 1, d).getDay()];
}

export function thaiDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  return `วัน${dayName(date)}ที่ ${d} ${MONTHS[m - 1]} ${y + 543}`;
}

export function shiftDate(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  const p = (x) => String(x).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
}

export const shortName = (n) => clean(n).replace(/^(นางสาว|นาง|นาย)/, '');

/** ช่วงที่ลาครอบคลุมคาบนี้ไหม */
export function leaveCovers(leave, period) {
  return leave.span === 'ทั้งวัน' || leave.span === period.half;
}

/**
 * คาบที่ต้องหาคนสอนแทน: คาบของครูที่ลา ในวัน/ช่วงที่ลา
 * คืน [{key, p, period, cls, subj, absent, coTeachers, sub}]
 */
export function absentLessons(boot, day) {
  if (!boot || !day) return [];
  const pmap = Object.fromEntries(boot.periods.map((x) => [x.p, x]));
  const out = [];
  for (const lv of day.leaves) {
    for (const l of boot.lessons) {
      if (l.day !== day.day || clean(l.teacher) !== clean(lv.teacher)) continue;
      const period = pmap[l.p];
      if (!period || !leaveCovers(lv, period)) continue;
      const coTeachers = boot.lessons
        .filter((o) => o.day === l.day && o.p === l.p && o.cls === l.cls && clean(o.teacher) !== clean(l.teacher))
        .map((o) => o.teacher);
      const sub = day.subs.find((s) => s.p === l.p && s.cls === l.cls && clean(s.absent) === clean(lv.teacher));
      out.push({ key: `${l.p}|${l.cls}|${lv.teacher}`, p: l.p, period, cls: l.cls, subj: l.subj, absent: lv.teacher, coTeachers, sub });
    }
  }
  return out.sort((a, b) => a.p - b.p || a.cls.localeCompare(b.cls, 'th'));
}

/**
 * ครูที่ว่างในคาบนี้ = ไม่มีสอนเอง, ไม่ได้ลา, และยังไม่ได้สอนแทนคาบนี้
 * เรียงจากคนที่สอนแทนสะสมน้อยที่สุดก่อน
 */
export function freeTeachers(boot, day, p) {
  const period = boot.periods.find((x) => x.p === p);
  const teaching = new Set(boot.lessons.filter((l) => l.day === day.day && l.p === p).map((l) => clean(l.teacher)));
  const onLeave = new Set(day.leaves.filter((lv) => leaveCovers(lv, period)).map((lv) => clean(lv.teacher)));
  const subbing = new Set(day.subs.filter((s) => s.p === p).map((s) => clean(s.sub)));
  const todayCount = {};
  day.subs.forEach((s) => (todayCount[clean(s.sub)] = (todayCount[clean(s.sub)] || 0) + 1));
  return boot.teachers
    .filter((t) => !teaching.has(clean(t)) && !onLeave.has(clean(t)) && !subbing.has(clean(t)))
    .map((t) => ({ name: t, total: day.counts[clean(t)] || 0, today: todayCount[clean(t)] || 0 }))
    .sort((a, b) => a.today - b.today || a.total - b.total || a.name.localeCompare(b.name, 'th'));
}
