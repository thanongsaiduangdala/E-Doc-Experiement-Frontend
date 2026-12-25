import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, auth } from './api';
import logo from './assets/apb-logo.png';
import { Rail } from './components/Rail';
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
import { L, lang, switchLang } from './i18n';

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

/** Demo users created by the API seed (SEED_DEMO=true, password DEMO_PASSWORD, default Apb@2026) */
const DEMO_USERS = [
  ['nok.v@example.com', 'Nok Vongsa · IT Officer (Maker)'],
  ['somchai.k@example.com', 'Somchai Keomany · Head of IT (Approver)'],
  ['khamphou.s@example.com', 'Khamphou Sisouk · CEO (Approver, any department)'],
  ['admin@apb.la', 'Admin (no seat)'],
];

/** ລາວ / EN: shows the language you would switch to */
function LangButton() {
  const label = lang === 'en' ? 'ປ່ຽນເປັນພາສາລາວ · Switch to Lao' : 'ປ່ຽນເປັນພາສາອັງກິດ · Switch to English';
  return (
    <button type="button" className="langb" onClick={switchLang} aria-label={label} title={label}>
      {lang === 'en' ? 'ລາວ' : 'EN'}
    </button>
  );
}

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
        <LangButton />
        <img src={logo} alt="APB" width={46} />
        <h2>{L('APB E-Doc · ເຂົ້າສູ່ລະບົບ')}</h2>
        <p className="muted" style={{ margin: '0 0 14px', fontSize: 13 }}>
          {L('Demo ໜ້າສ້າງເອກະສານ ເຊື່ອມກັບ edoc-api')}
        </p>
        <label className="field">
          <span>{L('ອີເມວ')}</span>
          <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </label>
        <label className="field" style={{ marginTop: 10 }}>
          <span>{L('ລະຫັດຜ່ານ')}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {err && (
          <div className="note bad" style={{ marginTop: 12, fontSize: 13 }}>
            {err}
          </div>
        )}
        <button className="btn" style={{ width: '100%', marginTop: 14, padding: '10px' }} disabled={busy}>
          {busy ? L('ກຳລັງເຂົ້າ…') : L('ເຂົ້າສູ່ລະບົບ')}
        </button>
        <div className="demo muted">
          {L('ຜູ້ໃຊ້ທົດລອງ (ລະຫັດ Apb@2026):')}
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
  const [mini, setMini] = useState(() => localStorage.getItem('edoc.rail.mini') === '1');
  useEffect(() => localStorage.setItem('edoc.rail.mini', mini ? '1' : '0'), [mini]);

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
        else setOptsErr(e.status === 403 ? L('⛔ ບົດບາດຂອງທ່ານບໍ່ມີສິດສ້າງເອກະສານ (docs:create)') : e.message);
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

  const can = (p: string) => !!me?.permissions.includes(p);
  const changed = () => setReloadKey((k) => k + 1);
  const admin = ([['roles', L('ບົດບາດ ແລະ ສິດ'), 'roles:read'], ['users', L('ຜູ້ໃຊ້ ແລະ ບົດບາດ'), 'users:read']] as const).filter((x) => can(x[2]));
  const showForms = can('forms:read');
  const page: View = ((view === 'roles' || view === 'users') && !admin.some((x) => x[0] === view)) || (view === 'forms' && !showForms) ? 'docs' : view;
  const todo = counts?.total ?? 0;
  const openDoc = (id: number) => go(page, id);
  async function editById(id: number) {
    try {
      setWizard({ editing: (await api.one(id)).data });
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  function logout() {
    auth.token = null;
    setOpts(null);
    setMe(null);
    setCounts(null);
    location.hash = '';
    setSignedIn(false);
  }
  const name = opts?.author.display_name || opts?.author.full_name || me?.full_name || '…';
  const seat = me?.positions.find((p) => p.is_primary) ?? me?.positions[0];
  const account = (
    <div className="topline">
      <LangButton />
      <button type="button" className="bell" onClick={() => go('inbox')} aria-label={L('ກ່ອງເຂົ້າ: {0} ລາຍການ', todo)} title={L('ກ່ອງເຂົ້າ')}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />
        </svg>
        {todo > 0 && <span className="nbadge">{todo}</span>}
      </button>
      <div className="acct">
        <b className="who">{name}</b>
        <span className="av" role="img" title={`${name} · ${seat?.title ?? L('ບໍ່ມີຕຳແໜ່ງ')}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="8" r="4.2" />
          <path d="M4 20.5c0-4 3.6-6.3 8-6.3s8 2.300 8 6.3v.5H4z" />
        </svg>
      </span>
      </div>
    </div>
  );
  return (
    <div className="app">
      <Rail page={page} todo={todo} can={can} go={(v) => go(v as View)} mini={mini} setMini={setMini} onLogout={logout} />
      <div className="main">
        {/* on my documents it sits in the toolbar's line; elsewhere at the right of the heading */}
        {(doc || page !== 'docs') && account}
        {optsErr && page === 'docs' && (
          <div className="page" style={{ paddingBottom: 0 }}>
            <div className="note bad">{optsErr}</div>
          </div>
        )}
        {doc && me && (
          <ApprovalPage key={doc} id={doc} people={opts?.share_candidates ?? []} meId={me.id} onBack={() => go(page)} onChanged={changed} onEdit={editById} toast={toast} />
        )}
        {!doc && page === 'dash' && <DashboardPage reloadKey={reloadKey} onOpen={openDoc} onInbox={() => go('inbox')} toast={toast} />}
        {!doc && page === 'inbox' && <InboxPage reloadKey={reloadKey} onOpen={openDoc} toast={toast} />}
        {!doc && page === 'all' && <AllDocsPage reloadKey={reloadKey} onOpen={openDoc} toast={toast} />}
        {page === 'forms' && <FormsPage can={can} toast={toast} onChanged={changed} />}
        {page === 'roles' && <RolesPage can={can} toast={toast} onChanged={changed} />}
        {page === 'users' && me && <UsersPage meId={me.id} can={can} toast={toast} onChanged={changed} />}
        {!doc && page === 'docs' && <MyDocuments account={account} opts={opts} reloadKey={reloadKey} onNew={() => setWizard({})} onEdit={(d) => setWizard({ editing: d })} onOpen={openDoc} toast={toast} />}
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
