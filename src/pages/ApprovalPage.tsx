import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { ScaledA4 } from '../components/A4Page';
import { hasWords, Modal } from '../components/AdminUi';
import { EVENTS, fmt, STATUS_PILL } from '../components/DocTable';
import { ShareDialog } from '../components/ShareEditor';
import type { Adviser, ApprovalView, Candidate, Decision, RouteSeat, SharePerson } from '../types';
import { pageOf } from './MyDocuments';
import { L, eventText, nm } from '../i18n';

type Toast = (m: string, bad?: boolean) => void;
type Dialog = Decision | 'reassign' | 'ask' | 'answer' | 'share' | null;

const ASK: Record<Decision, { title: string; help: string; label: string; ok: string; cls: string }> = {
  approve: { title: L('ອະນຸມັດເອກະສານ'), help: L('ເອກະສານຈະໄປຂັ້ນຕໍ່ໄປ ຫຼື ສຳເລັດ ຖ້ານີ້ແມ່ນຂັ້ນສຸດທ້າຍ.'), label: L('ຄຳເຫັນ (ບໍ່ບັງຄັບ)'), ok: L('✓ ອະນຸມັດ'), cls: '' },
  return: { title: L('ສົ່ງກັບໃຫ້ຜູ້ສ້າງແກ້ໄຂ'), help: L('ຜູ້ສ້າງແກ້ໄຂແລ້ວສົ່ງໃໝ່ · ສາຍອະນຸມັດເລີ່ມໃໝ່ຈາກຂັ້ນ 1.'), label: L('ຕ້ອງແກ້ຫຍັງ *'), ok: L('↩ ສົ່ງກັບແກ້ໄຂ'), cls: '' },
  step_back: { title: L('ສົ່ງຄືນຂັ້ນກ່ອນ'), help: L('ຜູ້ອະນຸມັດຂັ້ນກ່ອນຕ້ອງພິຈາລະນາອີກຄັ້ງ.'), label: L('ເຫດຜົນ *'), ok: L('ສົ່ງຄືນຂັ້ນກ່ອນ'), cls: '' },
  reject: { title: L('ປະຕິເສດເອກະສານ'), help: L('ຈົບສາຍອະນຸມັດ. ເອກະສານນີ້ຈະແກ້ໄຂ ຫຼື ສົ່ງໃໝ່ບໍ່ໄດ້ອີກ.'), label: L('ເຫດຜົນ *'), ok: L('ປະຕິເສດ (ຈົບສາຍ)'), cls: ' bad' },
};
const STEP: Record<string, [string, string]> = {
  waiting: [L('ຍັງບໍ່ເຖິງຄິວ'), 'gray'],
  current: [L('⏳ ກຳລັງພິຈາລະນາ'), 'warn'],
  approved: [L('✓ ອະນຸມັດແລ້ວ'), 'ok'],
  rejected: [L('✕ ປະຕິເສດ'), 'bad'],
  returned: [L('↩ ສົ່ງກັບ'), 'warn'],
  skipped: [L('ບໍ່ຕ້ອງອະນຸມັດ'), 'gray'],
};
const nameOf = (s: RouteSeat) => s.acted_by ?? (s.holders.map((h) => h.display_name || h.full_name).join(', ') || L('ບໍ່ມີຜູ້ຮັບຜິດຊອບ'));

/** Where the document is now (prototype flowTop) */
function Flow({ doc }: { doc: ApprovalView }) {
  return (
    <ol className="flow">
      {(doc.route ?? []).map((s) => {
        const acted = s.seats.find((x) => x.acted_by);
        const state = acted?.status ?? (s.seats.some((x) => x.status === 'current') ? 'current' : s.seats[0].status);
        return (
          <li key={s.step_order} className={state}>
            <span className="n">{state === 'approved' ? '✓' : state === 'rejected' ? '✕' : s.step_order}</span>
            {(acted ? [acted] : s.seats).map((x) => (
              <span className="who" key={x.step_id}>
                <b>{nameOf(x)}</b>
                <small>{x.title}</small>
              </span>
            ))}
            {!acted && s.seats.length > 1 && <small className="any">{L('ຄົນໃດຄົນໜຶ່ງອະນຸມັດ ກໍ່ຜ່ານ')}</small>}
            <span className={'pill ' + STEP[state][1]}>{STEP[state][0]}</span>
            {acted?.acted_at && <small>{fmt(acted.acted_at)}</small>}
          </li>
        );
      })}
    </ol>
  );
}

/** One document in the approval chain (prototype v3detail) */
export function ApprovalPage({
  id,
  people,
  onBack,
  onChanged,
  onEdit,
  meId,
  toast,
}: {
  id: number;
  /** who the creator can share with */
  people: SharePerson[];
  meId: number;
  onBack: () => void;
  onChanged: () => void;
  onEdit: (id: number) => void;
  toast: Toast;
}) {
  const [doc, setDoc] = useState<ApprovalView | null>(null);
  const [failed, setFailed] = useState('');
  const [code, setCode] = useState('');
  const [codeErr, setCodeErr] = useState('');
  const [unlocked, setUnlocked] = useState<string>();
  const [tab, setTab] = useState<'talk' | 'history'>('talk');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (withCode?: string) => {
      try {
        const { data } = await (withCode ? api.openLocked(id, withCode) : api.approval(id));
        setDoc(data);
        setFailed('');
        return true;
      } catch (e) {
        if (withCode && (e as ApiError).status === 403) setCodeErr(L('ລະຫັດບໍ່ຖືກຕ້ອງ'));
        else setFailed((e as ApiError).message);
        return false;
      }
    },
    [id],
  );
  useEffect(() => void load(), [load]);

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    setCodeErr('');
    if (await load(code)) setUnlocked(code);
  }

  /** run an action, then show the document as it is now */
  async function run(job: () => Promise<{ message: string }>, leave = false) {
    setBusy(true);
    try {
      const { message } = await job();
      toast('✓ ' + message);
      setDialog(null);
      setNote('');
      onChanged();
      if (leave) onBack();
      else await load(unlocked);
      return true;
    } catch (e) {
      toast((e as ApiError).message, true);
      if ((e as ApiError).status === 409) await load(unlocked); // someone else was first
      return false;
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <button type="button" className="btn sm sec" onClick={onBack}>
      {L('← ກັບ')}
    </button>
  );
  if (failed || !doc)
    return (
      <div className="page adm">
        {back}
        <div className={failed ? 'note bad' : 'dempty'} style={{ marginTop: 12 }}>
          {failed || L('ກຳລັງໂຫຼດ…')}
        </div>
      </div>
    );

  const talk = doc.events.filter((e) => e.text && e.kind !== 'opinion_ask' && e.kind !== 'opinion');
  const ask = dialog && dialog in ASK ? ASK[dialog as Decision] : null;
  const mine = doc.creator.id === meId;
  const open = (d: Dialog) => {
    setNote('');
    setDialog(d);
  };

  return (
    <div className="page adm">
      {back}
      <div className="dthead">
        <h1>
          {doc.is_urgent && '⚡ '}
          {doc.title}
        </h1>
        <span className={'pill dot ' + (STATUS_PILL[doc.status] ?? 'gray')}>{doc.status_label}</span>
        {doc.can.share && (
          <button type="button" className="btn sm sec" onClick={() => open('share')}>
            {L('👥 ແບ່ງປັນ{0}', doc.shares?.length ? ` (${doc.shares.length})` : '')}
          </button>
        )}
        <p className="muted">
          <span className="mono">{doc.doc_number ?? L('(ຍັງບໍ່ມີເລກທີ)')}</span>{' '}{L('· {0} · {1} · {2} · ຜູ້ສ້າງ {3}', nm(doc.document_type), nm(doc.org_unit), doc.secrecy_label, doc.creator.display_name || doc.creator.full_name)}
        </p>
      </div>
      {mine && doc.status === 'returned' && (
        <div className="note" style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <span style={{ flex: 1 }}>
            <b>{L('ເອກະສານຖືກສົ່ງກັບໃຫ້ແກ້ໄຂ')}</b>
            <br />
            {[...doc.events].reverse().find((e) => e.kind === 'return')?.text}
          </span>
          <button type="button" className="btn" onClick={() => onEdit(doc.id)}>
            {L('✎ ແກ້ໄຂ')}
          </button>
        </div>
      )}
      <Flow doc={doc} />

      <div className="dtrow">
        <div className="dtdoc">
          {doc.locked ? (
            <form className="lockbox" onSubmit={unlock}>
              <b>{L('🔑 ເອກະສານນີ້ມີລະຫັດເປີດ')}</b>
              <span className="muted">{L('ຂໍລະຫັດຈາກຜູ້ສ້າງເອກະສານ')}</span>
              <label className={'field' + (codeErr ? ' bad' : '')}>
                <span>{L('ລະຫັດເປີດເອກະສານ')}</span>
                <input value={code} maxLength={12} autoComplete="off" autoFocus onChange={(e) => (setCode(e.target.value), setCodeErr(''))} />
                <div className="ndslot">{codeErr}</div>
              </label>
              <button className="btn" disabled={!code}>
                {L('ເປີດ')}
              </button>
            </form>
          ) : (
            <ScaledA4 v={pageOf(doc, null)} />
          )}
        </div>

        <aside className="dtside">
          <div className="tabs2" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'talk'} className={tab === 'talk' ? 'on' : ''} onClick={() => setTab('talk')}>
              {L('ຄຳເຫັນ¦tab')}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
              {L('ເສັ້ນເວລາ')}
            </button>
          </div>
          {tab === 'history' ? (
            <ul className="hist">
              <li>
                <i className="edot gray" />
                <div>
                  <b>{L('ສ້າງເອກະສານ')}</b>
                  <small>
                    {doc.creator.full_name} · {fmt(doc.created_at)}
                  </small>
                </div>
              </li>
              {doc.events.map((e) => (
                <li key={e.id}>
                  <i className={'edot ' + EVENTS[e.kind][1]} />
                  <div>
                    <b>{EVENTS[e.kind][0]}</b> {e.kind === 'share' && e.target ? eventText(e.target) : e.target}
                    {e.text && <p>{e.text}</p>}
                    <small>
                      {e.user_name}
                      {e.position_title && ` · ${e.position_title}`} · {fmt(e.created_at)}
                      {e.version_label && ` · ${e.version_label}`}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <>
              {(doc.can.ask || doc.opinions.length > 0) && (
                <section className="opbox">
                  <div className="oph">
                    <b>{L('💬 ຂໍຄວາມເຫັນ')}</b>
                    {doc.can.ask && (
                      <button type="button" className="btn sm sec" onClick={() => open('ask')}>
                        {L('＋ ຂໍຄວາມເຫັນ')}
                      </button>
                    )}
                  </div>
                  {!doc.opinions.length && <p className="muted">{L('ຍັງບໍ່ໄດ້ຂໍຄວາມເຫັນຈາກໃຜ')}</p>}
                  {doc.opinions.map((o) => (
                    <div className="op" key={o.id}>
                      <b>{o.full_name}</b>{' '}
                      <span className={'pill ' + (o.answered_at ? 'ok' : 'warn')}>{o.answered_at ? L('ຕອບແລ້ວ') : L('⏳ ລໍຖ້າ')}</span>
                      <small>
                        {L('ຂໍໂດຍ {0}{1}', o.asked_by_name, o.question && ` · “${o.question}”`)}
                      </small>
                      {o.answer && <p>{o.answer}</p>}
                    </div>
                  ))}
                  {doc.can.answer && (
                    <button type="button" className="btn" style={{ width: '100%', marginTop: 8 }} onClick={() => open('answer')}>
                      {L('ໃຫ້ຄວາມເຫັນ')}
                    </button>
                  )}
                </section>
              )}
              {talk.map((e) => (
                <div className="cmt" key={e.id}>
                  <b>{e.user_name}</b> {e.kind !== 'comment' && <span className={'pill ' + EVENTS[e.kind][1]}>{EVENTS[e.kind][0]}</span>}
                  <p>{e.text}</p>
                  <small>{fmt(e.created_at)}</small>
                </div>
              ))}
              {!talk.length && <p className="muted">{L('ຍັງບໍ່ມີຄຳເຫັນ')}</p>}
              {doc.can.comment && <CommentBox onSend={(t) => run(() => api.comment(id, t))} />}
            </>
          )}
        </aside>
      </div>

      {(doc.can.decide || doc.can.reassign) && (
        <div className="decide">
          <b>{doc.can.decide ? L('✎ ການພິຈາລະນາຂອງທ່ານ') : L('🔄 ຜູ້ດູແລລະບົບ')}</b>
          {doc.can.decide && doc.locked && <span className="muted">{L('ໃສ່ລະຫັດເປີດເອກະສານກ່ອນ')}</span>}
          <span className="sp" />
          {doc.can.reassign && (
            <button type="button" className="btn sec" onClick={() => open('reassign')}>
              {L('ສົ່ງຕໍ່ໃຫ້ຜູ້ອື່ນອະນຸມັດ')}
            </button>
          )}
          {doc.can.decide && !doc.locked && (
            <>
              <button type="button" className="btn danger" onClick={() => open('reject')}>
                {L('ປະຕິເສດ (ຈົບສາຍ)')}
              </button>
              {doc.can.step_back && (
                <button type="button" className="btn sec" onClick={() => open('step_back')}>
                  {L('ສົ່ງຄືນຂັ້ນກ່ອນ')}
                </button>
              )}
              <button type="button" className="btn sec" onClick={() => open('return')}>
                {L('↩ ສົ່ງກັບແກ້ໄຂ')}
              </button>
              <button type="button" className="btn" onClick={() => open('approve')}>
                {L('✓ ອະນຸມັດ')}
              </button>
            </>
          )}
        </div>
      )}

      {ask && (
        <Modal
          title={ask.title}
          onClose={() => setDialog(null)}
          footer={
            <>
              <button type="button" className="btn sec" onClick={() => setDialog(null)}>
                {L('ຍົກເລີກ')}
              </button>
              <button
                type="button"
                className={'btn' + ask.cls}
                disabled={busy || (dialog !== 'approve' && !note.trim())}
                onClick={() =>
                  run(() =>
                    api.decide(id, { action: dialog as Decision, version_id: doc.current_version!.id, comment: note.trim() || undefined, access_code: unlocked }),
                  )
                }
              >
                {ask.ok}
              </button>
            </>
          }
        >
          <p style={{ marginTop: 0 }}>
            <b>{doc.title}</b> <span className="mono">{doc.doc_number}</span>
            <br />
            <span className="muted">{ask.help}</span>
          </p>
          <label className="field">
            <span>{ask.label}</span>
            <textarea rows={4} maxLength={2000} autoFocus value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </Modal>
      )}
      {dialog === 'share' && (
        <ShareDialog
          initial={doc.shares ?? []}
          people={people}
          secrecy={doc.secrecy}
          ok={L('✓ ບັນທຶກ')}
          busy={busy}
          onClose={() => setDialog(null)}
          onSave={(s) => run(() => api.setShares(id, s))}
        />
      )}
      {dialog === 'answer' && (
        <Modal
          title={L('ໃຫ້ຄວາມເຫັນ')}
          onClose={() => setDialog(null)}
          footer={
            <button type="button" className="btn" disabled={busy || !note.trim()} onClick={() => run(() => api.answerOpinion(id, note.trim()))}>
              {L('ສົ່ງຄວາມເຫັນ')}
            </button>
          }
        >
          <label className="field">
            <span>{L('ຄວາມເຫັນຂອງທ່ານ *')}</span>
            <textarea rows={5} maxLength={2000} autoFocus value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </Modal>
      )}
      {(dialog === 'ask' || dialog === 'reassign') && (
        <PeopleModal
          id={id}
          mode={dialog}
          busy={busy}
          toast={toast}
          onClose={() => setDialog(null)}
          onAsk={(ids, q) => run(() => api.askOpinion(id, ids, q))}
          onReassign={(pos, why) => run(() => api.reassign(id, pos, why), doc.can.decide)}
        />
      )}
    </div>
  );
}

function CommentBox({ onSend }: { onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="cbox"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (await onSend(text.trim())) setText('');
        setBusy(false);
      }}
    >
      <textarea className="inp" rows={2} maxLength={2000} placeholder={L('ຂຽນຄຳເຫັນ…')} aria-label={L('ຄຳເຫັນ')} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn sm" disabled={busy || !text.trim()}>
        {L('ສົ່ງຄຳເຫັນ')}
      </button>
    </form>
  );
}

/** Pick people to ask, or the one seat that takes over */
function PeopleModal({
  id,
  mode,
  busy,
  toast,
  onClose,
  onAsk,
  onReassign,
}: {
  id: number;
  mode: 'ask' | 'reassign';
  busy: boolean;
  toast: Toast;
  onClose: () => void;
  onAsk: (ids: number[], q: string) => void;
  onReassign: (position: number, why: string) => void;
}) {
  const [data, setData] = useState<{ seats: Candidate[]; advisers: Adviser[] } | null>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<number[]>([]);
  const [note, setNote] = useState('');
  useEffect(() => {
    api
      .approvalPeople(id)
      .then((r) => setData(r.data))
      .catch((e: ApiError) => toast(e.message, true));
  }, [id, toast]);
  const asking = mode === 'ask';
  const list = useMemo(
    () =>
      (asking
        ? (data?.advisers ?? []).map((a) => ({ id: a.user_id, name: a.full_name, sub: [a.title, a.org_unit].filter(Boolean).join(' · ') }))
        : (data?.seats ?? []).map((s) => ({
            id: s.position_id,
            name: s.holders.map((h) => h.full_name).join(', '),
            sub: `${s.title} · ${nm(s.org_unit)}`,
          }))
      ).filter((x) => hasWords(`${x.name} ${x.sub}`, q)),
    [data, asking, q],
  );
  const pick = (x: number) => setSel((s) => (asking ? (s.includes(x) ? s.filter((y) => y !== x) : [...s, x]) : [x]));
  return (
    <Modal
      title={asking ? L('ຂໍຄວາມເຫັນ') : L('ສົ່ງຕໍ່ໃຫ້ຜູ້ອື່ນອະນຸມັດ')}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || !sel.length || (!asking && !note.trim())}
            onClick={() => (asking ? onAsk(sel, note.trim()) : onReassign(sel[0], note.trim()))}
          >
            {asking ? L('ຂໍຄວາມເຫັນ{0}', sel.length ? ` (${sel.length})` : '') : L('ສົ່ງຕໍ່')}
          </button>
        </>
      }
    >
      <p className="muted" style={{ marginTop: 0 }}>
        {asking ? L('ຜູ້ທີ່ທ່ານເລືອກຈະເປີດເອກະສານນີ້ ແລະ ໃຫ້ຄວາມເຫັນໄດ້ ແຕ່ອະນຸມັດບໍ່ໄດ້.') : L('ຜູ້ທີ່ທ່ານເລືອກຈະອະນຸມັດຂັ້ນນີ້ແທນ ແລະ ທ່ານຈະບໍ່ໄດ້ອະນຸມັດຂັ້ນນີ້ອີກ.')}
      </p>
      <input className="inp" type="search" autoFocus placeholder={L('🔍 ຄົ້ນຫາ ຊື່ / ຕຳແໜ່ງ / ພະແນກ…')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="picklist">
        {!data && <p className="muted">{L('ກຳລັງໂຫຼດ…')}</p>}
        {data && !list.length && <p className="muted">{L('ບໍ່ພົບ')}</p>}
        {list.map((x) => (
          <label className="rpck" key={x.id}>
            <input type={asking ? 'checkbox' : 'radio'} name="pick" checked={sel.includes(x.id)} onChange={() => pick(x.id)} />
            <span>
              <b>{x.name}</b>
              <small>{x.sub}</small>
            </span>
          </label>
        ))}
      </div>
      <label className="field">
        <span>{asking ? L('ຄຳຖາມ (ບໍ່ບັງຄັບ)') : L('ເຫດຜົນ *')}</span>
        <textarea rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
    </Modal>
  );
}
