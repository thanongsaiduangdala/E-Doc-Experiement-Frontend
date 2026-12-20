import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, auth } from './api';
import logo from './assets/apb-logo.png';
import { CreateDocument } from './pages/CreateDocument';
import { MyDocuments } from './pages/MyDocuments';
import type { CreateOptions, DocumentView } from './types';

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
        else setOptsErr(e.message);
      });
  }, [signedIn, reloadKey]);

  if (!signedIn) return <Login onDone={() => setSignedIn(true)} />;

  const seat = opts?.positions.find((p) => p.id === opts.author.default_position_id);
  return (
    <div className="app">
      <nav className="rail" aria-label="ເມນູ">
        <div className="brand">
          <img src={logo} alt="" />
          <div>
            <b>APB E-Doc</b>
            <span>ລະບົບເອກະສານອີເລັກໂທຣນິກ</span>
          </div>
        </div>
        <button className="navi off" disabled>
          📊 Dashboard
        </button>
        <button className="navi on" aria-current="page">
          📝 ສ້າງເອກະສານ
        </button>
        <button className="navi off" disabled>
          ✅ ລໍຖ້າອະນຸມັດ
        </button>
        <button className="navi off" disabled>
          📮 ຈົດໝາຍເຂົ້າ / ອອກ
        </button>
        <div className="who">
          <b>{opts?.author.full_name ?? '…'}</b>
          <span className="muted">
            {seat ? `${seat.title} · ${seat.org_unit.name_lo}` : 'ບໍ່ມີຕຳແໜ່ງ'}
            <br />
            {opts?.author.role_code}
          </span>
        </div>
      </nav>
      <div className="main">
        <header className="top">
          <h1>ສ້າງເອກະສານ</h1>
          <span className="sp" />
          <button
            className="btn sec sm"
            onClick={() => {
              auth.token = null;
              setOpts(null);
              setSignedIn(false);
            }}
          >
            ອອກຈາກລະບົບ
          </button>
        </header>
        {optsErr && (
          <div className="page" style={{ paddingBottom: 0 }}>
            <div className="note bad">{optsErr}</div>
          </div>
        )}
        <MyDocuments opts={opts} reloadKey={reloadKey} onNew={() => setWizard({})} onEdit={(d) => setWizard({ editing: d })} toast={toast} />
      </div>
      {wizard && opts && (
        <CreateDocument
          key={wizard.editing?.id ?? 'new'}
          opts={opts}
          editing={wizard.editing}
          toast={toast}
          onClose={(changed) => {
            setWizard(null);
            if (changed) setReloadKey((k) => k + 1);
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
