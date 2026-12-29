import { useState, type ReactNode } from 'react';
import type { ApprovalView, DocEvent } from '../types';
import { L } from '../i18n';
import { EVENTS, fmt } from './DocTable';
import { NoteList } from './ReturnDialog';
import { initials } from './RouteEditor';

/** colours of the round initials, by user id */
export const COLORS = ['#217f71', '#c2571a', '#5b4bb7', '#1f6fb2', '#a3386c', '#4d6b2f', '#5a6470'];
const BADGE: Record<string, ReactNode> = {
  talk: <path d="M4 5h16v11H11l-5 4v-4H4z" />,
  ok: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  bad: <path d="M6 6l12 12M18 6L6 18" />,
  warn: <path d="M19 12H5M11 6l-6 6 6 6" />,
  sent: <path d="M5 12h14M13 6l6 6-6 6" />,
  gray: <path d="M12 5v14M5 12h14" />,
  out: <path d="M5 12h14" />,
};

/** "5 minutes ago"; after a week the date. The exact time is in the tooltip. */
function ago(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return L('ຕອນນີ້');
  if (min < 60) return L('{0} ນາທີກ່ອນ', min);
  if (min < 24 * 60) return L('{0} ຊົ່ວໂມງກ່ອນ', Math.floor(min / 60));
  const days = Math.floor(min / 1440);
  return days <= 7 ? L('{0} ວັນກ່ອນ', days) : fmt(iso, false);
}

/** Where a comment is written: the button sits inside the box */
export function CommentBox({ onSend, onCancel }: { onSend: (text: string) => Promise<boolean>; /** a reply: starts focused, and can be left again */ onCancel?: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className={'fdbox' + (onCancel ? ' re' : '')}
      onKeyDown={(e) => e.key === 'Escape' && onCancel?.()}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (await onSend(text.trim())) setText('');
        setBusy(false);
      }}
    >
      <textarea rows={1} autoFocus={!!onCancel} maxLength={2000} placeholder={onCancel ? L('ຂຽນຄຳຕອບ…') : L('ຂຽນຄຳເຫັນ…')} aria-label={onCancel ? L('ຕອບກັບ') : L('ຄຳເຫັນ')} value={text} onChange={(e) => setText(e.target.value)} />
      <span className="fdbtn">
        {onCancel && (
          <button type="button" className="btn sm sec" onClick={onCancel}>
            {L('ຍົກເລີກ')}
          </button>
        )}
        <button className="btn sm" disabled={busy || !text.trim()}>
          {onCancel ? L('ຕອບກັບ') : L('ສົ່ງຄຳເຫັນ')}
        </button>
      </span>
    </form>
  );
}

function Row({ who, userId, badge, at, what, children }: { who: string; userId: number; badge: string; at: string; what: ReactNode; children?: ReactNode }) {
  return (
    <li>
      <span className="fdav" style={{ background: COLORS[userId % COLORS.length] }} aria-hidden="true">
        {initials(who)}
        <i className={badge}>
          <svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
            {BADGE[badge]}
          </svg>
        </i>
      </span>
      <div className="fdt">
        <p className="fdl">
          <b>{who}</b> {what} <time dateTime={at} title={fmt(at)}>{ago(at)}</time>
        </p>
        {children}
      </div>
    </li>
  );
}

/** The answers under a comment, oldest first. An answer to an answer stays in the same thread and says whom it answers. */
export function Thread({ root, all, onReply }: { root: DocEvent; all: DocEvent[]; onReply?: (to: number, text: string) => Promise<boolean> }) {
  const [to, setTo] = useState<DocEvent | null>(null);
  const byId = new Map(all.map((e) => [e.id, e]));
  const rootOf = (e: DocEvent): number => {
    const up = e.reply_to ? byId.get(e.reply_to) : undefined;
    return up ? rootOf(up) : e.id;
  };
  const replies = all.filter((e) => e.reply_to && rootOf(e) === root.id);
  const button = (e: DocEvent) =>
    onReply &&
    e.can_reply && (
      <button type="button" className="fdre" onClick={() => setTo(e)}>
        {L('ຕອບກັບ')}
      </button>
    );
  return (
    <>
      {button(root)}
      {replies.length > 0 && (
        <ul className="fdth">
          {replies.map((e) => (
            <li key={e.id}>
              <span className="fdav" style={{ background: COLORS[e.user_id % COLORS.length] }} aria-hidden="true">
                {initials(e.user_name)}
              </span>
              <div className="fdt">
                <p className="fdl">
                  <b>{e.user_name}</b>
                  {e.reply_to !== root.id && <> {L('ຕອບ {0}', byId.get(e.reply_to!)?.user_name ?? '')}</>} <time dateTime={e.created_at} title={fmt(e.created_at)}>{ago(e.created_at)}</time>
                </p>
                <div className="fdb" data-note={e.id}>
                  <p>{e.text}</p>
                </div>
                {button(e)}
              </div>
            </li>
          ))}
        </ul>
      )}
      {to && onReply && (
        <div className="fdto">
          <small>{L('ຕອບ {0}', to.user_name)}</small>
          <CommentBox
            key={to.id}
            onCancel={() => setTo(null)}
            onSend={async (text) => {
              const ok = await onReply(to.id, text);
              if (ok) setTo(null);
              return ok;
            }}
          />
        </div>
      )}
    </>
  );
}

const DECISIONS = ['approve', 'reject', 'return', 'step_back'];

/**
 * The comments that go with a version. The server decides who sees what (edoc-api comment-rules.ts);
 * submitting, asking and sharing are in the history only.
 */
export function talkOf(doc: ApprovalView, versionId?: number) {
  const all = doc.events.filter((e) => versionId !== undefined && e.on.includes(versionId));
  const notes = all.filter((e) => e.kind === 'comment' || e.kind === 'opinion');
  const decisions = all.filter((e) => DECISIONS.includes(e.kind) && (e.text || e.comment_ids?.length));
  const answered = new Set(notes.map((e) => e.reply_to));
  const picked = new Set(decisions.flatMap((e) => e.comment_ids ?? []));
  // a comment that was sent back stands in that card already, unless there is a conversation under it
  const cards = [...decisions, ...notes.filter((e) => !(picked.has(e.id) && !e.reply_to && !answered.has(e.id)))].sort((a, b) => a.id - b.id);
  return { notes, cards };
}

/** Comments, newest first */
export function CommentFeed({ notes, cards, found, stale, picks, onQuote, onReply }: ReturnType<typeof talkOf> & {
  /** comments whose words are in the text on screen */
  found: number[];
  /** say so when the words are gone */
  stale: boolean;
  picks: (e: DocEvent) => DocEvent[];
  onQuote: (id: number) => void;
  /** left out on an earlier version */
  onReply?: (to: number, text: string) => Promise<boolean>;
}) {
  const here = new Set(notes.map((e) => e.id));
  // a reply whose conversation is not for this person stands on its own
  const roots = cards.filter((e) => !e.reply_to || !here.has(e.reply_to)).reverse();
  if (!roots.length) return <p className="muted">{L('ຍັງບໍ່ມີຄຳເຫັນ')}</p>;
  return (
    <ol className="feed">
      {roots.map((e) => {
        const sent = picks(e);
        const note = e.kind === 'comment';
        return (
          <Row
            key={e.id}
            who={e.user_name}
            userId={e.user_id}
            badge={note ? 'talk' : EVENTS[e.kind][1]}
            at={e.created_at}
            what={note ? L('ໃສ່ຄຳເຫັນ') : <span className={'pill ' + EVENTS[e.kind][1]}>{EVENTS[e.kind][0]}</span>}
          >
            <div className="fdb" data-note={e.id}>
              {e.quote &&
                (found.includes(e.id) ? (
                  <button type="button" className="hlq" title={L('ໄປຫາຂໍ້ຄວາມໃນເອກະສານ')} onClick={() => onQuote(e.id)}>
                    “{e.quote}”
                  </button>
                ) : (
                  <div className="hlq">“{e.quote}”</div>
                ))}
              {e.text && <p>{e.text}</p>}
              <NoteList notes={sent} by={e.user_id} />
              {e.quote && stale && !found.includes(e.id) && <p className="hlgone">{L('⚠ ຂໍ້ຄວາມນີ້ບໍ່ມີໃນເວີຊັນທີ່ເປີດຢູ່ແລ້ວ')}</p>}
            </div>
            {note && <Thread root={e} all={notes} onReply={onReply} />}
          </Row>
        );
      })}
    </ol>
  );
}
