import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, AuthError, clearKey, getConfig, saveConfig, useMock } from './api.js';
import { absentLessons, clean, dayName, freeTeachers, shiftDate, shortName, thaiDate } from './logic.js';

const REASONS = ['ลาป่วย', 'ลากิจ', 'ไปราชการ', 'อบรม/ประชุม'];
const SPANS = ['ทั้งวัน', 'เช้า', 'บ่าย'];

export default function App() {
  const [boot, setBoot] = useState(null);
  const [date, setDate] = useState('');
  const [day, setDay] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState('');
  const [toast, setToast] = useState(null);
  const [showLine, setShowLine] = useState(false);

  const notify = (msg, kind = 'error') => {
    setToast({ msg, kind, at: Date.now() });
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const [needSetup, setNeedSetup] = useState(() => !useMock() && !getConfig().key);
  const start = useCallback(() => {
    return api.bootstrap().then((b) => { setBoot(b); setDate((d) => d || b.today); setNeedSetup(false); });
  }, []);
  useEffect(() => {
    if (needSetup) return;
    start().catch((e) => (e instanceof AuthError ? setNeedSetup(true) : notify(e.message)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadDay = useCallback((d) => {
    setLoading(true);
    api.day(d).then(setDay)
      .catch((e) => (e instanceof AuthError ? (clearKey(), setNeedSetup(true)) : notify(e.message)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { if (date) loadDay(date); }, [date, loadDay]);

  const run = async (key, fn, okMsg) => {
    setPending(key);
    try {
      const d = await fn();
      setDay(d);
      if (okMsg) notify(okMsg, 'ok');
      return true;
    } catch (e) {
      if (e instanceof AuthError) { clearKey(); setNeedSetup(true); return false; }
      notify(e.message);
      if (date) loadDay(date);
      return false;
    } finally {
      setPending('');
    }
  };

  const lessons = useMemo(() => absentLessons(boot, day), [boot, day]);
  const done = lessons.filter((l) => l.sub).length;
  const unsent = day ? day.subs.filter((s) => !s.notified).length : 0;
  const weekend = date && ['เสาร์', 'อาทิตย์'].includes(dayName(date));

  if (needSetup) {
    return (
      <Setup
        onConnect={async (cfg) => {
          saveConfig(cfg);
          try { await start(); } catch (e) { clearKey(); throw e; }
        }}
      />
    );
  }

  if (!boot) {
    return (
      <div className="min-h-dvh grid place-items-center text-slate-500">
        <div className="flex items-center gap-3"><Spinner /> กำลังโหลดตารางสอน…</div>
        {toast && <Toast toast={toast} />}
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-28">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="mx-auto max-w-3xl px-4 py-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 mr-auto">
            <div className="size-9 rounded-xl bg-emerald-600 text-white grid place-items-center font-bold">แทน</div>
            <div>
              <h1 className="font-bold text-slate-900 leading-tight">จัดครูสอนแทน</h1>
              <p className="text-xs text-slate-500">{date && thaiDate(date)}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <IconBtn label="วันก่อนหน้า" onClick={() => setDate(shiftDate(date, -1))}>‹</IconBtn>
            <input
              type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
            />
            <IconBtn label="วันถัดไป" onClick={() => setDate(shiftDate(date, 1))}>›</IconBtn>
            {date !== boot.today && (
              <button onClick={() => setDate(boot.today)} className="h-9 px-3 rounded-lg text-sm text-emerald-700 hover:bg-emerald-50">วันนี้</button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5 space-y-5">
        {weekend && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 text-sm">
            วัน{dayName(date)} ไม่มีคาบเรียน
          </div>
        )}

        <LeaveCard
          boot={boot} day={day} loading={loading} pending={pending}
          onSave={(entries) => run('leave', () => api.saveLeaves(date, entries), `บันทึกครูลา ${entries.length} คนแล้ว`)}
          onRemove={(t) => {
            const n = day.subs.filter((s) => clean(s.absent) === clean(t)).length;
            if (n && !confirm(`ลบการลาของ ${t}?\nครูสอนแทนที่จัดไว้ ${n} คาบจะถูกยกเลิกด้วย`)) return;
            run('rm:' + t, () => api.removeLeave(date, t));
          }}
        />

        {day && day.leaves.length > 0 && (
          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
              <StepBadge n={2} />
              <h2 className="font-semibold text-slate-900 mr-auto">เลือกครูสอนแทน</h2>
              <span className={`text-sm font-medium ${done === lessons.length && lessons.length ? 'text-emerald-700' : 'text-slate-500'}`}>
                จัดแล้ว {done}/{lessons.length} คาบ
              </span>
            </div>
            {lessons.length === 0 ? (
              <p className="px-4 py-6 text-sm text-slate-500">ครูที่ลาไม่มีคาบสอนในช่วงที่ลา</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {lessons.map((l) => (
                  <LessonRow
                    key={l.key} l={l} boot={boot} day={day} pending={pending}
                    onPick={(sub) => run('as:' + l.key, () => api.assign(date, { p: l.p, cls: l.cls, subj: l.subj, absent: l.absent, sub }))}
                    onCancel={() => run('as:' + l.key, () => api.unassign(date, { p: l.p, cls: l.cls, absent: l.absent, sub: l.sub.sub }))}
                  />
                ))}
              </ul>
            )}
          </section>
        )}
      </main>

      {day && day.subs.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur border-t border-slate-200">
          <div className="mx-auto max-w-3xl px-4 py-3 flex items-center gap-3">
            <div className="text-sm text-slate-600 mr-auto">
              {unsent ? <>ยังไม่ได้แจ้ง <b className="text-slate-900">{unsent}</b> รายการ</> : 'แจ้งไลน์ครบทุกรายการแล้ว'}
            </div>
            <button
              onClick={() => setShowLine(true)}
              className="h-11 px-5 rounded-xl bg-[#06C755] text-white font-semibold shadow-sm hover:brightness-95 disabled:opacity-50 flex items-center gap-2"
            >
              <LineIcon /> {unsent ? 'ส่งแจ้งเตือนไลน์' : 'ส่งซ้ำ'}
            </button>
          </div>
        </div>
      )}

      {showLine && (
        <LineDialog
          date={date} boot={boot} unsent={unsent}
          onClose={() => setShowLine(false)}
          onSend={async (onlyNew) => {
            const ok = await run('line', () => api.notify(date, onlyNew), 'ส่งแจ้งเตือนเข้าไลน์แล้ว');
            if (ok) setShowLine(false);
          }}
          sending={pending === 'line'}
        />
      )}

      {toast && <Toast toast={toast} />}
    </div>
  );
}

/* ---------- ขั้นที่ 1: ครูที่ลา ---------- */
function LeaveCard({ boot, day, loading, pending, onSave, onRemove }) {
  const [picked, setPicked] = useState([]);
  const [reason, setReason] = useState('ลากิจ');
  const [other, setOther] = useState('');
  const [span, setSpan] = useState('ทั้งวัน');
  const [open, setOpen] = useState(false);

  const onLeave = new Set((day?.leaves || []).map((l) => clean(l.teacher)));
  const available = boot.teachers.filter((t) => !onLeave.has(clean(t)));
  const finalReason = reason === 'อื่น ๆ' ? clean(other) : reason;
  const showForm = open || (day && day.leaves.length === 0);

  const toggle = (t) => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]));
  const save = async () => {
    await onSave(picked.map((teacher) => ({ teacher, reason: finalReason, span })));
    setPicked([]); setOpen(false); setOther('');
  };

  return (
    <section className="rounded-2xl bg-white border border-slate-200 shadow-sm">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
        <StepBadge n={1} />
        <h2 className="font-semibold text-slate-900 mr-auto">ครูที่ลาวันนี้</h2>
        {loading && <Spinner small />}
        {day && day.leaves.length > 0 && !open && (
          <button onClick={() => setOpen(true)} className="text-sm font-medium text-emerald-700 hover:underline">+ เพิ่มครูลา</button>
        )}
      </div>

      {day && day.leaves.length > 0 && (
        <ul className="px-4 py-3 flex flex-wrap gap-2">
          {day.leaves.map((l) => (
            <li key={l.teacher} className="flex items-center gap-2 rounded-full bg-rose-50 border border-rose-200 pl-3 pr-1 py-1 text-sm">
              <span className="font-medium text-rose-900">{l.teacher}</span>
              <span className="text-rose-700/80">· {l.reason}{l.span !== 'ทั้งวัน' && ` (${l.span})`}</span>
              <button
                aria-label={`ลบการลาของ ${l.teacher}`} disabled={pending === 'rm:' + l.teacher}
                onClick={() => onRemove(l.teacher)}
                className="size-6 rounded-full grid place-items-center text-rose-500 hover:bg-rose-100 disabled:opacity-40"
              >×</button>
            </li>
          ))}
        </ul>
      )}

      {showForm && (
        <div className="px-4 py-4 space-y-4 border-t border-slate-100 first:border-t-0">
          <div>
            <Label>เลือกครูที่ลา (เลือกได้หลายคน)</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {available.map((t) => (
                <label
                  key={t}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer transition ${picked.includes(t) ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-slate-200 hover:border-slate-300'}`}
                >
                  <input type="checkbox" className="accent-emerald-600 size-4" checked={picked.includes(t)} onChange={() => toggle(t)} />
                  {t}
                </label>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>สาเหตุ (ใช้กับทุกคนที่เลือก)</Label>
              <Segmented options={[...REASONS, 'อื่น ๆ']} value={reason} onChange={setReason} />
              {reason === 'อื่น ๆ' && (
                <input
                  value={other} onChange={(e) => setOther(e.target.value)} placeholder="ระบุสาเหตุ"
                  className="mt-2 w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
              )}
            </div>
            <div>
              <Label>ช่วงเวลา</Label>
              <Segmented options={SPANS} value={span} onChange={setSpan} />
            </div>
          </div>

          <div className="flex items-center gap-2 justify-end">
            {open && <button onClick={() => { setOpen(false); setPicked([]); }} className="h-10 px-4 rounded-lg text-sm text-slate-600 hover:bg-slate-100">ยกเลิก</button>}
            <button
              disabled={!picked.length || !finalReason || pending === 'leave'}
              onClick={save}
              className="h-10 px-5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40 flex items-center gap-2"
            >
              {pending === 'leave' && <Spinner small light />}
              บันทึกครูลา{picked.length ? ` (${picked.length} คน)` : ''}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------- ขั้นที่ 2: แต่ละคาบ ---------- */
function LessonRow({ l, boot, day, pending, onPick, onCancel }) {
  const busy = pending === 'as:' + l.key;
  const [showAll, setShowAll] = useState(false);
  const free = l.sub ? [] : freeTeachers(boot, day, l.p);
  const shown = showAll ? free : free.slice(0, 8);

  return (
    <li className={`px-4 py-3 ${l.sub ? 'bg-emerald-50/40' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-14 text-center">
          <div className="text-[11px] text-slate-500">คาบ</div>
          <div className="text-xl font-bold text-slate-900 leading-none">{l.period.no}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{l.period.start}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold text-slate-900">{l.cls}</span>
            <span className="text-slate-700">{l.subj}</span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            แทน {l.absent}
            {l.coTeachers.length > 0 && <span className="text-sky-700"> · มีครูร่วม: {l.coTeachers.map(shortName).join(', ')}</span>}
          </div>

          {l.sub ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 text-white px-3 py-1 text-sm font-medium">
                ✓ {l.sub.sub}
              </span>
              {l.sub.notified
                ? <span className="text-xs text-emerald-700">แจ้งไลน์แล้ว</span>
                : <span className="text-xs text-amber-700">ยังไม่ได้แจ้งไลน์</span>}
              <button onClick={onCancel} disabled={busy} className="text-xs text-slate-500 hover:text-rose-600 underline disabled:opacity-40">
                {busy ? 'กำลังยกเลิก…' : 'เปลี่ยนคน'}
              </button>
            </div>
          ) : free.length === 0 ? (
            <p className="mt-2 text-sm text-rose-600">ไม่มีครูว่างในคาบนี้</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {shown.map((t) => (
                <button
                  key={t.name} disabled={busy} onClick={() => onPick(t.name)}
                  title={`สอนแทนสะสม ${t.total} คาบ`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-sm hover:border-emerald-500 hover:bg-emerald-50 disabled:opacity-40"
                >
                  {shortName(t.name)}
                  <span className={`rounded-full px-1.5 text-[11px] ${t.today ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>
                    {t.today ? `วันนี้ ${t.today}` : t.total}
                  </span>
                </button>
              ))}
              {free.length > 8 && !showAll && (
                <button onClick={() => setShowAll(true)} className="px-2 text-sm text-emerald-700 hover:underline">อีก {free.length - 8} คน</button>
              )}
              {busy && <Spinner small />}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/* ---------- ส่งไลน์ ---------- */
function LineDialog({ date, boot, unsent, onClose, onSend, sending }) {
  const [onlyNew, setOnlyNew] = useState(unsent > 0);
  const [text, setText] = useState(null);
  useEffect(() => {
    setText(null);
    api.previewMessage(date, onlyNew).then(setText).catch((e) => setText('⚠ ' + e.message));
  }, [date, onlyNew]);

  return (
    <div className="fixed inset-0 z-30 bg-slate-900/40 grid place-items-end sm:place-items-center p-0 sm:p-4" onClick={onClose}>
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <LineIcon className="text-[#06C755]" />
          <h3 className="font-semibold mr-auto">ข้อความที่จะส่งเข้าไลน์</h3>
          <button onClick={onClose} aria-label="ปิด" className="size-8 rounded-lg hover:bg-slate-100">×</button>
        </div>
        <div className="p-5 space-y-3">
          {unsent > 0 && (
            <Segmented options={['เฉพาะรายการใหม่', 'ทั้งหมดของวันนี้']} value={onlyNew ? 'เฉพาะรายการใหม่' : 'ทั้งหมดของวันนี้'} onChange={(v) => setOnlyNew(v === 'เฉพาะรายการใหม่')} />
          )}
          <pre className="whitespace-pre-wrap font-[inherit] text-sm bg-[#8CABD9]/15 rounded-xl p-4 max-h-80 overflow-auto">
            {text === null ? 'กำลังสร้างข้อความ…' : text || 'ไม่มีรายการ'}
          </pre>
          {!boot.line.ready && (
            <p className="text-sm text-rose-600">ยังไม่ได้ตั้งค่า LINE token ใน Script Properties</p>
          )}
          <p className="text-xs text-slate-500">
            {boot.line.mode === 'push' ? 'ส่งเข้ากลุ่ม/ผู้รับที่ตั้งไว้ใน LINE_TO' : 'ส่งแบบ broadcast ถึงเพื่อนทุกคนของ LINE OA'}
          </p>
        </div>
        <div className="px-5 pb-5 flex gap-2 justify-end">
          <button onClick={onClose} className="h-11 px-4 rounded-xl text-sm text-slate-600 hover:bg-slate-100">ยกเลิก</button>
          <button
            disabled={!text || text.startsWith('⚠') || sending || !boot.line.ready}
            onClick={() => onSend(onlyNew)}
            className="h-11 px-5 rounded-xl bg-[#06C755] text-white font-semibold disabled:opacity-40 flex items-center gap-2"
          >
            {sending && <Spinner small light />} ส่งเลย
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- ตั้งค่าการเชื่อมต่อ (ครั้งแรกในแต่ละเครื่อง) ---------- */
function Setup({ onConnect }) {
  const init = getConfig();
  const [url, setUrl] = useState(init.url);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await onConnect({ url: url.trim(), key: key.trim() }); }
    catch (x) { setErr(x.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="min-h-dvh grid place-items-center px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2">
          <div className="size-9 rounded-xl bg-emerald-600 text-white grid place-items-center font-bold">แทน</div>
          <h1 className="font-bold text-slate-900">จัดครูสอนแทน</h1>
        </div>
        <p className="text-sm text-slate-600">ใส่รหัสผ่านเพื่อเข้าใช้งาน ระบบจะจำไว้ในเครื่องนี้</p>
        {!import.meta.env.VITE_API_URL && (
          <label className="block">
            <span className="text-sm font-medium text-slate-700">URL ของ Apps Script (ลงท้าย /exec)</span>
            <input value={url} onChange={(e) => setUrl(e.target.value)} required placeholder="https://script.google.com/macros/s/.../exec"
              className="mt-1 w-full h-10 rounded-lg border border-slate-300 px-3 text-sm" />
          </label>
        )}
        <label className="block">
          <span className="text-sm font-medium text-slate-700">รหัสผ่าน</span>
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} required autoFocus autoComplete="current-password"
            className="mt-1 w-full h-10 rounded-lg border border-slate-300 px-3 text-sm" />
        </label>
        {err && <p className="text-sm text-rose-600">{err}</p>}
        <button disabled={busy || !key || !url} className="w-full h-11 rounded-xl bg-emerald-600 text-white font-semibold disabled:opacity-40 flex items-center justify-center gap-2">
          {busy && <Spinner small light />} เข้าใช้งาน
        </button>
      </form>
    </div>
  );
}

/* ---------- ชิ้นเล็ก ---------- */
const Label = ({ children }) => <div className="text-sm font-medium text-slate-700 mb-1.5">{children}</div>;
const StepBadge = ({ n }) => <span className="size-6 rounded-full bg-slate-900 text-white text-xs font-bold grid place-items-center">{n}</span>;
const IconBtn = ({ children, label, onClick }) => (
  <button aria-label={label} onClick={onClick} className="size-9 rounded-lg border border-slate-300 text-lg leading-none hover:bg-slate-50">{children}</button>
);

function Segmented({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o} onClick={() => onChange(o)}
          className={`h-9 px-3 rounded-lg text-sm border transition ${value === o ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'}`}
        >{o}</button>
      ))}
    </div>
  );
}

function Spinner({ small, light }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 ${light ? 'border-white/40 border-t-white' : 'border-slate-300 border-t-emerald-600'} ${small ? 'size-4' : 'size-6'}`}
    />
  );
}

function Toast({ toast }) {
  return (
    <div className="fixed z-40 bottom-24 left-1/2 -translate-x-1/2 px-4 w-full max-w-md">
      <div className={`rounded-xl px-4 py-3 text-sm shadow-lg ${toast.kind === 'ok' ? 'bg-slate-900 text-white' : 'bg-rose-600 text-white'}`}>{toast.msg}</div>
    </div>
  );
}

function LineIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-5 ${className}`} fill="currentColor" aria-hidden="true">
      <path d="M12 3C6.5 3 2 6.6 2 11c0 3.9 3.5 7.2 8.3 7.9.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .9.5s5.9-3.5 8-6C21.4 14.2 22 12.7 22 11c0-4.4-4.5-8-10-8Z" />
    </svg>
  );
}
