import { useEffect, useState, type DragEvent } from 'react';
import { api, ApiError } from '../api';
import type { DocRow, DocumentView, Folder } from '../types';
import { L, nm } from '../i18n';
import { Modal } from './AdminUi';
import { DocTable } from './DocTable';

type Toast = (m: string, bad?: boolean) => void;
/** null = the top, 'shared' = ແຟ້ມແບ່ງປັນ */
export type Place = Folder | 'shared' | null;

export type Naming = 'new' | 'rename' | null;

/** The row of folders above the documents (prototype ແຟ້ມເອກະສານ) */
export function FolderBar({ place, setPlace, naming, setNaming, dragging, onDrop, reloadKey, onChanged, onOpen, toast }: { place: Place; setPlace: (p: Place) => void; /** the open dialog: a new folder, or a new name for the open one */ naming: Naming; setNaming: (n: Naming) => void; /** a document is being dragged: the folders light up */ dragging: boolean; onDrop: (folderId: number | null) => void; reloadKey: number; onChanged: () => void; onOpen: (id: number) => void; toast: Toast }) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [shared, setShared] = useState<DocRow[] | null>(null);
  /** the folder under the dragged document; 0 = ທົ່ວໄປ */
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    if (!dragging) setOver(null);
  }, [dragging]);
  /** makes a button a place to drop on; 0 takes the document out of its folder */
  const target = (id: number) => ({
    onDragOver: (e: DragEvent) => {
      if (!dragging) return; // files from the computer and the like
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setOver(id);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver((x) => (x === id ? null : x)),
    onDrop: (e: DragEvent) => {
      if (!dragging) return;
      e.preventDefault();
      setOver(null);
      onDrop(id || null);
    },
  });
  const drop = (id: number) => (dragging ? ' drop' : '') + (over === id ? ' over' : '');
  useEffect(() => {
    let alive = true;
    api
      .folders()
      .then(({ data }) => alive && setFolders(data))
      .catch((e: ApiError) => alive && toast(e.message, true));
    api
      .inbox()
      .then(({ data }) => alive && setShared(data.shared))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [reloadKey, toast]);

  const here = place && place !== 'shared' ? place : null;
  /** true when it was saved */
  async function save(name: string) {
    try {
      if (naming === 'new') {
        await api.createFolder(name);
        setPlace(null); // new folders are at the top
      } else setPlace((await api.renameFolder(here!.id, name)).data);
      setNaming(null);
      onChanged();
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  async function remove() {
    if (!window.confirm(L('ລຶບແຟ້ມ “{0}”? ເອກະສານຂ້າງໃນຈະກັບໄປຢູ່ ທົ່ວໄປ.', nm(here!)))) return;
    try {
      await api.deleteFolder(here!.id);
      setPlace(null);
      onChanged();
      toast(L('ລຶບແຟ້ມແລ້ວ'));
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  return (
    <>
      {place === null ? (
        <div className="fldrow">
          <button type="button" className="fld" onClick={() => setPlace('shared')}>
            <span aria-hidden="true">👥</span>
            <span className="t">
              <b>{L('ແຟ້ມແບ່ງປັນ')}</b>
            </span>
            {!!shared?.length && <span className="pill gray">{shared.length}</span>}
          </button>
          {folders.map((f) => (
            <button type="button" className={'fld' + drop(f.id)} key={f.id} onClick={() => setPlace(f)} {...target(f.id)}>
              <span aria-hidden="true">📁</span>
              <span className="t">
                <b>{nm(f)}</b>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="fldhead">
          <button type="button" className={'btn sm sec' + (here ? drop(0) : '')} onClick={() => setPlace(null)} {...(here ? target(0) : {})}>
            {here && dragging ? L('📁 ທົ່ວໄປ') : L('← ແຟ້ມທັງໝົດ')}
          </button>
          <h2>{here ? `📁 ${nm(here)}` : `👥 ${L('ແຟ້ມແບ່ງປັນ')}`}</h2>
          {here && !here.shared && (
            <>
              <button type="button" className="btn sm sec" onClick={() => setNaming('rename')}>
                {L('✎ ປ່ຽນຊື່')}
              </button>
              <button type="button" className="btn sm danger" onClick={remove}>
                {L('ລຶບແຟ້ມ')}
              </button>
            </>
          )}
        </div>
      )}
      {place === 'shared' && <DocTable rows={shared ?? []} onOpen={onOpen} empty={L('ຍັງບໍ່ມີເອກະສານທີ່ແບ່ງປັນໃຫ້ທ່ານ')} />}
      {naming && <NameDialog title={naming === 'new' ? L('ສ້າງແຟ້ມໃໝ່') : L('ປ່ຽນຊື່ແຟ້ມ')} initial={naming === 'new' ? '' : here!.name_lo} onClose={() => setNaming(null)} onSave={save} />}
    </>
  );
}

function NameDialog({ title, initial, onClose, onSave }: { title: string; initial: string; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const ready = !busy && !!name.trim();
  async function save() {
    setBusy(true);
    await onSave(name.trim());
    setBusy(false);
  }
  return (
    <Modal
      title={title}
      icon="📁"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn" disabled={!ready} onClick={save}>
            {L('💾 ບັນທຶກ')}
          </button>
        </>
      }
    >
      <label className="field">
        <span>{L('ຊື່ແຟ້ມ')}</span>
        <input autoFocus maxLength={150} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ready && save()} />
      </label>
    </Modal>
  );
}

export function MoveDialog({ doc, onClose, onMoved, toast }: { doc: DocumentView; onClose: () => void; onMoved: () => void; toast: Toast }) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [to, setTo] = useState(doc.folder?.id ?? 0);
  useEffect(() => {
    api
      .folders()
      .then(({ data }) => setFolders(data))
      .catch((e: ApiError) => toast(e.message, true));
  }, [toast]);
  async function save() {
    try {
      toast('✓ ' + (await api.moveDocument(doc.id, to || null)).message);
      onMoved();
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  return (
    <Modal
      title={L('ຍ້າຍແຟ້ມ')}
      icon="📁"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn" disabled={to === (doc.folder?.id ?? 0)} onClick={save}>
            {L('ຍ້າຍ')}
          </button>
        </>
      }
    >
      <p style={{ marginTop: 0 }}>
        <b>{doc.title}</b>
      </p>
      <label className="field">
        <span>{L('ເກັບໃນ Folder')}</span>
        <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
          <option value={0}>{L('📁 ທົ່ວໄປ')}</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              📁 {nm(f)}
            </option>
          ))}
        </select>
      </label>
    </Modal>
  );
}
