// หน้าเว็บ (GitHub Pages) เรียก Apps Script ที่ deploy เป็น Web app ผ่าน fetch
// ตอนพัฒนาในเครื่อง (npm run dev) ถ้ายังไม่ได้ตั้งค่าเชื่อมต่อ จะใช้ mock backend แทน
const CFG_KEY = 'sub-api-config';
let mockPromise = null;

export function getConfig() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(CFG_KEY)) || {}; } catch {}
  return { url: saved.url || import.meta.env.VITE_API_URL || '', key: saved.key || '' };
}
export function saveConfig(cfg) {
  try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch {}
}
export function clearKey() {
  const c = getConfig();
  saveConfig({ url: c.url, key: '' });
}
export const useMock = () => import.meta.env.DEV && !getConfig().key;

export class AuthError extends Error {}

async function call(fn, ...args) {
  if (useMock()) {
    mockPromise ||= import('./mock/backend.js');
    return (await mockPromise).call('api_' + fn, ...args);
  }
  const { url, key } = getConfig();
  if (!url || !key) throw new AuthError('ยังไม่ได้ตั้งค่าการเชื่อมต่อ');
  let res;
  try {
    // text/plain ไม่ต้องมี CORS preflight ซึ่ง Apps Script ไม่รองรับ
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, args, key }) });
  } catch {
    throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตหรือ URL ของ Apps Script');
  }
  let body;
  try { body = await res.json(); } catch { throw new Error('เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ ตรวจว่า URL ลงท้ายด้วย /exec'); }
  if (body.auth === false) throw new AuthError(body.error);
  if (!body.ok) throw new Error(body.error || 'เกิดข้อผิดพลาด');
  return body.data;
}

export const api = {
  bootstrap: () => call('bootstrap'),
  day: (date) => call('day', date),
  saveLeaves: (date, entries) => call('saveLeaves', date, entries),
  removeLeave: (date, teacher) => call('removeLeave', date, teacher),
  assign: (date, a) => call('assign', date, a),
  unassign: (date, a) => call('unassign', date, a),
  previewMessage: (date, onlyNew) => call('previewMessage', date, onlyNew),
  notify: (date, onlyNew) => call('notify', date, onlyNew),
};
