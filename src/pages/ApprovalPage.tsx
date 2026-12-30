import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { BackButton } from '../components/BackButton';
import { ScaledA4 } from '../components/A4Page';
import { DocHeader } from '../components/DocHeader';
import { FullDoc } from '../components/FullDoc';
import { BumpTabs } from '../components/BumpTabs';
import { DocNotes } from '../components/DocNotes';
import { AskedPeople } from '../components/AskedPeople';
import { CommentBox, CommentFeed, talkOf } from '../components/CommentFeed';
import { NoteList, ReturnDialog } from '../components/ReturnDialog';
import { SideColumn } from '../components/SideColumn';
import { SideResizer, useSideWidth } from '../components/SideResizer';
import { VersionBar } from '../components/VersionBar';
import { FilterButton, hasWords, Modal, type FilterValue } from '../components/AdminUi';
import { EVENTS, fmt } from '../components/DocTable';
import { ViewerWatermark } from '../components/Watermark';
import { initials, LEVEL_ROLE } from '../components/RouteEditor';
import { ShareDialog } from '../components/ShareEditor';
import type { Adviser, ApprovalView, Candidate, Decision, DocEvent, NoteAnchor, RouteSeat, SharePerson, UnitRef, VersionText } from '../types';
import { pageOf } from './MyDocuments';
import { L, allNames, eventText, nm } from '../i18n';
import { markDiff } from '../diff';

type Toast = (m: string, bad?: boolean) => void;
type Dialog = Decision | 'reassign' | 'ask' | 'share' | null;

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
const ICON = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const nameOf = (s: RouteSeat) => s.acted_by ?? (s.holders.map((h) => h.display_name || h.full_name).join(', ') || L('ບໍ່ມີຜູ້ຮັບຜິດຊອບ'));

/** Where the document is now (prototype flowTop) */
function Flow({ doc }: { doc: ApprovalView }) {
  // sent back: it is with its creator until it is sent again
  const returned = doc.status === 'returned' ? [...doc.events].reverse().find((e) => e.kind === 'return') : undefined;
  return (
    <ol className="flow">
      {doc.status === 'returned' && (
        <li className="current">
          <span className="n">
            <svg {...ICON}>
              <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
            </svg>
          </span>
          <span className="who">
            <b>{doc.creator.display_name || doc.creator.full_name}</b>
            <small>{L('ຜູ້ສ້າງເອກະສານ')}</small>
          </span>
          <span className="pill warn">{L('✎ ກຳລັງແກ້ໄຂ')}</span>
          {returned && <small>{L('ສົ່ງກັບເມື່ອ {0}', fmt(returned.created_at))}</small>}
        </li>
      )}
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

/** Bring it into view and let it light up for a moment */
function flash(els?: NodeListOf<Element> | null) {
  if (!els?.length) return;
  els[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
  els.forEach((x) => {
    x.classList.remove('flash');
    void (x as HTMLElement).offsetWidth; // start the animation again
    x.classList.add('flash');
    setTimeout(() => x.classList.remove('flash'), 1700);
  });
}

/** While comparing: the comments of a version, under its page (prototype cmpNotes) */
function CompareTalk({ label, count, children }: { label?: string; count: number; children: React.ReactNode }) {
  return (
    <section className="dtpanel cmpnl">
      <div className="oph">
        <b>
          {L('ຄຳເຫັນ')} · {label}
        </b>
        <span className="pill gray">{count}</span>
      </div>
      {children}
    </section>
  );
}

/** One document in the approval chain (prototype v3detail) */
export function ApprovalPage({
  id,
  people,
  units,
  viewer,
  onShow,
  onBack,
  onChanged,
  onEdit,
  meId,
  toast,
}: {
  id: number;
  /** who the creator can share with */
  people: SharePerson[];
  units: UnitRef[];
  /** name for the watermark */
  viewer: string;
  /** the page of linked documents */
  onShow: (view: 'link', id: number) => void;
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
  const side = useSideWidth();
  const list = useRef<HTMLDivElement>(null);
  const docBox = useRef<HTMLDivElement>(null);
  /** comments whose words are on the page now */
  const [found, setFound] = useState<number[]>([]);
  /** watermark shown or hidden: remembered in this browser for each person, for every document */
  const markKey = `edoc.watermark.off.${meId}`;
  const [mark, setMark] = useState(() => localStorage.getItem(markKey) !== '1');
  useEffect(() => localStorage.setItem(markKey, mark ? '0' : '1'), [markKey, mark]);
  const [full, setFull] = useState(false);
  /** an earlier version chosen in the version bar; null = the current one */
  const [old, setOld] = useState<VersionText | null>(null);
  const [unlocked, setUnlocked] = useState<string>();
  /** the version beside it while comparing (prototype cmpPanel) */
  const [cmp, setCmp] = useState<VersionText | null>(null);
  const cmpBox = useRef<HTMLDivElement>(null);
  /** the same two pages on the whole screen */
  const fullLeft = useRef<HTMLDivElement>(null);
  const fullRight = useRef<HTMLDivElement>(null);
  /** how wide the page on the left was just before comparing began or ended */
  const wasWide = useRef(0);
  const comparing = !!cmp;
  // the page glides to its new size; the second one comes out from behind it, or the comments come back
  useLayoutEffect(() => {
    const left = docBox.current;
    const from = wasWide.current;
    wasWide.current = 0;
    if (!left || !from) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stacked = !window.matchMedia('(min-width: 1101px)').matches;
    const beside = left.closest('.dtrow')?.querySelector(comparing ? '.cmpp' : '.dtstick');
    // in one column the second page stands below the first, out of sight
    if (stacked && comparing) beside?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    if (still) return;
    const glide = { duration: 480, easing: 'cubic-bezier(.22, .8, .25, 1)' };
    const moves = [beside?.animate([{ opacity: 0, transform: stacked ? 'translateY(40px)' : `translateX(${comparing ? '-55%' : '24px'})` }, { opacity: 1, transform: 'none' }], glide)];
    if (left.offsetWidth !== from) moves.push(left.animate([{ transform: `scale(${from / left.offsetWidth})` }, { transform: 'none' }], glide));
    return () => moves.forEach((m) => m?.cancel());
  }, [comparing]);
  const [cmpFound, setCmpFound] = useState<number[]>([]);
  const [differs, setDiffers] = useState(true);
  // after every render: another version or the comment marks may have put fresh text on a page
  useLayoutEffect(() => {
    if (!cmp || !docBox.current || !cmpBox.current) return;
    const left = old?.id ?? doc?.current_version?.id ?? 0;
    const colour = (l: HTMLElement, r: HTMLElement) => (cmp.id < left ? markDiff(r, l) : markDiff(l, r));
    setDiffers(colour(docBox.current, cmpBox.current));
    if (fullLeft.current && fullRight.current) colour(fullLeft.current, fullRight.current);
  });
  const [tab, setTab] = useState<'talk' | 'history'>('talk');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  /** linked to another document, or another one to it; the link button is off until this is known */
  const [linked, setLinked] = useState(false);
  useEffect(() => {
    let alive = true;
    setLinked(false);
    api
      .links(id)
      .then(({ data }) => alive && setLinked(data.out.length + data.in.length > 0))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);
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

  const back = <BackButton label={L('ກັບ')} onClick={onBack} />;
  if (failed || !doc)
    return (
      <div className="page adm">
        {back}
        <div className={failed ? 'note bad' : 'dempty'} style={{ marginTop: 12 }}>
          {failed || L('ກຳລັງໂຫຼດ…')}
        </div>
      </div>
    );

  /** asked for an opinion, and not the one deciding now */
  const asked = !doc.can.ask && doc.opinions.some((o) => o.user_id === meId);
  const talk = talkOf(doc, old?.id ?? doc.current_version?.id);
  const cmpTalk = cmp && talkOf(doc, cmp.id);
  const picks = (e: DocEvent) => (e.comment_ids ?? []).map((x) => doc.events.find((n) => n.id === x)).filter((n) => !!n);
  const back2 = dialog === 'return' || dialog === 'step_back' ? dialog : null;
  const ask = dialog && dialog in ASK && !back2 ? ASK[dialog as Decision] : null;
  const mine = doc.creator.id === meId;
  /** in the ສົ່ງກັບແກ້ໄຂ window: saves a comment without leaving it */
  async function addNote(t: string, on?: { quote: string; anchors: NoteAnchor[] }) {
    try {
      const { data } = await api.comment(id, t, on);
      await load(unlocked);
      return data.comment_id;
    } catch (e) {
      toast((e as ApiError).message, true);
      return null;
    }
  }
  const sendComment = async (t: string, on?: { quote: string; anchors: NoteAnchor[] }) => {
    const ok = await run(() => api.comment(id, t, on));
    // the new comment is the first one in the list, under the opinions
    if (ok) requestAnimationFrame(() => list.current?.querySelector('.feed')?.scrollIntoView({ block: 'nearest' }));
    return ok;
  };
  const sendReply = (reply_to: number, t: string) => run(() => api.comment(id, t, { reply_to }));
  // earlier texts are only for the people involved; the others see the version that counts now
  const versions = (doc.versions ?? []).filter((v) => doc.access === 'full' || v.id === doc.current_version?.id);
  const now = pageOf(doc, null);
  // nobody had signed the earlier text as it is signed now
  const pageFor = (v: VersionText | null) =>
    v && v.id !== doc.current_version?.id ? { ...now, title: v.title, bodyHtml: v.content, signers: now.signers.map((s) => ({ ...s, signed: undefined })) } : now;
  const page = pageFor(old);
  // the approved document is a clean copy, without marks (prototype hlFinal)
  const clean = doc.status === 'approved' || doc.status === 'archived';
  const notes = clean ? [] : talk.notes;
  const canMark = doc.can.mark && !clean && !old;
  /** from a mark to its card */
  function flashCard(note: number) {
    setTab('talk');
    requestAnimationFrame(() => flash(list.current?.querySelectorAll(`[data-note="${note}"]`)));
  }
  const paper = (
    <div className="wmwrap">
      <ScaledA4 v={page} whole />
      {mark && <ViewerWatermark viewer={viewer} />}
    </div>
  );
  const sheet = (
    <DocNotes notes={notes} canAdd={canMark} onAdd={(t, quote, anchors) => sendComment(t, { quote, anchors })} onFound={setFound} onRead={flashCard}>
      {paper}
    </DocNotes>
  );
  const wmLabel = mark ? L('ເຊື່ອງລາຍນ້ຳ') : L('ສະແດງລາຍນ້ຳ');
  const wmButton = (
    <button type="button" className={'btn sm sec' + (mark ? ' on' : '')} onClick={() => setMark(!mark)} title={wmLabel} aria-label={wmLabel}>
      <svg {...ICON}>
        <path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z" />
        {!mark && <path d="M4 4l16 16" />}
      </svg>
    </button>
  );
  const currentId = doc.current_version?.id ?? 0;
  const shownId = old?.id ?? currentId;
  async function texts() {
    try {
      const { data } = await api.versions(id, unlocked);
      if (data.versions.length) return data.versions;
      toast(L('ໃສ່ລະຫັດເປີດເອກະສານກ່ອນ'), true);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
    return [];
  }
  /** the version on the left; the one on the right changes places with it when it is the same */
  async function showVersion(vid: number) {
    if (vid === currentId) {
      if (cmp?.id === vid) setCmp(old);
      return setOld(null);
    }
    const all = await texts();
    const v = all.find((x) => x.id === vid);
    if (!v) return;
    if (cmp?.id === vid) setCmp(all.find((x) => x.id === shownId) ?? null);
    setOld(v);
  }
  function endCompare() {
    wasWide.current = docBox.current?.offsetWidth ?? 0;
    setCmp(null);
  }
  async function compareWith(vid?: number) {
    // at first: the version before the one that is open, or the one after the very first
    const at = versions.findIndex((v) => v.id === shownId);
    const want = vid ?? (versions[at + 1] ?? versions[at - 1])?.id;
    const v = (await texts()).find((x) => x.id === want);
    if (!v) return;
    if (!cmp) wasWide.current = docBox.current?.offsetWidth ?? 0;
    setCmp(v);
  }
  const cmpSelect = cmp && (
    <select value={cmp.id} onChange={(e) => void compareWith(Number(e.target.value))} aria-label={L('ປຽບທຽບກັບ')}>
      {versions.map((v) => (
        <option key={v.id} value={v.id} disabled={v.id === shownId}>
          {v.version_label} · {fmt(v.created_at, false)}
          {v.id === shownId && ` ${L('(ເປີດຢູ່ເບື້ອງຊ້າຍ)')}`}
        </option>
      ))}
    </select>
  );
  const cmpSheet = cmp && cmpTalk && (
    <DocNotes notes={clean ? [] : cmpTalk.notes} canAdd={false} onAdd={async () => false} onFound={setCmpFound}>
      <div className="wmwrap">
        <ScaledA4 v={pageFor(cmp)} whole />
        {mark && <ViewerWatermark viewer={viewer} />}
      </div>
    </DocNotes>
  );
  const cmpLabel = cmp ? L('✕ ປິດການປຽບທຽບ') : L('ປຽບທຽບເວີຊັນ');
  /** starts and ends the comparison; to end it, ✕ on the page, but not in the full screen, where ✕ closes that */
  const compareButton = (x = false) => (
    <button type="button" className={'btn sm sec' + (cmp ? ' on' : '')} onClick={() => (cmp ? endCompare() : void compareWith())} title={cmpLabel} aria-label={cmpLabel}>
      <svg {...ICON}>
        <path d={x && cmp ? 'M6 6l12 12M18 6L6 18' : 'M12 3v18M4 6h5v12H4zM15 6h5v12h-5z'} />
      </svg>
    </button>
  );
  const open = (d: Dialog) => {
    if (cmp?.id === currentId) setCmp(old);
    setOld(null); // decisions are about the current version, so show that one
    setNote('');
    setDialog(d);
  };

  const verdict = (doc.can.decide || doc.can.reassign) && (
    <div className="decide">
      <b>{doc.can.decide ? L('✎ ການພິຈາລະນາຂອງທ່ານ') : L('🔄 ຜູ້ດູແລລະບົບ')}</b>
      {doc.acting && <span className="pill warn">{L('ໃນນາມຜູ້ຮັກສາການແທນ')}</span>}
      {doc.can.decide && doc.locked && <span className="muted">{L('ໃສ່ລະຫັດເປີດເອກະສານກ່ອນ')}</span>}
      <span className="sp" />
      {/* hidden from approvers for now; the administrator keeps it for documents that are stuck */}
      {doc.can.reassign && !doc.can.decide && (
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
  );

  return (
    <div className="page adm">
      <DocHeader
        back={back}
        title={(doc.is_urgent ? '⚡ ' : '') + doc.title}
        details={
          <>
            <span className="mono">{doc.doc_number ?? L('(ຍັງບໍ່ມີເລກທີ)')}</span>{' '}
            {L('· {0} · {1} · {2} · ຜູ້ສ້າງ {3}', nm(doc.document_type), nm(doc.org_unit), doc.secrecy_label, doc.creator.display_name || doc.creator.full_name)}
          </>
        }
      >
        {doc.can.share && (
          <button type="button" className="dhshare" onClick={() => open('share')} title={L('ແບ່ງປັນ')} aria-label={L('ແບ່ງປັນ') + (doc.shares?.length ? ` (${doc.shares.length})` : '')}>
            <svg {...ICON}>
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <path d="m8.6 10.6 6.8-4M8.6 13.4l6.8 4" />
            </svg>
            {!!doc.shares?.length && <span className="nbadge">{doc.shares.length}</span>}
          </button>
        )}
      </DocHeader>
      {/* a direct child of .page, so it stays in the corner of the screen */}
      {mine && doc.status === 'returned' && (
        <button type="button" className="btn ndfab" onClick={() => onEdit(doc.id)}>
          <span>{L('ແກ້ໄຂ')}</span>
          <i className="ndfabi" aria-hidden="true">
            <svg {...ICON}>
              <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
            </svg>
          </i>
        </button>
      )}
      {full && !doc.locked && (
        <FullDoc
          title={doc.title}
          wide={!!cmp}
          tools={
            <>
              {versions.length > 1 && compareButton()}
              {wmButton}
            </>
          }
          onClose={() => setFull(false)}
        >
          {cmp ? (
            <div className="fullcmp cmpon">
              <section>
                <div className="fullch">
                  <VersionBar versions={versions} currentId={currentId} shownId={shownId} onShow={showVersion} />
                </div>
                <div ref={fullLeft}>{sheet}</div>
              </section>
              <section>
                <div className="fullch">
                  <div className="verb">
                    <b>{L('ປຽບທຽບກັບ')}</b>
                    {cmpSelect}
                    {!differs && <span className="muted">{L('ເນື້ອໃນຄືກັນ')}</span>}
                  </div>
                </div>
                <div ref={fullRight}>{cmpSheet}</div>
              </section>
            </div>
          ) : (
            sheet
          )}
        </FullDoc>
      )}
      <Flow doc={doc} />
      <DeliveryBox key={doc.delivery.recipients.map((r) => r.id).join()} doc={doc} units={units} busy={busy} run={run} />

      <div className={'dtrow' + (cmp ? ' cmpon' : '')} style={side.style}>
        <div className="dtmain">
          {doc.current_version && (
            <VersionBar versions={versions} currentId={doc.current_version.id} shownId={old?.id ?? doc.current_version.id} onShow={showVersion}>
              <button
                type="button"
                className="btn sm sec lkb"
                disabled={!linked}
                onClick={() => onShow('link', doc.id)}
                title={linked ? L('ເອກະສານເຊື່ອມໂຍງ') : undefined}
                aria-label={L('ເອກະສານເຊື່ອມໂຍງ')}
              >
                <svg {...ICON}>
                  <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
                  <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
                </svg>
              </button>
              {!doc.locked && (
                <>
                  {wmButton}
                  <button
                    type="button"
                    className="btn sm sec"
                    onClick={() => setFull(true)}
                    title={L('ເບິ່ງເຕັມຈໍ')}
                    aria-label={L('ເບິ່ງເຕັມຈໍ')}
                  >
                    <svg {...ICON}>
                      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                    </svg>
                  </button>
                </>
              )}
              {versions.length > 1 && !doc.locked && compareButton(true)}
            </VersionBar>
          )}
          <div className="dtdoc" ref={docBox}>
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
              sheet
            )}
          </div>
          {cmp && (
            <CompareTalk label={versions.find((v) => v.id === shownId)?.version_label} count={talk.cards.length}>
              <CommentFeed {...talk} found={found} stale={!clean} picks={picks} onReply={old ? undefined : sendReply} onQuote={(n) => flash(docBox.current?.querySelectorAll(`mark.hl[data-n="${n}"]`))} />
            </CompareTalk>
          )}
        </div>

        {cmp && cmpTalk ? (
          <aside className="dtside">
            <div className="cmpp">
              <div className="verb">
                <b>{L('ປຽບທຽບກັບ')}</b>
                {cmpSelect}
              </div>
              {!differs && <p className="muted">{L('ເນື້ອໃນຄືກັນ')}</p>}
              <div className="dtdoc" ref={cmpBox}>
                {cmpSheet}
              </div>
              <CompareTalk label={cmp.version_label} count={cmpTalk.cards.length}>
                <CommentFeed {...cmpTalk} found={cmpFound} stale={!clean} picks={picks} onReply={cmp.id === currentId ? sendReply : undefined} onQuote={(n) => flash(cmpBox.current?.querySelectorAll(`mark.hl[data-n="${n}"]`))} />
              </CompareTalk>
            </div>
            {verdict && <div className="dtfoot">{verdict}</div>}
          </aside>
        ) : (
          <>
            <SideResizer {...side} />
            <SideColumn foot={verdict}>
              <BumpTabs
                value={tab}
                onChange={setTab}
                tabs={[
                  { id: 'talk', label: L('ຄຳເຫັນ¦tab'), count: talk.cards.length, icon: <path d="M21 11.5a8.4 8.4 0 0 1-9 8.3 9 9 0 0 1-3.8-.8L3 20.5l1.5-4.7A8.3 8.3 0 1 1 21 11.5z" /> },
                  {
                    id: 'history',
                    label: L('ເສັ້ນເວລາ'),
                    icon: (
                      <>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3.5 2" />
                      </>
                    ),
                  },
                ]}
              />
              <div className="dtpanel">
                {tab === 'talk' && doc.can.comment && !old && <CommentBox onSend={sendComment} />}
                {/* only this part scrolls: the tabs and the comment box stay in reach */}
                <div className="dtscroll" ref={list}>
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
                            <NoteList notes={picks(e)} />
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
                      {/* someone who was asked just comments below; they only need to see the question, if there is one */}
                      {asked &&
                        doc.opinions
                          .filter((o) => o.user_id === meId && o.question && !o.answered_at)
                          .map((o) => (
                            <div className="cmt" key={'q' + o.id}>
                              <b>{o.asked_by_name}</b>
                              <p>{o.question}</p>
                            </div>
                          ))}
                      {!asked && (doc.can.ask || doc.opinions.length > 0) && (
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
                          {doc.opinions.length > 0 && <AskedPeople opinions={doc.opinions} busy={busy} onRemove={(u) => run(() => api.removeAsked(id, u))} />}
                        </section>
                      )}
                      <CommentFeed
                        {...talk}
                        found={found}
                        stale={!clean}
                        picks={picks}
                        onReply={old ? undefined : sendReply}
                        onQuote={(n) => flash(docBox.current?.querySelectorAll(`mark.hl[data-n="${n}"]`))}
                      />
                    </>
                  )}
                </div>
              </div>
            </SideColumn>
          </>
        )}
      </div>

      {back2 && (
        <ReturnDialog
          title={ASK[back2].ok}
          sub={`${doc.doc_number ?? ''} · ${doc.title}`}
          help={ASK[back2].help}
          sheet={paper}
          notes={talk.notes.filter((e) => e.kind === 'comment' && !e.reply_to)}
          busy={busy}
          toast={toast}
          onAdd={addNote}
          onSend={(comment_ids) => run(() => api.decide(id, { action: back2, version_id: doc.current_version!.id, comment_ids, access_code: unlocked }))}
          onClose={() => setDialog(null)}
        />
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
          docTitle={doc.title}
          owner={{ user_id: doc.creator.id, name: doc.creator.display_name || doc.creator.full_name || '', seat: [doc.created_position?.title, nm(doc.org_unit)].filter(Boolean).join(' · ') }}
          initial={doc.shares ?? []}
          people={people}
          ok={L('✓ ບັນທຶກ')}
          busy={busy}
          onClose={() => setDialog(null)}
          onSave={(s) => run(() => api.setShares(id, s))}
        />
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

/** ການສົ່ງເອກະສານ · ສົ່ງພາຍໃນ: creator chooses, secretariat sends, departments confirm (prototype sdSend / sdAck) */
function DeliveryBox({ doc, units, busy, run }: { doc: ApprovalView; units: UnitRef[]; busy: boolean; run: (job: () => Promise<{ message: string }>) => Promise<boolean> }) {
  const d = doc.delivery;
  const [pick, setPick] = useState<number[] | null>(null);
  if (!d.recipients.length && !d.can_choose) return null;
  const sent = d.recipients.some((r) => r.sent_at);
  const got = d.recipients.filter((r) => r.acknowledged_at).length;
  return (
    <section className="dbcard delivery">
      <div className="oph">
        <h3 style={{ margin: 0 }}>{L('📮 ການສົ່ງເອກະສານ · ສົ່ງພາຍໃນ')}</h3>
        {d.recipients.length > 0 && (
          <span className={'pill ' + (got === d.recipients.length ? 'ok' : 'warn')}>
            {!sent ? L('ລໍຖ້າກອງເລຂາສົ່ງ') : got === d.recipients.length ? L('ຮັບຄົບແລ້ວ') : L('ຮັບຊາບ {0}/{1}', got, d.recipients.length)}
          </span>
        )}
        <span className="sp" />
        {d.can_choose && !pick && (
          <button type="button" className="btn sm sec" onClick={() => setPick(d.recipients.map((r) => r.org_unit.id))}>
            {d.recipients.length ? L('✎ ປ່ຽນພະແນກຮັບ') : L('＋ ເລືອກພະແນກຮັບ')}
          </button>
        )}
        {d.can_send && (
          <button type="button" className="btn" disabled={busy} onClick={() => run(() => api.sendDocument(doc.id))}>
            {L('➤ ສົ່ງໄປ {0} ພະແນກ', d.recipients.length)}
          </button>
        )}
      </div>
      {pick ? (
        <>
          <div className="ckrow">
            {units.map((u) => (
              <label className="rpck" key={u.id}>
                <input type="checkbox" checked={pick.includes(u.id)} onChange={() => setPick(pick.includes(u.id) ? pick.filter((x) => x !== u.id) : [...pick, u.id])} />
                <span>{nm(u)}</span>
              </label>
            ))}
          </div>
          <div className="ltbtns">
            <button type="button" className="btn" disabled={busy} onClick={async () => (await run(() => api.setRecipients(doc.id, pick))) && setPick(null)}>
              {L('💾 ບັນທຶກ')}
            </button>
            <button type="button" className="btn sec" onClick={() => setPick(null)}>
              {L('ຍົກເລີກ')}
            </button>
          </div>
        </>
      ) : d.recipients.length ? (
        d.recipients.map((r) => (
          <div className="ltline" key={r.id}>
            <span className={'pill ' + (r.acknowledged_at ? 'ok' : r.sent_at ? 'warn' : 'gray')}>{r.acknowledged_at ? L('ຮັບຊາບແລ້ວ') : r.sent_at ? L('ລໍຖ້າຮັບຊາບ') : L('ຍັງບໍ່ໄດ້ສົ່ງ')}</span> <b>{nm(r.org_unit)}</b>
            {r.acknowledged_at && ` · ${r.acknowledged_name} · ${fmt(r.acknowledged_at)}`}
            {r.can_ack && (
              <button type="button" className="btn sm" disabled={busy} onClick={() => run(() => api.ackDocument(doc.id, r.id))}>
                {L('✓ ຢືນຢັນຮັບຊາບ')}
              </button>
            )}
          </div>
        ))
      ) : (
        <p className="muted" style={{ margin: '6px 0 0' }}>
          {L('ເລືອກພະແນກທີ່ຕ້ອງຮັບເອກະສານນີ້ ແລ້ວກອງເລຂາຈະເປັນຜູ້ສົ່ງ.')}
        </p>
      )}
    </section>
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
  const [filter, setFilter] = useState<FilterValue>({});
  useEffect(() => {
    api
      .approvalPeople(id)
      .then((r) => setData(r.data))
      .catch((e: ApiError) => toast(e.message, true));
  }, [id, toast]);
  const asking = mode === 'ask';
  const people = useMemo(
    () =>
      (asking
        ? (data?.advisers ?? []).map((a) => ({
            id: a.user_id,
            name: a.display_name || a.full_name,
            title: a.title ?? '',
            dept: a.org_unit ?? L('ບໍ່ມີພະແນກ'),
            level: a.level ?? 9,
            text: allNames(a, 'full_name', 'display_name', 'title', 'org_unit'),
          }))
        : (data?.seats ?? []).map((s) => ({
            id: s.position_id,
            name: s.holders.map((h) => h.display_name || h.full_name).join(', '),
            title: s.title,
            dept: nm(s.org_unit),
            level: s.level,
            text: [allNames(s, 'title'), s.org_unit.name_lo, s.org_unit.name_en, ...s.holders.map((h) => allNames(h, 'full_name', 'display_name'))].join(' '),
          }))
      )
        .map((x) => ({ ...x, role: LEVEL_ROLE[x.level] ?? '' }))
        .sort((a, b) => a.level - b.level),
    [data, asking],
  );
  type Person = (typeof people)[number];
  const found = people.filter((x) => hasWords(x.text, q));
  const passes = (x: Person, skip?: string) => (['dept', 'role'] as const).every((k) => k === skip || !filter[k]?.length || filter[k].includes(x[k]));
  const list = found.filter((x) => passes(x));
  const options = (k: 'dept' | 'role') =>
    [...new Set(people.map((x) => x[k]).filter(Boolean))].map((v) => ({ value: v, label: v, count: found.filter((x) => passes(x, k) && x[k] === v).length }));
  const groups = new Map<string, Person[]>();
  list.forEach((x) => groups.set(x.dept, [...(groups.get(x.dept) ?? []), x]));
  const pick = (x: number) => setSel((s) => (asking ? (s.includes(x) ? s.filter((y) => y !== x) : [...s, x]) : [x]));
  return (
    <Modal
      title={asking ? L('ຂໍຄວາມເຫັນ') : L('ສົ່ງຕໍ່ໃຫ້ຜູ້ອື່ນອະນຸມັດ')}
      shield={false}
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
      {/* the people list of ແກ້ໄຂຜູ້ອະນຸມັດ, with a tick for each */}
      <div className="xr2s">
        <label className="xrl">
          <span aria-hidden="true">🔍</span>
          <input
            type="search"
            autoFocus
            autoComplete="off"
            placeholder={L('ຄົ້ນຫາ ຊື່ / ຕຳແໜ່ງ / ພະແນກ…')}
            aria-label={L('ຄົ້ນຫາຄົນ')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <FilterButton
          value={filter}
          onChange={setFilter}
          resultLabel={L('ສະແດງ {0} ຄົນ', list.length)}
          sections={[
            { key: 'dept', label: L('ພະແນກ'), options: options('dept') },
            { key: 'role', label: L('ບົດບາດ'), options: options('role') },
          ]}
        />
      </div>
      <div className="xrlist shlist" role="group" aria-label={L('ຜູ້ທີ່ເລືອກໄດ້')}>
        {!data && <div className="xrnone muted">{L('ກຳລັງໂຫຼດ…')}</div>}
        {data && !list.length && <div className="xrnone muted">{L('ບໍ່ພົບ')}</div>}
        {[...groups].map(([dept, members]) => (
          <div key={dept}>
            <div className="xrgh">{dept}</div>
            {members.map((x) => (
              <label key={x.id} className={'xropt' + (sel.includes(x.id) ? ' on' : '')}>
                <input type={asking ? 'checkbox' : 'radio'} name="pick" checked={sel.includes(x.id)} onChange={() => pick(x.id)} />
                <span className="av" aria-hidden="true">
                  {initials(x.name)}
                </span>
                <span className="t">
                  <b>{x.name}</b>
                  <span>{x.title}</span>
                </span>
                {x.role && <span className="pill dot info">{x.role}</span>}
              </label>
            ))}
          </div>
        ))}
      </div>
      <label className="field">
        <span>{asking ? L('ຄຳຖາມ (ບໍ່ບັງຄັບ)') : L('ເຫດຜົນ *')}</span>
        <textarea rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
    </Modal>
  );
}
