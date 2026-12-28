import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { BackButton } from '../components/BackButton';
import { DocHeader } from '../components/DocHeader';
import { Modal } from '../components/AdminUi';
import { fmt } from '../components/DocTable';
import { LT_PILL, slaText, subjectOf } from '../components/LetterTable';
import { ACCEPT, size, URGENCY, usable } from '../components/RegisterLetter';
import type { Letter, LetterAction, LetterFile, LetterMove, LetterOptions } from '../types';
import { L, historyText, nm } from '../i18n';
import { dmy } from '../dates';

type Toast = (m: string, bad?: boolean) => void;
const IN = [L('ລົງທະບຽນ'), L('ກອງເລຂາກວດ → ອອກເລກທີ'), L('ຜູ້ບໍລິຫານອະນຸມັດ'), L('ໜັງສືຕອບ (ຖ້າມີ)'), L('ສົ່ງພະແນກ / ແຈ້ງການ'), L('ພະແນກຮັບ + ປະຕິບັດ'), L('ສຳເລັດ')];
const OUT = [L('ຮ່າງ (ຜູ້ປະສານງານຂຽນ)'), L('ກອງເລຂາກວດ'), L('ຜູ້ບໍລິຫານອະນຸມັດ'), L('ກອງເລຂາສົ່ງ')];
const AT: Record<string, number> = { verify: 1, fix: 1, mgmt: 2, appr: 3, reply: 3, disp: 4, chk: 5, exec: 5, notice: 5, done: 7, retsrc: 1 };
const AT_OUT: Record<string, number> = { draft: 0, verify: 1, fix: 1, mgmt: 2, ready: 3, sent: 4 };
/** ຜົນກວດ: the six points of the prototype (RG_CK) */
const CHECKS = [
  L('ເລກທີ, ວັນທີ ແລະ ໜ່ວຍງານຜູ້ສົ່ງ ຊັດເຈນ ແລະ ກົງກັບໄຟລ໌ສະແກນ'),
  L('ເນື້ອໃນຄົບຖ້ວນ (ທຸກໜ້າ, ບໍ່ຂາດ)'),
  L('ມີລາຍເຊັນ ແລະ ຕາປະທັບຖືກຕ້ອງ'),
  L('ຫົວເລື່ອງ ກົງກັບເນື້ອໃນ'),
  L('ຜູ້ຮັບ / ພະແນກທີ່ກ່ຽວຂ້ອງ ຖືກຕ້ອງ'),
  L('ເອກະສານແນບຄົບ ແລະ ເປີດອ່ານໄດ້'),
];

export function LetterPage({
  id,
  onBack,
  onOpen,
  onChanged,
  toast,
}: {
  id: number;
  onBack: () => void;
  onOpen: (id: number) => void;
  onChanged: () => void;
  toast: Toast;
}) {
  const [l, setL] = useState<Letter | null>(null);
  const [failed, setFailed] = useState('');
  const [opts, setOpts] = useState<LetterOptions | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [why, setWhy] = useState<'return' | 'return_source' | null>(null);
  const [note, setNote] = useState('');
  const load = useCallback(async () => {
    try {
      setL((await api.letter(id)).data);
    } catch (e) {
      setFailed((e as ApiError).message);
    }
  }, [id]);
  useEffect(() => {
    void load();
    api
      .letterOptions()
      .then(({ data }) => setOpts(data))
      .catch(() => undefined); // only needed for the lists of people and departments
  }, [load]);

  async function run(job: () => Promise<{ data: Letter; message: string }>) {
    setBusy(true);
    try {
      const { data, message } = await job();
      setL(data);
      toast('✓ ' + message);
      onChanged();
      return true;
    } catch (e) {
      toast((e as ApiError).message, true);
      if ((e as ApiError).status === 409) await load(); // somebody else was first
      return false;
    } finally {
      setBusy(false);
    }
  }
  const act = (m: LetterMove) => run(() => api.moveLetter(id, m));

  const back = <BackButton label={L('ກັບໄປລາຍການ')} onClick={onBack} />;
  if (failed || !l)
    return (
      <div className="page adm">
        {back}
        <div className={failed ? 'note bad' : 'dempty'} style={{ marginTop: 12 }}>
          {failed || L('ກຳລັງໂຫຼດ…')}
        </div>
      </div>
    );
  const inbound = l.direction === 'in';
  const steps = inbound ? IN : OUT;
  const at = (inbound ? AT : AT_OUT)[l.status];
  const noReply = inbound && at > 3 && !l.linked.length;
  const field = (k: string, v: string, cls = '') => (
    <div className="ltf">
      <span>{k}</span>
      <b className={cls}>{v}</b>
    </div>
  );
  const talk = l.events.filter((e) => e.text);
  return (
    <div className="page adm">
      <DocHeader
        back={back}
        title={subjectOf(l)}
        details={
          <>
            <span className="mono">{l.track_no}</span>
            {l.doc_number && (
              <>
                {' '}
                · {L('ເລກທີເອກະສານ')} <b className="mono">{l.doc_number}</b>
              </>
            )}
            {l.external_ref_no && (
              <>
                {' '}
                · {L('ເລກທີຕາມຕົວຈົດໝາຍ')} <b className="mono">{l.external_ref_no}</b>
              </>
            )}
          </>
        }
      >
        <span className={'pill dot ' + LT_PILL[l.status]}>{l.status_label}</span>
      </DocHeader>
      {l.hidden && <div className="note" style={{ marginBottom: 12 }}>{L('🔒 ຊັ້ນຄວາມລັບນີ້ສູງກວ່າສິດຂອງທ່ານ · ບໍ່ສະແດງຫົວເລື່ອງ, ເນື້ອໃນ ແລະ ໄຟລ໌')}</div>}
      <ol className="ltsteps">
        {steps.map((t, i) => {
          const skip = noReply && i === 3;
          return (
            <li key={t} className={skip ? 'skip' : i < at ? 'done' : i === at ? 'cur' : ''} aria-current={i === at ? 'step' : undefined}>
              <i>{skip ? '–' : i < at ? '✓' : i + 1}</i>
              <span>{skip ? L('ໜັງສືຕອບ · ບໍ່ມີ') : t}</span>
            </li>
          );
        })}
      </ol>

      <div className="ltgrid">
        <div>
          <section className={'dbcard ltact' + (l.my_turn ? ' mine' : '')}>
            {l.my_turn ? (
              <Turn key={l.status + l.updated_at} l={l} opts={opts} busy={busy} act={act} onEdit={() => setEditing(true)} onWhy={(w) => (setNote(''), setWhy(w))} />
            ) : (
              <p style={{ margin: 0 }}>
                {l.final ? L('✓ ຈົບຂັ້ນຕອນແລ້ວ') : `⏳ ${l.status_label}${l.waiting_for ? ` · ${l.waiting_for}` : l.status === 'draft' || (l.status === 'fix' && !inbound) ? ` · ${l.coordinator.full_name}` : l.status === 'fix' || l.status === 'appr' ? ` · ${l.registrar.full_name}` : ''}`}
              </p>
            )}
          </section>
          <section className="dbcard" style={{ marginTop: 12 }}>
            <div className="ltfs">
              {field(inbound ? L('ມາຈາກໜ່ວຍງານ') : L('ສົ່ງເຖິງໜ່ວຍງານ'), l.party)}
              {field(L('ວັນທີເອກະສານ'), dmy(l.letter_date))}
              {field(L('ກຳນົດຕອບສະໜອງ (SLA)'), dmy(l.due_date) + (l.final ? '' : ` · ${slaText(l)}`), !l.final && l.days_left < 0 ? 'ltlate' : '')}
              {field(L('ຜູ້ປະສານງານ'), l.coordinator.full_name ?? '—')}
              {field(L('ຜູ້ລົງທະບຽນ'), l.registrar.full_name ?? '—')}
              {field(L('ຊັ້ນຄວາມລັບ'), l.secrecy_label)}
              {field(L('ປະເພດເອກະສານ'), `${L(l.letter_type)} · ${L(l.form)}`)}
              {field(L('ຄວາມເລັ່ງດ່ວນ'), URGENCY[l.urgency])}
              {field(L('ວັນທີຮັບ'), dmy(l.received_date))}
              {field(L('ຮູບແບບການສົ່ງ'), L(l.delivery))}
            </div>
            {inbound && l.approvers.length > 0 && (
              <>
                <h4>{L('ຜູ້ອະນຸມັດ (ຕາມລຳດັບ)')}</h4>
                {l.approvers.map((a, i) => (
                  <div className="ltline" key={a.user_id}>
                    <span className={'pill ' + (a.done_at ? 'ok' : 'warn')}>{a.done_at ? L('✓ ອະນຸມັດແລ້ວ') : L('⏳ ລໍຖ້າ')}</span> {i + 1}. {a.name}
                  </div>
                ))}
              </>
            )}
            {l.targets.length > 0 && (
              <>
                <h4>
                  {L('ພະແນກທີ່ໄດ້ຮັບ')} · {l.dispatch_kind === 'notice' ? L('ແຈ້ງການ') : L('ຈັດຕັ້ງປະຕິບັດ')}
                </h4>
                {l.targets.map((t) => (
                  <div className="ltline" key={t.org_unit_id}>
                    <span className={'pill ' + (t.checked_at ? 'ok' : 'warn')}>{t.checked_at ? L('ກວດສອບແລ້ວ') : L('ລໍຖ້າກວດສອບ')}</span> {nm(t)}
                    {t.checked_by && ` · ${t.checked_by}`}
                  </div>
                ))}
              </>
            )}
            {l.linked.length > 0 && (
              <>
                <h4>{L('ເອກະສານກ່ຽວຂ້ອງ')}</h4>
                {l.linked.map((x) => (
                  <button type="button" className="s6row" key={x.id} onClick={() => onOpen(x.id)}>
                    <span className="s6t">{x.direction === 'out' ? L('✎ ໜັງສືຕອບ') : L('← ຈົດໝາຍຂາເຂົ້າ')}</span>
                    <span className="s6m">
                      <span className={'pill ' + LT_PILL[x.status]}>{x.status_label}</span>
                      <span className="mono">{x.track_no}</span>
                    </span>
                  </button>
                ))}
              </>
            )}
            {!l.hidden && (
              <>
                <h4>{inbound ? L('ເນື້ອຫາ / ຂໍ້ຄວາມທີ່ຄົ້ນຫາໄດ້') : L('ເນື້ອໃນໜັງສື')}</h4>
                <div className="ltbody">{l.body || <span className="muted">—</span>}</div>
              </>
            )}
          </section>
        </div>
        <aside>
          {!l.hidden && <Files l={l} busy={busy} toast={toast} onAdd={(f) => run(() => api.addLetterFiles(id, f))} />}
          <section className="dbcard" style={{ marginTop: l.hidden ? 0 : 12 }}>
            <h3>
              {L('💬 ຄຳເຫັນ')} {talk.length > 0 && talk.length}
            </h3>
            {talk.map((e) => (
              <div className="cmt" key={e.id}>
                <b>{e.user_name}</b> <span className={'pill ' + e.tone}>{historyText(e.action)}</span>
                <p>{e.text}</p>
                <small>{fmt(e.created_at)}</small>
              </div>
            ))}
            {!talk.length && <p className="muted">{L('ຍັງບໍ່ມີຄຳເຫັນ')}</p>}
            {l.actions.includes('comment') && <Comment busy={busy} onSend={(text) => act({ action: 'comment', note: text })} />}
          </section>
          <section className="dbcard" style={{ marginTop: 12 }}>
            <h3>{L('🕘 ປະຫວັດ')}</h3>
            <ul className="hist">
              {l.events.map((e) => (
                <li key={e.id}>
                  <i className={'edot ' + e.tone} />
                  <div>
                    <b>{historyText(e.action)}</b>
                    <small>
                      {e.user_name} · {fmt(e.created_at)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      {editing && <EditDialog l={l} busy={busy} onClose={() => setEditing(false)} onSave={async (v) => (await run(() => api.updateLetter(id, v))) && setEditing(false)} />}
      {why && (
        <Modal
          title={why === 'return' ? L('ສົ່ງຄືນແກ້ໄຂ') : L('ສົ່ງຄືນຕົ້ນທາງ')}
          icon="↩"
          onClose={() => setWhy(null)}
          footer={
            <>
              <button type="button" className="btn sec" onClick={() => setWhy(null)}>
                {L('ຍົກເລີກ')}
              </button>
              <button type="button" className="btn" disabled={busy || !note.trim()} onClick={async () => (await act({ action: why, note: note.trim() })) && setWhy(null)}>
                {L('ຢືນຢັນ')}
              </button>
            </>
          }
        >
          {why === 'return_source' && <p className="muted" style={{ marginTop: 0 }}>{L('ຈົດໝາຍຈະຈົບຢູ່ບ່ອນນີ້ ແລະ ດຳເນີນຕໍ່ບໍ່ໄດ້ອີກ.')}</p>}
          <label className="field">
            <span>{L('ເຫດຜົນ *')}</span>
            <textarea rows={4} maxLength={2000} autoFocus value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </Modal>
      )}
    </div>
  );
}

/** The buttons of the person whose turn it is */
function Turn({ l, opts, busy, act, onEdit, onWhy }: { l: Letter; opts: LetterOptions | null; busy: boolean; act: (m: LetterMove) => Promise<boolean>; onEdit: () => void; onWhy: (w: 'return' | 'return_source') => void }) {
  const can = (a: LetterAction) => l.actions.includes(a);
  const inbound = l.direction === 'in';
  const [checks, setChecks] = useState<number[]>([]);
  const [approvers, setApprovers] = useState<number[]>([]);
  const [reply, setReply] = useState<boolean | null>(null);
  const [writer, setWriter] = useState(l.coordinator.id);
  const [units, setUnits] = useState<number[]>([]);
  const [kind, setKind] = useState<'exec' | 'notice'>('exec');
  const flip = (list: number[], x: number) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const rank = opts?.secrecy_levels.find((s) => s.value === l.secrecy)?.rank ?? 0;
  const go = (text: string, m: LetterMove, off = false) => (
    <button type="button" className="btn" disabled={busy || off} onClick={() => act(m)}>
      {text}
    </button>
  );
  const returns = (
    <>
      {can('return') && (
        <button type="button" className="btn sec" disabled={busy} onClick={() => onWhy('return')}>
          {L('↩ ສົ່ງຄືນແກ້ໄຂ')}
        </button>
      )}
      {can('return_source') && (
        <button type="button" className="btn sec" disabled={busy} onClick={() => onWhy('return_source')}>
          {L('↩ ສົ່ງຄືນຕົ້ນທາງ')}
        </button>
      )}
    </>
  );
  return (
    <>
      <h3>{L('✎ ຂັ້ນຂອງທ່ານ · {0}', l.status_label)}</h3>
      {l.status === 'fix' && <div className="note">{[...l.events].reverse().find((e) => e.tone === 'bad')?.text}</div>}
      {can('submit') && (
        <div className="ltbtns">
          <button type="button" className="btn sec" disabled={busy} onClick={onEdit}>
            {L('✎ ແກ້ໄຂ')}
          </button>
          {go(L('ສົ່ງກອງເລຂາກວດສອບ →'), { action: 'submit' }, !inbound && !l.body.trim() && !l.files.length)}
          {!inbound && !l.body.trim() && !l.files.length && <span className="muted">{L('ຂຽນເນື້ອໃນ ຫຼື ແນບໄຟລ໌ກ່ອນ')}</span>}
        </div>
      )}
      {can('pass') && (
        <>
          {inbound && (
            <div className="field">
              <span>{L('ເລືອກຜູ້ອະນຸມັດ (ຕາມລຳດັບທີ່ກົດ) *')}</span>
              <div className="ckrow">
                {l.approver_candidates.map((p) => (
                  <label className="rpck" key={p.user_id}>
                    <input type="checkbox" checked={approvers.includes(p.user_id)} onChange={() => setApprovers(flip(approvers, p.user_id))} />
                    <span>
                      {approvers.includes(p.user_id) && <b>{approvers.indexOf(p.user_id) + 1}. </b>}
                      {p.full_name}
                      <small>{p.title}</small>
                    </span>
                  </label>
                ))}
                {!l.approver_candidates.length && <span className="muted">{L('ບໍ່ມີຜູ້ບໍລິຫານທີ່ມີສິດເບິ່ງຊັ້ນນີ້')}</span>}
              </div>
            </div>
          )}
          <div className="field" style={{ marginTop: 8 }}>
            <span>{L('ລາຍການກວດ')}</span>
            {CHECKS.map((t, i) => (
              <label className="rpck" key={t}>
                <input type="checkbox" checked={checks.includes(i)} onChange={() => setChecks(flip(checks, i))} />
                <span>{t}</span>
              </label>
            ))}
          </div>
          <div className="ltbtns">
            {go(L('✓ ຜ່ານ → ສົ່ງຜູ້ອະນຸມັດ'), { action: 'pass', approver_ids: inbound ? approvers : undefined }, checks.length < CHECKS.length || (inbound && !approvers.length))}
            {returns}
            {checks.length < CHECKS.length && <span className="muted">{L('ຕິກໃຫ້ຄົບທຸກຂໍ້ກ່ອນ')}</span>}
          </div>
        </>
      )}
      {can('approve') && (
        <div className="ltbtns">
          {go(inbound && l.approvers.filter((a) => !a.done_at).length > 1 ? L('✓ ອະນຸມັດ → ສົ່ງຜູ້ອະນຸມັດຄົນຖັດໄປ') : L('✓ ອະນຸມັດ'), { action: 'approve' })}
          {returns}
        </div>
      )}
      {can('decide') && (
        <>
          <label className="rpck">
            <input type="radio" name="lt-reply" checked={reply === true} onChange={() => setReply(true)} />
            <span>{L('ມີແຈ້ງຕອບ → ສ້າງໜັງສືຕອບ')}</span>
          </label>
          <label className="rpck">
            <input type="radio" name="lt-reply" checked={reply === false} onChange={() => setReply(false)} />
            <span>{L('ບໍ່ຕ້ອງຕອບ → ສົ່ງພະແນກ')}</span>
          </label>
          {reply && opts && (
            <label className="field" style={{ marginTop: 8 }}>
              <span>{L('ຜູ້ຂຽນໜັງສືຕອບ')}</span>
              <select value={writer} onChange={(e) => setWriter(Number(e.target.value))}>
                {opts.people
                  .filter((p) => p.clearance >= rank)
                  .map((p) => (
                    <option key={p.user_id} value={p.user_id}>
                      {p.full_name} · {p.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <div className="ltbtns">{go(L('✓ ຢືນຢັນການຕັດສິນ'), { action: 'decide', needs_reply: !!reply, coordinator_user_id: reply ? writer : undefined }, reply === null)}</div>
        </>
      )}
      {can('dispatch') && (
        <>
          <div className="field">
            <span>{L('ສົ່ງໄປພະແນກ *')}</span>
            <div className="ckrow">
              {(opts?.org_units ?? []).map((u) => (
                <label className="rpck" key={u.id}>
                  <input type="checkbox" checked={units.includes(u.id)} onChange={() => setUnits(flip(units, u.id))} />
                  <span>{nm(u)}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="ltbtns">
            <select className="inp" style={{ width: 'auto' }} value={kind} onChange={(e) => setKind(e.target.value as 'exec')} aria-label={L('ຈຸດປະສົງ')}>
              <option value="exec">{L('ຈັດຕັ້ງປະຕິບັດ')}</option>
              <option value="notice">{L('ແຈ້ງການ')}</option>
            </select>
            {go(L('ສົ່ງໄປ {0} ພະແນກ', units.length), { action: 'dispatch', org_unit_ids: units, kind }, !units.length)}
          </div>
        </>
      )}
      {can('check') &&
        l.targets
          .filter((t) => t.can_check)
          .map((t) => (
            <div className="ltbtns" key={t.org_unit_id}>
              <b>{nm(t)}</b>
              {go(L('✓ ກວດສອບແລ້ວ'), { action: 'check', org_unit_id: t.org_unit_id })}
              <button type="button" className="btn sec" disabled={busy} onClick={() => act({ action: 'dept_reply', org_unit_id: t.org_unit_id })}>
                {L('↩ ຕ້ອງຕອບກັບ')}
              </button>
            </div>
          ))}
      {can('finish') && <div className="ltbtns">{go(l.status === 'notice' ? L('✓ ແຈ້ງການແລ້ວ → ສຳເລັດ') : L('✓ ຈັດຕັ້ງປະຕິບັດແລ້ວ → ສຳເລັດ'), { action: 'finish' })}</div>}
      {can('send') && <div className="ltbtns">{go(L('➤ ບັນທຶກວ່າສົ່ງອອກແລ້ວ'), { action: 'send' })}</div>}
    </>
  );
}

function Files({ l, busy, toast, onAdd }: { l: Letter; busy: boolean; toast: Toast; onAdd: (f: File[]) => void }) {
  const [cur, setCur] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const f: LetterFile | undefined = l.files[cur] ?? l.files[0];
  const shows = f && (f.mime_type === 'application/pdf' || f.mime_type === 'image/png' || f.mime_type === 'image/jpeg');
  useEffect(() => {
    if (!f || !shows) return setUrl(null);
    let made: string | null = null;
    let alive = true;
    api
      .letterFile(l.id, f.id)
      .then((b) => alive && setUrl((made = URL.createObjectURL(b))))
      .catch((e: ApiError) => alive && toast(e.message, true));
    return () => {
      alive = false;
      setUrl(null);
      if (made) URL.revokeObjectURL(made);
    };
  }, [l.id, f?.id, shows, toast]);
  async function download(x: LetterFile) {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await api.letterFile(l.id, x.id));
      a.download = x.file_name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  return (
    <section className="dbcard">
      <h3>
        {L('📎 ເອກະສານຄັດຕິດ')} {l.files.length > 0 && l.files.length}
      </h3>
      {l.files.map((x, i) => (
        <div className={'ltfile' + (x === f ? ' on' : '')} key={x.id}>
          <button type="button" className="ltname" onClick={() => setCur(i)}>
            <b>{x.file_name}</b>
            <small className="muted">
              {size(x.size_bytes)} · SHA-256 #{x.sha256.slice(0, 10)}
            </small>
          </button>
          <button type="button" className="btn sm sec" onClick={() => download(x)}>
            {L('⬇ ດາວໂຫຼດ')}
          </button>
        </div>
      ))}
      {!l.files.length && <p className="muted">{L('ຍັງບໍ່ໄດ້ແນບໄຟລ໌')}</p>}
      {f && !shows && <p className="muted">{L('ໄຟລ໌ນີ້ເບິ່ງຢູ່ນີ້ບໍ່ໄດ້ · ດາວໂຫຼດເພື່ອເປີດ')}</p>}
      {url && f && (f.mime_type === 'application/pdf' ? <iframe className="ltview" title={f.file_name} src={url} /> : <img className="ltview" alt={f.file_name} src={url} />)}
      {(l.can_edit || (l.status === 'verify' && !l.files.length && l.actions.includes('comment') && !l.my_turn)) && (
        <label className="btn sm sec ltadd">
          {L('＋ ແນບໄຟລ໌')}
          <input
            type="file"
            multiple
            accept={ACCEPT}
            disabled={busy}
            onChange={(e) => {
              const ok = usable([...(e.target.files ?? [])], toast);
              e.target.value = '';
              if (ok.length) onAdd(ok);
            }}
          />
        </label>
      )}
    </section>
  );
}

function Comment({ busy, onSend }: { busy: boolean; onSend: (t: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  return (
    <form
      className="cbox"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onSend(text.trim())) setText('');
      }}
    >
      <textarea className="inp" rows={2} maxLength={2000} placeholder={L('ຂຽນຄຳເຫັນ…')} aria-label={L('ຄຳເຫັນ')} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn sm" disabled={busy || !text.trim()}>
        {L('ສົ່ງຄຳເຫັນ')}
      </button>
    </form>
  );
}

function EditDialog({ l, busy, onClose, onSave }: { l: Letter; busy: boolean; onClose: () => void; onSave: (v: { party: string; subject: string; external_ref_no: string; body: string }) => void }) {
  const [v, setV] = useState({ party: l.party, subject: l.subject ?? '', external_ref_no: l.external_ref_no ?? '', body: l.body });
  const input = (k: 'party' | 'subject' | 'external_ref_no', label: string, max: number) => (
    <label className="field" style={{ marginBottom: 10 }}>
      <span>{label}</span>
      <input value={v[k]} maxLength={max} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </label>
  );
  return (
    <Modal
      title={L('ແກ້ໄຂ {0}', l.track_no)}
      icon="✎"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn" disabled={busy || !v.party.trim() || !v.subject.trim()} onClick={() => onSave(v)}>
            {L('💾 ບັນທຶກ')}
          </button>
        </>
      }
    >
      {input('party', l.direction === 'in' ? L('ມາຈາກໜ່ວຍງານ *') : L('ສົ່ງເຖິງໜ່ວຍງານ *'), 255)}
      {input('subject', L('ຫົວຂໍ້ / ເລື່ອງ *'), 255)}
      {input('external_ref_no', L('ເລກທີຕາມຕົວຈົດໝາຍ'), 100)}
      <label className="field">
        <span>{L('ເນື້ອໃນ')}</span>
        <textarea rows={10} maxLength={50000} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} />
      </label>
    </Modal>
  );
}
