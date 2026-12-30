import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, auth } from './api';
import logo from './assets/apb-logo.png';
import { DevLogin } from './components/DevLogin';
import { NotificationBell } from './components/NotificationBell';
import { Rail } from './components/Rail';
import { CreateDocument } from './pages/CreateDocument';
import { MyDocuments } from './pages/MyDocuments';
import { AllDocsPage } from './pages/AllDocsPage';
import { ApprovalPage } from './pages/ApprovalPage';
import { DashboardPage } from './pages/DashboardPage';
import { NoticesPage } from './pages/NoticesPage';
import { InboxPage } from './pages/InboxPage';
import { FormsPage } from './pages/FormsPage';
import { RolesPage } from './pages/RolesPage';
import { UsersPage } from './pages/UsersPage';
import { ArchivePage } from './pages/ArchivePage';
import { AuthPage } from './pages/AuthPage';
import { DelegationPage } from './pages/DelegationPage';
import { LettersPage } from './pages/LettersPage';
import { LetterPage } from './pages/LetterPage';
import { LinksPage } from './pages/LinksPage';
import { LoginLogPage } from './pages/LoginLogPage';
import { WatermarkPage } from './pages/WatermarkPage';
import type { Counts, CreateOptions, DevUser, DocumentView, Me } from './types';
import { NOTICES_START, unreadOf } from './notices';
import { L, lang, switchLang } from './i18n';

const VIEWS = ['dash', 'notices', 'files', 'docs', 'reg', 'link', 'inbox', 'all', 'forms', 'auth', 'roles', 'users', 'deleg', 'wm', 'login', 'search'] as const;
type View = (typeof VIEWS)[number];
/** here the number in the address is not a document in its approval page: a letter, or the chosen document */
const OWN_ID: View[] = ['reg', 'link', 'notices'];

/** The page lives in the address (#inbox, #inbox/12), so Back, Refresh and links work */
function readHash(): { view: View; doc: number | null } {
  const [v, id] = location.hash.slice(1).split('/');
  // versions are compared on the document's own page now; old links lead there
  return { view: v === 'ver' ? 'all' : (VIEWS.find((x) => x === v) ?? 'docs'), doc: Number(id) || null };
}
const go = (view: View, doc?: number) => {
  location.hash = doc ? `${view}/${doc}` : view;
};

/**
 * What follows in the address is the way back: #link/2/inbox/2 was opened from #inbox/2.
 * Going there puts the page that is open now on that way; back takes it off again.
 */
const wayBack = () => location.hash.slice(1).split('/').slice(2).join('/');
const goFrom = (view: View, doc: number) => {
  const here = location.hash.slice(1);
  const back = wayBack();
  // opening the very document you came from is going back
  const same = back.split('/')[1] === String(doc) && (back.split('/')[0] === 'link') === (view === 'link');
  location.hash = same ? back : `${view}/${doc}/${here}`;
};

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
  const [devUsers, setDevUsers] = useState<DevUser[] | null>(null);
  const [picking, setPicking] = useState(false);
  // the API answers 404 unless it runs with DEV_LOGIN=true: then there is no button
  useEffect(() => {
    api
      .devUsers()
      .then((r) => setDevUsers(r.data))
      .catch(() => {});
  }, []);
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
        {devUsers && (
          <button type="button" className="btn sec devb" onClick={() => setPicking(true)}>
            {L('ເຂົ້າລະບົບສຳລັບນັກພັດທະນາ')}
          </button>
        )}
      </form>
      {/* outside the form: Enter in its search box must not sign in */}
      {picking && devUsers && <DevLogin users={devUsers} onClose={() => setPicking(false)} onDone={onDone} />}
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
  const [notices, setNotices] = useState(NOTICES_START);
  const [wizard, setWizard] = useState<{ editing?: DocumentView; folder?: number | null } | null>(null);
  /** ＋ › ລົງທະບຽນໃໝ່ on the folder page opens the register form right away */
  const [newLetter, setNewLetter] = useState(false);
  const [mayRegister, setMayRegister] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [toastMsg, setToastMsg] = useState<{ m: string; bad?: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [miniChosen, setMiniChosen] = useState(() => localStorage.getItem('edoc.rail.mini') === '1');
  useEffect(() => localStorage.setItem('edoc.rail.mini', miniChosen ? '1' : '0'), [miniChosen]);
  // the approval page folds the menu to give the document room; it can be opened there, and the person's own choice returns on leaving
  const approving = !!doc && !OWN_ID.includes(view);
  const [railOpenHere, setRailOpenHere] = useState(false);
  useEffect(() => setRailOpenHere(false), [approving, doc]);
  const mini = approving ? !railOpenHere : miniChosen;
  const setMini = (v: boolean) => (approving ? setRailOpenHere(!v) : setMiniChosen(v));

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
    setMayRegister(false);
    if (!signedIn) return;
    api
      .letterOptions()
      .then(({ data }) => setMayRegister(data.can_register))
      .catch(() => undefined); // the ＋ menu then goes without it
  }, [signedIn]);

  useEffect(() => {
    const f = () => setPlace(readHash());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  // the inbox badge: now, after every change, each minute and when the tab is opened again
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
  const page: View =
    ((view === 'roles' || view === 'users') && !admin.some((x) => x[0] === view)) || (view === 'forms' && !showForms) || (view === 'wm' && !can('system:read')) ? 'docs' : view;
  const own = OWN_ID.includes(page);
  const approval = doc && !own ? doc : null;
  const gallery = page === 'docs' || page === 'files';
  const back = wayBack();
  const todo = counts?.total ?? 0;
  const openDoc = (id: number) => go(own ? 'all' : page, id);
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
    setNotices(NOTICES_START);
    location.hash = '';
    setSignedIn(false);
  }
  const name = opts?.author.display_name || opts?.author.full_name || me?.full_name || '…';
  const seat = me?.positions.find((p) => p.is_primary) ?? me?.positions[0];
  const account = (
    <div className="topline">
      <LangButton />
      <NotificationBell state={notices} onChange={setNotices} onOpen={() => go('inbox')} onAll={() => go('notices')} />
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
      <Rail page={page} todo={todo} unread={unreadOf(notices)} can={can} go={(v) => go(v as View)} mini={mini} setMini={setMini} onLogout={logout} person={{ name, seat: seat?.title ?? L('ບໍ່ມີຕຳແໜ່ງ') }} />
      <div className="main">
        {/* on my documents it sits in the toolbar's line; elsewhere at the right of the heading */}
        {(approval || !gallery) && account}
        {optsErr && gallery && (
          <div className="page" style={{ paddingBottom: 0 }}>
            <div className="note bad">{optsErr}</div>
          </div>
        )}
        {approval && me && (
          <ApprovalPage key={approval} id={approval} people={opts?.share_candidates ?? []} units={opts?.org_units ?? []} meId={me.id} viewer={name} onShow={goFrom} onBack={() => (back ? (location.hash = back) : go(page))} onChanged={changed} onEdit={editById} toast={toast} />
        )}
        {!doc && page === 'dash' && <DashboardPage opts={opts} reloadKey={reloadKey} onOpen={openDoc} onEdit={editById} onInbox={() => go('inbox')} toast={toast} />}
        {page === 'notices' && <NoticesPage state={notices} onChange={setNotices} onOpen={() => go('inbox')} />}
        {!doc && page === 'inbox' && <InboxPage reloadKey={reloadKey} onOpen={openDoc} onLetter={(id) => go('reg', id)} toast={toast} />}
        {!doc && page === 'all' && <AllDocsPage reloadKey={reloadKey} onOpen={openDoc} toast={toast} />}
        {page === 'forms' && <FormsPage can={can} toast={toast} onChanged={changed} />}
        {page === 'roles' && <RolesPage can={can} toast={toast} onChanged={changed} />}
        {page === 'users' && me && <UsersPage meId={me.id} can={can} toast={toast} onChanged={changed} />}
        {page === 'reg' && !doc && me && <LettersPage startNew={newLetter} onStarted={() => setNewLetter(false)} meId={me.id} onOpen={(id) => go('reg', id)} toast={toast} />}
        {page === 'reg' && doc && me && <LetterPage key={doc} id={doc} onBack={() => go('reg')} onOpen={(id) => go('reg', id)} onChanged={changed} toast={toast} />}
        {page === 'link' && <LinksPage id={doc} viewer={name} onBack={back ? () => (location.hash = back) : undefined} onPick={(id) => (location.hash = `link/${id}${back && `/${back}`}`)} onOpen={(id) => (doc ? goFrom('all', id) : openDoc(id))} toast={toast} />}
        {page === 'auth' && me && <AuthPage me={me} toast={toast} />}
        {page === 'deleg' && <DelegationPage toast={toast} onChanged={changed} />}
        {page === 'wm' && me && <WatermarkPage name={name} can={can} toast={toast} />}
        {page === 'login' && <LoginLogPage toast={toast} />}
        {!doc && page === 'search' && <ArchivePage onOpen={openDoc} onLetter={(id) => go('reg', id)} toast={toast} />}
        {!doc && gallery && <MyDocuments key={page} plus={page === 'files'} account={account} opts={opts} reloadKey={reloadKey} onNew={(folder) => setWizard({ folder })} onNewLetter={mayRegister ? () => (setNewLetter(true), go('reg')) : undefined} onFolders={changed} onEdit={(d) => setWizard({ editing: d })} onOpen={openDoc} toast={toast} />}
      </div>
      {wizard && opts && (
        <CreateDocument
          key={wizard.editing?.id ?? 'new'}
          opts={opts}
          editing={wizard.editing}
          folder={wizard.folder}
          toast={toast}
          onClose={(saved) => {
            setWizard(null);
            if (saved) {
              changed();
              if (approval) go(page); // a returned document was edited from its approval page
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
