import { NoticeList } from '../components/NoticeList';
import { noticesOf, readAll, unreadOf, type NoticeState } from '../notices';
import { L } from '../i18n';

/** ແຈ້ງເຕືອນ: every notification; the bell shows the newest five */
export function NoticesPage({ state, onChange, onOpen }: { state: NoticeState; onChange: (s: NoticeState) => void; onOpen: () => void }) {
  return (
    <div className="page adm">
      <h1>{L('ແຈ້ງເຕືອນ')}</h1>
      <div className="rgtcard ncpage">
        <div className="ncph">
          <span className="muted">{L('ຍັງບໍ່ອ່ານ {0}', unreadOf(state))}</span>
          <button type="button" className="ncall" disabled={!unreadOf(state)} onClick={() => onChange(readAll(state))}>
            {L('ອ່ານທັງໝົດ')}
          </button>
        </div>
        <NoticeList rows={noticesOf(state)} state={state} onChange={onChange} onOpen={onOpen} />
      </div>
    </div>
  );
}
