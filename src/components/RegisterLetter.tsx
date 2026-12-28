import { useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import type { LetterDir, LetterInput, LetterOptions, Secrecy } from '../types';
import { L, nm } from '../i18n';
import { dmy, isoToday } from '../dates';

type Toast = (m: string, bad?: boolean) => void;
const STEPS = [L('ຂໍ້ມູນຕົວຈົດໝາຍ'), L('ເນື້ອໃນ ແລະ ຈັດປະເພດ'), L('ຢືນຢັນ — ກວດ ແລະ ສົ່ງ')];
export const ACCEPT = '.pdf,.png,.jpg,.jpeg,.tif,.tiff,.docx,.xlsx';
const MAX_MB = 20;
export const URGENCY: Record<string, string> = { normal: L('ທຳມະດາ'), medium: L('ປານກາງ'), high: L('ສູງ') };
export const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** Keep what the API accepts; say what was left out */
export function usable(files: File[], toast: Toast) {
  const bad = files.filter((f) => f.size > MAX_MB * 1024 * 1024 || !ACCEPT.split(',').some((x) => f.name.toLowerCase().endsWith(x)));
  if (bad.length) toast(L('ໃຊ້ໄຟລ໌ນີ້ບໍ່ໄດ້: {0} · PDF / ຮູບ / Word / Excel ບໍ່ເກີນ {1} MB', bad.map((f) => f.name).join(', '), MAX_MB), true);
  return files.filter((f) => !bad.includes(f));
}

/** ລົງທະບຽນໃໝ່ in three steps (prototype rgAddForm) */
export function RegisterLetter({ opts, dir, meId, onClose, onDone, toast }: { opts: LetterOptions; dir: LetterDir; meId: number; onClose: () => void; onDone: (id: number) => void; toast: Toast }) {
  const [f, setF] = useState<LetterInput>({
    direction: dir,
    external_ref_no: '',
    party: '',
    subject: '',
    body: '',
    letter_date: isoToday(),
    received_date: isoToday(),
    letter_type: opts.types[1],
    form: opts.forms[0],
    delivery: opts.deliveries[0],
    urgency: 'normal',
    secrecy: 'internal',
    coordinator_user_id: 0,
  });
  const [step, setStep] = useState(1);
  const [files, setFiles] = useState<File[]>([]);
  const [tried, setTried] = useState(0);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const inbound = f.direction === 'in';
  const set = <K extends keyof LetterInput>(k: K, v: LetterInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const sec = opts.secrecy_levels.find((s) => s.value === f.secrecy)!;
  const people = useMemo(() => opts.people.filter((p) => p.clearance >= sec.rank && p.user_id !== meId), [opts.people, sec.rank, meId]);
  const coord = people.find((p) => p.user_id === f.coordinator_user_id);
  const errs = {
    party: !f.party.trim() && L('ໃສ່ໜ່ວຍງານກ່ອນ'),
    subject: !f.subject.trim() && L('ໃສ່ຫົວເລື່ອງກ່ອນ'),
    dates: (f.letter_date > isoToday() || f.received_date > isoToday() ? L('ວັນທີຢູ່ໃນອະນາຄົດບໍ່ໄດ້') : f.received_date < f.letter_date && L('ວັນທີຮັບຕ້ອງບໍ່ກ່ອນວັນທີໃນເອກະສານ')) || (!f.letter_date || !f.received_date ? L('ໃສ່ວັນທີ') : ''),
    coord: !coord && L('ເລືອກຜູ້ປະສານງານ'),
  };
  const bad1 = errs.party || errs.subject || errs.dates;
  const goto = (n: number) => {
    setTried(Math.max(tried, n - 1));
    if (n > 1 && bad1) return setStep(1);
    if (n > 2 && errs.coord) return setStep(2);
    setStep(n);
  };
  const add = (list: FileList | null) => {
    const ok = usable([...(list ?? [])], toast); // read now: the input is emptied right after
    if (ok.length) setFiles((x) => [...x, ...ok].slice(0, 10));
  };
  const err = (n: number, e: string | false) => (tried >= n && e) || '';

  async function save() {
    setBusy(true);
    try {
      const { data, message } = await api.createLetter({ ...f, external_ref_no: f.external_ref_no || undefined });
      if (files.length) {
        try {
          await api.addLetterFiles(data.id, files);
        } catch (e) {
          // the letter exists already; only the files are missing
          toast(L('ລົງທະບຽນ {0} ແລ້ວ ແຕ່ແນບໄຟລ໌ບໍ່ໄດ້: {1}', data.track_no, (e as ApiError).message), true);
          return onDone(data.id);
        }
      }
      toast(`✓ ${message} · ${data.track_no}`);
      onDone(data.id);
    } catch (e) {
      toast((e as ApiError).message, true);
      setBusy(false);
    }
  }
  const select = (k: 'letter_type' | 'form' | 'delivery', label: string, list: string[]) => (
    <label className="field" style={{ flex: '1 1 150px' }}>
      <span>{label}</span>
      <select value={f[k]} onChange={(e) => set(k, e.target.value)}>
        {list.map((x) => (
          <option key={x} value={x}>
            {L(x)}
          </option>
        ))}
      </select>
    </label>
  );
  const node = (t: string, s: string) => (
    <span className="wzn">
      {t}
      <small>{s}</small>
    </span>
  );
  return (
    <div className="ndmo">
      <div className="ndmd sm" role="dialog" aria-modal="true" aria-label={L('ລົງທະບຽນຈົດໝາຍ')}>
        <div className="ndmh">
          <div className="wz">
            {STEPS.map((t, i) => (
              <button type="button" key={t} className={'wzs' + (step === i + 1 ? ' on' : step > i + 1 ? ' done' : '')} onClick={() => goto(i + 1)}>
                <b>{step > i + 1 ? '✓' : i + 1}</b>
                <span>{t}</span>
              </button>
            ))}
          </div>
          <button type="button" className="ndx" onClick={onClose} aria-label={L('ປິດ')}>
            ✕
          </button>
        </div>
        <div className="ndmb one">
          <div className="ndmf">
            {step === 1 && (
              <>
                <div className="ltdir" role="group" aria-label={L('ທິດທາງຈົດໝາຍ')}>
                  {(['in', 'out'] as const).map((d) => (
                    <button key={d} type="button" className={'stab' + (f.direction === d ? ' on' : '')} aria-pressed={f.direction === d} onClick={() => set('direction', d)}>
                      {d === 'in' ? L('📥 ຂາເຂົ້າ') : L('📤 ຂາອອກ')}
                    </button>
                  ))}
                </div>
                <div className="row">
                  <label className={'field' + (err(1, errs.party) ? ' bad' : '')} style={{ flex: '1 1 220px' }}>
                    <span>{inbound ? L('ມາຈາກໜ່ວຍງານ *') : L('ສົ່ງເຖິງໜ່ວຍງານ *')}</span>
                    <input value={f.party} maxLength={255} autoFocus onChange={(e) => set('party', e.target.value)} placeholder={L('ລະບຸພາກສ່ວນ ຫຼື ໜ່ວຍງານ…')} />
                    <div className="ndslot">{err(1, errs.party)}</div>
                  </label>
                  <label className={'field' + (err(1, errs.subject) ? ' bad' : '')} style={{ flex: '2 1 280px' }}>
                    <span>{L('ຫົວຂໍ້ / ເລື່ອງ *')}</span>
                    <input value={f.subject} maxLength={255} onChange={(e) => set('subject', e.target.value)} placeholder={L('ລະບຸຫົວຂໍ້ ຫຼື ເນື້ອໃນຫຍໍ້ຂອງເອກະສານ…')} />
                    <div className="ndslot">{err(1, errs.subject)}</div>
                  </label>
                </div>
                <div className="row">
                  <label className="field" style={{ flex: '1 1 170px' }}>
                    <span>{L('ເລກທີຕາມຕົວຈົດໝາຍ')}</span>
                    <input value={f.external_ref_no} maxLength={100} onChange={(e) => set('external_ref_no', e.target.value)} placeholder={L('ເຊັ່ນ 3549/ກຄອ')} />
                  </label>
                  <label className="field" style={{ flex: '1 1 150px' }}>
                    <span>{L('ວັນທີໃນຕົວເອກະສານ')}</span>
                    <input type="date" value={f.letter_date} max={isoToday()} onChange={(e) => set('letter_date', e.target.value)} />
                  </label>
                  <label className="field" style={{ flex: '1 1 150px' }}>
                    <span>{inbound ? L('ວັນທີຮັບ (ເລີ່ມນັບ SLA)') : L('ວັນທີລົງທະບຽນ (ເລີ່ມນັບ SLA)')}</span>
                    <input type="date" value={f.received_date} max={isoToday()} onChange={(e) => set('received_date', e.target.value)} />
                  </label>
                  {select('delivery', L('ຮູບແບບການສົ່ງ'), opts.deliveries)}
                </div>
                <div className="ndslot">{err(1, errs.dates)}</div>
                <label className="field">
                  <span>{inbound ? L('ຂໍ້ຄວາມທີ່ຄົ້ນຫາໄດ້ (ບໍ່ບັງຄັບ)') : L('ເນື້ອໃນ')}</span>
                  <textarea rows={3} value={f.body} maxLength={50000} onChange={(e) => set('body', e.target.value)} placeholder={L('ພິມຂໍ້ຄວາມສຳຄັນ ເພື່ອໃຫ້ຄົ້ນຫາເຫັນ')} />
                </label>
                <label
                  className={'ltdrop' + (over ? ' over' : '')}
                  onDragOver={(e) => (e.preventDefault(), setOver(true))}
                  onDragLeave={() => setOver(false)}
                  onDrop={(e) => (e.preventDefault(), setOver(false), add(e.dataTransfer.files))}
                >
                  <b>{L('ລາກໄຟລ໌ມາວາງບ່ອນນີ້ ຫຼື ກົດເພື່ອເລືອກໄຟລ໌')}</b>
                  <small className="muted">{L('PDF / ຮູບ / Word / Excel · ບໍ່ເກີນ {0} MB ຕໍ່ໄຟລ໌', MAX_MB)}</small>
                  <input type="file" multiple accept={ACCEPT} onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
                </label>
                {files.map((x, i) => (
                  <div className="ltfile" key={i}>
                    <span>
                      📎 <b>{x.name}</b> <small className="muted">{size(x.size)}</small>
                    </span>
                    <button type="button" className="btn sm sec" onClick={() => setFiles((l) => l.filter((_, j) => j !== i))}>
                      {L('ລຶບ')}
                    </button>
                  </div>
                ))}
              </>
            )}
            {step === 2 && (
              <>
                <div className="row">
                  {select('letter_type', L('ປະເພດເອກະສານ'), opts.types)}
                  {select('form', L('ເປັນໜັງສື'), opts.forms)}
                  <label className="field" style={{ flex: '1 1 150px' }}>
                    <span>{L('ຄວາມເລັ່ງດ່ວນ')}</span>
                    <select value={f.urgency} onChange={(e) => set('urgency', e.target.value)}>
                      {opts.urgencies.map((u) => (
                        <option key={u.value} value={u.value}>
                          {URGENCY[u.value]} · {L('{0} ວັນລັດຖະການ', u.days)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <label className="field" style={{ flex: '1 1 200px' }}>
                    <span>{L('ຊັ້ນຄວາມລັບ')}</span>
                    <select value={f.secrecy} onChange={(e) => set('secrecy', e.target.value as Secrecy)}>
                      {opts.secrecy_levels.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={'field' + (err(2, errs.coord) ? ' bad' : '')} style={{ flex: '2 1 300px' }}>
                    <span>{L('ຜູ້ປະສານງານ (ສະເພາະຜູ້ມີສິດເບິ່ງຊັ້ນນີ້) *')}</span>
                    <select value={coord ? f.coordinator_user_id : 0} onChange={(e) => set('coordinator_user_id', Number(e.target.value))}>
                      <option value={0}>{people.length ? L('— ເລືອກ —') : L('ບໍ່ມີຜູ້ມີສິດເບິ່ງຊັ້ນນີ້')}</option>
                      {people.map((p) => (
                        <option key={p.user_id} value={p.user_id}>
                          {p.full_name} · {p.title}
                        </option>
                      ))}
                    </select>
                    <div className="ndslot">{err(2, errs.coord)}</div>
                  </label>
                </div>
              </>
            )}
            {step === 3 && (
              <>
                <table className="s3tbl">
                  <tbody>
                    {(
                      [
                        [L('ທິດທາງ'), inbound ? L('📥 ຂາເຂົ້າ') : L('📤 ຂາອອກ')],
                        [inbound ? L('ມາຈາກ') : L('ເຖິງ'), f.party],
                        [L('ຫົວເລື່ອງ'), f.subject],
                        [L('ເລກທີຕາມຕົວຈົດໝາຍ'), f.external_ref_no || '—'],
                        [L('ວັນທີໃນຕົວເອກະສານ'), dmy(f.letter_date)],
                        [L('ປະເພດ / ຊັ້ນຄວາມລັບ / ຄວາມເລັ່ງດ່ວນ'), `${L(f.letter_type)} · ${sec.label} · ${URGENCY[f.urgency]}`],
                        [L('ຜູ້ປະສານງານ'), coord ? `${coord.full_name} · ${nm(opts.org_units.find((u) => u.id === coord.org_unit_id))}` : '—'],
                        [L('ໄຟລ໌ຕົ້ນສະບັບ'), files.map((x) => x.name).join(', ') || L('ຍັງບໍ່ໄດ້ແນບ')],
                        [L('ເລກທີ APB'), L('ອອກຫຼັງເລຂາກວດຜ່ານ')],
                      ] as const
                    ).map(([k, v]) => (
                      <tr key={k}>
                        <th>{k}</th>
                        <td>{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="muted" style={{ margin: '14px 0 6px' }}>
                  {L('ຫຼັງກົດລົງທະບຽນ ຈະໄປຕາມຂັ້ນນີ້')}
                </p>
                <div className="wzr">
                  {inbound ? (
                    <>
                      {node(L('ລົງທະບຽນ'), L('ທ່ານ'))}→{node(L('ກວດສອບ'), L('ເລຂາຄົນອື່ນ'))}→{node(L('ອອກເລກທີ'), L('ອັດຕະໂນມັດ'))}→{node(L('ຜູ້ບໍລິຫານ'), L('ໃຫ້ຄຳເຫັນ / ອະນຸມັດ'))}→{node(L('ກອງເລຂາສົ່ງພະແນກ'), L('ພະແນກຮັບຊາບ'))}
                    </>
                  ) : (
                    <>
                      {node(L('ບັນທຶກຮ່າງ'), L('ຜູ້ປະສານງານຂຽນ'))}→{node(L('ກວດສອບ'), L('ກອງເລຂາ'))}→{node(L('ຜູ້ບໍລິຫານ'), L('ອະນຸມັດ'))}→{node(L('ກອງເລຂາສົ່ງ'), L('ສົ່ງອອກ'))}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        <div className="ndmft">
          <span className="muted sp">{L('* ຊ່ອງທີ່ຈຳເປັນຕ້ອງປ້ອນ')}</span>
          <button type="button" className="btn sec" onClick={() => (step > 1 ? setStep(step - 1) : onClose())}>
            {step > 1 ? L('← ກັບຄືນ') : L('ຍົກເລີກ')}
          </button>
          {step < 3 ? (
            <button type="button" className="btn" onClick={() => goto(step + 1)}>
              {L('ຕໍ່ໄປ →')}
            </button>
          ) : (
            <button type="button" className="btn" disabled={busy} onClick={save}>
              {inbound ? L('ລົງທະບຽນ ແລະ ສົ່ງກວດ') : L('ບັນທຶກຮ່າງຂາອອກ')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
