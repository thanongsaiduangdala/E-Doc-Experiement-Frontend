import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, auth } from './api';
import logo from './assets/apb-logo.png';
import { CreateDocument } from './pages/CreateDocument';
import { MyDocuments } from './pages/MyDocuments';
import { AllDocsPage } from './pages/AllDocsPage';
import { ApprovalPage } from './pages/ApprovalPage';
import { DashboardPage } from './pages/DashboardPage';
import { InboxPage } from './pages/InboxPage';
import { FormsPage } from './pages/FormsPage';
import { RolesPage } from './pages/RolesPage';
import { UsersPage } from './pages/UsersPage';
import type { Counts, CreateOptions, DocumentView, Me } from './types';

type View = 'dash' | 'docs' | 'inbox' | 'all' | 'forms' | 'roles' | 'users';
const VIEWS: View[] = ['dash', 'docs', 'inbox', 'all', 'forms', 'roles', 'users'];

/** The page lives in the address (#inbox, #inbox/12), so Back, Refresh and links work */
function readHash(): { view: View; doc: number | null } {
  const [v, id] = location.hash.slice(1).split('/');
  return { view: VIEWS.find((x) => x === v) ?? 'docs', doc: Number(id) || null };
}
const go = (view: View, doc?: number) => {
  location.hash = doc ? `${view}/${doc}` : view;
};

const ICONS = {
  dash: 'M3 4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM13 4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1zM13 11a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1zM3 14a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  flow: 'M4 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M4 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0M16 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 7v10M6 12h10',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
};
const Icon = ({ d }: { d: string }) => (
  <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Demo users created by the API seed (SEED_DEMO=true, password DEMO_PASSWORD, default Apb@2026) */
const DEMO_USERS = [
  ['nok.v@example.com', 'Nok Vongsa · IT Officer (Maker)'],
  ['somchai.k@example.com', 'Somchai Keomany · Head of IT (Approver)'],
  ['khamphou.s@example.com', 'Khamphou Sisouk · CEO (Approver, any department)'],
  ['admin@apb.la', 'Admin (no seat)'],
];

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('nok.v@example.com');
  const [password, setPassword] = useState('Apb@2026');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const { data } = await api.login(email, password);
      auth.token = data.accessToken;
      onDone();
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login">
      <form className="box" onSubmit={submit}>
        <img src={logo} alt="APB" width={46} />
        <h2>APB E-Doc · ເຂົ້າສູ່ລະບົບ</h2>
        <p className="muted" style={{ margin: '0 0 14px', fontSize: 13 }}>
          Demo ໜ້າສ້າງເອກະສານ ເຊື່ອມກັບ edoc-api
        </p>
        <label className="field">
          <span>ອີເມວ</span>
          <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </label>
        <label className="field" style={{ marginTop: 10 }}>
          <span>ລະຫັດຜ່ານ</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {err && (
          <div className="note bad" style={{ marginTop: 12, fontSize: 13 }}>
            {err}
          </div>
        )}
        <button className="btn" style={{ width: '100%', marginTop: 14, padding: '10px' }} disabled={busy}>
          {busy ? 'ກຳລັງເຂົ້າ…' : 'ເຂົ້າສູ່ລະບົບ'}
        </button>
        <div className="demo muted">
          ຜູ້ໃຊ້ທົດລອງ (ລະຫັດ Apb@2026):
          {DEMO_USERS.map(([e, label]) => (
            <button type="button" key={e} onClick={() => setEmail(e)}>
              <b>{e}</b>
              <br />
              {label}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}

export default function App() {
  const [signedIn, setSignedIn] = useState(!!auth.token);
  const [opts, setOpts] = useState<CreateOptions | null>(null);
  const [optsErr, setOptsErr] = useState('');
  const [me, setMe] = useState<Me | null>(null);
  const [{ view, doc }, setPlace] = useState(readHash);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [wizard, setWizard] = useState<{ editing?: DocumentView } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [toastMsg, setToastMsg] = useState<{ m: string; bad?: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((m: string, bad?: boolean) => {
    setToastMsg({ m, bad });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMsg(null), 4500);
    if (bad && !auth.token) setSignedIn(false);
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    setOptsErr('');
    api
      .createOptions()
      .then(({ data }) => setOpts(data))
      .catch((e: ApiError) => {
        if (e.status === 401) setSignedIn(false);
        else setOptsErr(e.status === 403 ? '⛔ ບົດບາດຂອງທ່ານບໍ່ມີສິດສ້າງເອກະສານ (docs:create)' : e.message);
      });
    // permissions decide which admin screens and buttons show; the API checks them again on every call
    api
      .me()
      .then(({ data }) => setMe(data))
      .catch((e: ApiError) => e.status === 401 && setSignedIn(false));
  }, [signedIn, reloadKey]);

  useEffect(() => {
    const f = () => setPlace(readHash());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  // the bell and the inbox badge: now, after every change, each minute and when the tab is opened again
  useEffect(() => {
    if (!signedIn) return;
    const f = () => {
      if (document.hidden) return;
      api
        .counts()
        .then(({ data }) => setCounts(data))
        .catch(() => undefined); // no permission or offline: the pages themselves say so
    };
    f();
    const t = setInterval(f, 60_000);
    document.addEventListener('visibilitychange', f);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', f);
    };
  }, [signedIn, reloadKey]);

  if (!signedIn) return <Login onDone={() => setSignedIn(true)} />;

  const seat = me?.positions.find((p) => p.is_primary) ?? me?.positions[0];
  const can = (p: string) => !!me?.permissions.includes(p);
  const changed = () => setReloadKey((k) => k + 1);
  const admin = ([['roles', 'ບົດບາດ ແລະ ສິດ', 'roles:read'], ['users', 'ຜູ້ໃຊ້ ແລະ ບົດບາດ', 'users:read']] as const).filter((x) => can(x[2]));
  const showForms = can('forms:read');
  const page: View = ((view === 'roles' || view === 'users') && !admin.some((x) => x[0] === view)) || (view === 'forms' && !showForms) ? 'docs' : view;
  const group = page === 'dash' ? 'dash' : page === 'docs' ? 'docs' : page === 'inbox' || page === 'all' || page === 'forms' ? 'flow' : 'admin';
  const todo = counts?.total ?? 0;
  const openDoc = (id: number) => go(page, id);
  async function editById(id: number) {
    try {
      setWizard({ editing: (await api.one(id)).data });
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  const name = opts?.author.display_name || opts?.author.full_name || me?.full_name || '…';
  const sub = (v: View, label: string) => (
    <button key={v} className={'subn' + (page === v ? ' on' : '')} aria-current={page === v ? 'page' : undefined} onClick={() => go(v)}>
      {label}
      {v === 'inbox' && todo > 0 && <span className="nbadge">{todo}</span>}
    </button>
  );
  return (
    <div className="app">
      <nav className="rail" aria-label="ເມນູ">
        <button className={'navi' + (group === 'dash' ? ' on' : '')} onClick={() => go('dash')}>
          <Icon d={ICONS.dash} /> Dashboard ແລະ ຕິດຕາມ
        </button>
        <button className={'navi' + (group === 'docs' ? ' on' : '')} onClick={() => go('docs')}>
          <Icon d={ICONS.doc} /> ເອກະສານ ແລະ ເລກທີ
        </button>
        <div className="subw">{sub('docs', 'ສ້າງເອກະສານ')}</div>
        <button className={'navi' + (group === 'flow' ? ' on' : '')} onClick={() => go('inbox')}>
          <Icon d={ICONS.flow} /> ສາຍການອະນຸມັດ
        </button>
        <div className="subw">
          {sub('inbox', 'ກ່ອງເຂົ້າ')}
          {sub('all', 'ເອກະສານທັງໝົດ')}
          {showForms && sub('forms', 'ແບບຟອມ & ສາຍອະນຸມັດ')}
        </div>
        <button className="navi off" disabled>
          <Icon d={ICONS.mail} /> ຈົດໝາຍເຂົ້າ / ອອກ
        </button>
        {admin.length > 0 && (
          <>
            <button className={'navi' + (group === 'admin' ? ' on' : '')} onClick={() => group !== 'admin' && go(admin[0][0])}>
              <Icon d={ICONS.shield} /> ຄວາມປອດໄພ ແລະ ສິດ
            </button>
            <div className="subw">{admin.map(([v, label]) => sub(v, label))}</div>
          </>
        )}
      </nav>
      <div className="main">
        <header className="top">
          <img className="blogo" src={logo} alt="" />
          <div className="bt">
            <b>ທະນາຄານສົ່ງເສີມກະສິກຳ</b>
            <span>APB E-Doc · ລະບົບເອກະສານອີເລັກໂທຣນິກ</span>
          </div>
          <span className="sp" />
          <span className="tdate">ວັນທີ {new Date().toLocaleDateString('en-GB')}</span>
          <button type="button" className="bell" onClick={() => go('inbox')} aria-label={`ກ່ອງເຂົ້າ: ${todo} ລາຍການ`} title="ກ່ອງເຂົ້າ">
            <Icon d={ICONS.bell} />
            {todo > 0 && <span className="nbadge">{todo}</span>}
          </button>
          <span className="tav" aria-hidden="true">
            {name.replace(/^[ກ-ໝ]\.\s*/, '').slice(0, 1)}
          </span>
          <div className="bt who">
            <b>{name}</b>
            <span>{seat?.title ?? 'ບໍ່ມີຕຳແໜ່ງ'}</span>
          </div>
          <button
            className="btn sec sm"
            onClick={() => {
              auth.token = null;
              setOpts(null);
              setMe(null);
              setCounts(null);
              location.hash = '';
              setSignedIn(false);
            }}
          >
            ອອກຈາກລະບົບ
          </button>
        </header>
        {optsErr && page === 'docs' && (
          <div className="page" style={{ paddingBottom: 0 }}>
            <div className="note bad">{optsErr}</div>
          </div>
        )}
        {doc && me && (
          <ApprovalPage key={doc} id={doc} meId={me.id} onBack={() => go(page)} onChanged={changed} onEdit={editById} toast={toast} />
        )}
        {!doc && page === 'dash' && <DashboardPage reloadKey={reloadKey} onOpen={openDoc} onInbox={() => go('inbox')} toast={toast} />}
        {!doc && page === 'inbox' && <InboxPage reloadKey={reloadKey} onOpen={openDoc} toast={toast} />}
        {!doc && page === 'all' && <AllDocsPage reloadKey={reloadKey} onOpen={openDoc} toast={toast} />}
        {page === 'forms' && <FormsPage can={can} toast={toast} onChanged={changed} />}
        {page === 'roles' && <RolesPage can={can} toast={toast} onChanged={changed} />}
        {page === 'users' && me && <UsersPage meId={me.id} can={can} toast={toast} onChanged={changed} />}
        {!doc && page === 'docs' && <MyDocuments opts={opts} reloadKey={reloadKey} onNew={() => setWizard({})} onEdit={(d) => setWizard({ editing: d })} onOpen={openDoc} toast={toast} />}
      </div>
      {wizard && opts && (
        <CreateDocument
          key={wizard.editing?.id ?? 'new'}
          opts={opts}
          editing={wizard.editing}
          toast={toast}
          onClose={(saved) => {
            setWizard(null);
            if (saved) {
              changed();
              if (doc) go(page); // a returned document was edited from its approval page
            }
          }}
        />
      )}
      {toastMsg && (
        <div className={'toast' + (toastMsg.bad ? ' bad' : '')} role="status">
          {toastMsg.m}
        </div>
      )}
    </div>
  );
}
