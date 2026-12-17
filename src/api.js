// เรียกฟังก์ชันฝั่ง Apps Script ผ่าน google.script.run
// ตอนพัฒนาในเครื่อง (npm run dev) ใช้ mock backend แทน
let mockPromise = null;

function call(name, ...args) {
  if (typeof google !== 'undefined' && google.script && google.script.run) {
    return new Promise((resolve, reject) => {
      google.script.run
        .withSuccessHandler(resolve)
        .withFailureHandler((e) => reject(new Error(e && e.message ? e.message : String(e))))
        [name](...args);
    });
  }
  if (import.meta.env.DEV) {
    mockPromise ||= import('./mock/backend.js');
    return mockPromise.then((m) => m.call(name, ...args));
  }
  return Promise.reject(new Error('ต้องเปิดหน้านี้ผ่าน Google Apps Script'));
}

export const api = {
  bootstrap: () => call('api_bootstrap'),
  day: (date) => call('api_day', date),
  saveLeaves: (date, entries) => call('api_saveLeaves', date, entries),
  removeLeave: (date, teacher) => call('api_removeLeave', date, teacher),
  assign: (date, a) => call('api_assign', date, a),
  unassign: (date, a) => call('api_unassign', date, a),
  previewMessage: (date, onlyNew) => call('api_previewMessage', date, onlyNew),
  notify: (date, onlyNew) => call('api_notify', date, onlyNew),
};
