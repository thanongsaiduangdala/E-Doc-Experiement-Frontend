import { L, pick } from './i18n';

export interface Notice {
  id: number;
  from: string;
  color: string;
  /** what the person did, before the name of the document */
  text: string;
  doc: string;
  kind: string;
  time: string;
}
/** what the person did with the list; kept by App, so the bell and the page show the same */
export interface NoticeState {
  read: number[];
  removed: number[];
}

const NOK = { from: pick('ນົກ ວົງສາ', 'Nok Vongsa'), color: '#1f6fb2' };
const SOMCHAI = { from: pick('ສົມຊາຍ ແກ້ວມະນີ', 'Somchai Keomany'), color: '#c2571a' };
const KHAMPHOU = { from: pick('ຄຳພູ ສີສຸກ', 'Khamphou Sisouk'), color: '#5b4bb7' };
const BOUNMY = { from: pick('ບຸນມີ ດວງດາລາ', 'Bounmy Douangdara'), color: '#217f71' };
const VANIDA = { from: pick('ວະນິດາ ພົມມະຈັນ', 'Vanida Phommachan'), color: '#a3386c' };

const ASK = { text: L('ຂໍໃຫ້ທ່ານອະນຸມັດ'), kind: L('ອະນຸມັດ¦tab') };
const BACK = { text: L('ສົ່ງຄືນໃຫ້ທ່ານແກ້ໄຂ'), kind: L('ອະນຸມັດ¦tab') };
const DONE = { text: L('ອະນຸມັດແລ້ວ¦notice'), kind: L('ອະນຸມັດ¦tab') };
const COMMENT = { text: L('ໃສ່ຄຳເຫັນໃນ'), kind: L('ຄຳເຫັນ') };
const SHARE = { text: L('ແບ່ງປັນໃຫ້ທ່ານ'), kind: L('ແບ່ງປັນ¦tab') };

/** Sample notifications, newest first: edoc-api has no notifications yet. Replace with its answer when it does. */
export const NOTICES: Notice[] = [
  { id: 1, ...NOK, ...ASK, doc: L('ໃບສະເໜີຈັດຊື້ຄອມພິວເຕີ'), time: L('{0} ນາທີກ່ອນ', 5) },
  { id: 2, ...SOMCHAI, ...BACK, doc: L('ບົດລາຍງານປະຈຳເດືອນ'), time: L('{0} ນາທີກ່ອນ', 20) },
  { id: 3, ...KHAMPHOU, ...COMMENT, doc: L('ແຜນຝຶກອົບຮົມພະນັກງານ'), time: L('{0} ຊົ່ວໂມງກ່ອນ', 1) },
  { id: 4, ...KHAMPHOU, ...DONE, doc: L('ໃບຂໍອະນຸມັດງົບປະມານ'), time: L('{0} ຊົ່ວໂມງກ່ອນ', 3) },
  { id: 5, ...SOMCHAI, ...SHARE, doc: L('ແຈ້ງການວັນພັກປີໃໝ່'), time: L('{0} ວັນກ່ອນ', 1) },
  { id: 6, ...BOUNMY, ...COMMENT, doc: L('ໃບຂໍອະນຸມັດງົບປະມານ'), time: L('{0} ວັນກ່ອນ', 2) },
  { id: 7, ...VANIDA, ...DONE, doc: L('ສັນຍາເຊົ່າຫ້ອງການສາຂາ'), time: L('{0} ວັນກ່ອນ', 2) },
  { id: 8, ...NOK, ...SHARE, doc: L('ຄູ່ມືການໃຊ້ລະບົບ'), time: L('{0} ວັນກ່ອນ', 3) },
  { id: 9, ...BOUNMY, ...ASK, doc: L('ໃບສະເໜີຊື້ເຄື່ອງຮັບໃຊ້ຫ້ອງການ'), time: L('{0} ວັນກ່ອນ', 4) },
  { id: 10, ...VANIDA, ...BACK, doc: L('ແຜນງົບປະມານປີ 2027'), time: L('{0} ວັນກ່ອນ', 5) },
  { id: 11, ...SOMCHAI, ...COMMENT, doc: L('ບົດລາຍງານປະຈຳເດືອນ'), time: L('{0} ວັນກ່ອນ', 6) },
  { id: 12, ...KHAMPHOU, ...SHARE, doc: L('ບົດບັນທຶກກອງປະຊຸມ'), time: L('{0} ວັນກ່ອນ', 7) },
];
/** the five newest are new, the older ones were read */
export const NOTICES_START: NoticeState = { read: NOTICES.slice(5).map((n) => n.id), removed: [] };

export const noticesOf = (s: NoticeState) => NOTICES.filter((n) => !s.removed.includes(n.id));
export const unreadOf = (s: NoticeState) => noticesOf(s).filter((n) => !s.read.includes(n.id)).length;
export const readAll = (s: NoticeState): NoticeState => ({ ...s, read: NOTICES.map((n) => n.id) });
