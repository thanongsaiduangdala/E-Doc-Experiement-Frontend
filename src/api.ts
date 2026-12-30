import type {
  ArchiveDoc,
  ArchiveOverview,
  ArchiveResult,
  DelegationInput,
  DelegationOptions,
  DelegationRow,
  Letter,
  LetterDir,
  LetterInput,
  LetterMove,
  LetterOptions,
  LetterRow,
  LinkNode,
  LoginRow,
  VersionText,
  Watermark,
  WatermarkInfo,
  AdminUser,
  Adviser,
  ApprovalView,
  ApiEnvelope,
  Candidate,
  Counts,
  CreateOptions,
  DashboardData,
  Decision,
  DocRow,
  DocumentView,
  Draft,
  FormInput,
  FormRow,
  Folder,
  Inbox,
  Me,
  OrgUnitRow,
  Paginated,
  PermissionRow,
  PositionRow,
  Preview,
  Role,
  RoleInput,
  Share,
  UserInput, NoteAnchor, DevUser,
} from './types';
import { L, apiText, localize } from './i18n';

const BASE = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'edoc.demo.token';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export const auth = {
  get token() {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set token(v: string | null) {
    try {
      if (v) sessionStorage.setItem(TOKEN_KEY, v);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage blocked: token lives for this page only */
    }
  },
};

async function call<T>(method: string, path: string, body?: unknown): Promise<{ data: T; message: string }> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const form = body instanceof FormData; // files: the browser writes the content type
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : form ? body : JSON.stringify(body) });
  } catch {
    throw new ApiError(L('ເຊື່ອມຕໍ່ API ບໍ່ໄດ້ · cannot reach the API. Is edoc-api running?'), 0);
  }
  const json = (await res.json().catch(() => null)) as (ApiEnvelope<T> & { message?: string | string[] }) | null;
  if (!res.ok || !json || json.success === false) {
    const raw = json?.message ?? res.statusText;
    const msg = Array.isArray(raw) ? raw.map(apiText).join(' · ') : apiText(String(raw));
    if (res.status === 401) auth.token = null;
    throw new ApiError(msg, res.status);
  }
  return { data: localize(json.data), message: apiText(json.message) };
}

/** Every page of a paginated list (the API returns at most 200 rows a page) */
async function all<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; ; page++) {
    const { data } = await call<Paginated<T>>('GET', `${path}?limit=200&page=${page}`);
    out.push(...data.items);
    if (page >= data.pagination.totalPages || !data.items.length) return out;
  }
}

/** Body the API expects for POST/PATCH /documents */
const sharesOf = (s: Share[]) => s.map(({ user_id, permission }) => ({ user_id, permission }));

function payload(d: Draft) {
  return {
    org_unit_id: d.org_unit_id ?? undefined,
    title: d.title,
    secrecy: d.secrecy,
    access_code: (d.secrecy === 'strictly_secret' && d.access_code) || undefined,
    doc_level: d.doc_level,
    is_urgent: d.is_urgent,
    folder_id: d.folder_id,
    content: d.content,
    form_data: { layout: d.layout, ref_texts: d.ref_texts, outside_refs: d.outside_refs, signs_off: d.signs_off },
    route: d.route.filter((s) => s.length).map((position_ids) => ({ position_ids })),
    shares: sharesOf(d.shares),
    references: d.references,
  };
}

export const api = {
  login: (email: string, password: string) =>
    call<{ accessToken: string; user?: { full_name: string } }>('POST', '/auth/login', { email, password }),
  /** developer login; 404 unless the API runs with DEV_LOGIN=true */
  devUsers: () => call<DevUser[]>('GET', '/auth/dev/users'),
  devLogin: (user_id: number) => call<{ accessToken: string }>('POST', '/auth/dev/login', { user_id }),
  me: () => call<Me>('GET', '/auth/me'),
  createOptions: () => call<CreateOptions>('GET', '/documents/new'),
  preview: (q: { document_type_id: number; position_id?: number | null; org_unit_id?: number | null; title?: string }) => {
    const p = new URLSearchParams({ document_type_id: String(q.document_type_id) });
    if (q.position_id) p.set('position_id', String(q.position_id));
    if (q.org_unit_id) p.set('org_unit_id', String(q.org_unit_id));
    if (q.title) p.set('title', q.title);
    return call<Preview>('GET', `/documents/new/preview?${p}`);
  },
  create: (d: Draft, submit: boolean) =>
    call<DocumentView>('POST', '/documents', {
      ...payload(d),
      document_type_id: d.document_type_id,
      position_id: d.position_id ?? undefined,
      submit,
    }),
  update: (id: number, d: Draft, changeNote?: string) =>
    call<DocumentView>('PATCH', `/documents/${id}`, { ...payload(d), change_note: changeNote || undefined }),
  submit: (id: number) => call<DocumentView>('POST', `/documents/${id}/submit`, {}),
  setShares: (id: number, shares: Share[]) => call<DocumentView>('PUT', `/documents/${id}/shares`, { shares: sharesOf(shares) }),
  cancel: (id: number) => call<{ id: number; status: string }>('DELETE', `/documents/${id}`),
  /** folder 0 = ທົ່ວໄປ (not in a folder) */
  mine: (q: { status?: string; search?: string; folder?: number } = {}) => {
    const p = new URLSearchParams({ limit: '100', sort: 'desc' });
    if (q.status) p.set('status', q.status);
    if (q.search) p.set('search', q.search);
    if (q.folder !== undefined) p.set('folder_id', String(q.folder));
    return call<Paginated<DocumentView>>('GET', `/documents?${p}`);
  },
  one: (id: number) => call<DocumentView>('GET', `/documents/${id}`),
  createFolder: (name_lo: string) => call<Folder>('POST', '/folders', { name_lo }),

  documentTypes: () => call<{ id: number; name_lo: string; name_en: string | null }[]>('GET', '/document-types'),
  folders: () => call<Folder[]>('GET', '/folders'),
  renameFolder: (id: number, name_lo: string) => call<Folder>('PATCH', `/folders/${id}`, { name_lo }),
  deleteFolder: (id: number) => call<unknown>('DELETE', `/folders/${id}`),
  moveDocument: (id: number, folder_id: number | null) => call<unknown>('PUT', `/documents/${id}/folder`, { folder_id }),
  links: (id: number) => call<{ out: LinkNode[]; in: LinkNode[] }>('GET', `/documents/${id}/links`),
  versions: (id: number, access_code?: string) => call<{ locked: boolean; title: string; versions: VersionText[] }>('POST', `/documents/${id}/versions`, { access_code }),

  // ---------- delivery to departments ----------
  setRecipients: (id: number, org_unit_ids: number[]) => call<unknown>('PUT', `/documents/${id}/recipients`, { org_unit_ids }),
  sendDocument: (id: number) => call<unknown>('POST', `/documents/${id}/recipients/send`, {}),
  ackDocument: (id: number, recipientId: number) => call<unknown>('POST', `/documents/${id}/recipients/${recipientId}/ack`, {}),

  // ---------- mail register ----------
  letters: (q: { direction: LetterDir; search: string; status: string; urgency: string; sort: string; page: number; limit: number }) => {
    const p = new URLSearchParams({ direction: q.direction, sort: q.sort, page: String(q.page), limit: String(q.limit) });
    if (q.search) p.set('search', q.search);
    if (q.status) p.set('status', q.status);
    if (q.urgency) p.set('urgency', q.urgency);
    return call<Paginated<LetterRow>>('GET', `/letters?${p}`);
  },
  myLetters: () => call<LetterRow[]>('GET', '/letters/mine'),
  letterOptions: () => call<LetterOptions>('GET', '/letters/options'),
  letter: (id: number) => call<Letter>('GET', `/letters/${id}`),
  createLetter: (l: LetterInput) => call<Letter>('POST', '/letters', l),
  updateLetter: (id: number, l: Partial<LetterInput>) => call<Letter>('PATCH', `/letters/${id}`, l),
  moveLetter: (id: number, a: LetterMove) => call<Letter>('POST', `/letters/${id}/actions`, a),
  addLetterFiles: (id: number, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    return call<Letter>('POST', `/letters/${id}/files`, form);
  },
  letterFile: async (id: number, fileId: number): Promise<Blob> => {
    const res = await fetch(`${BASE}/letters/${id}/files/${fileId}`, { headers: { Authorization: `Bearer ${auth.token}` } }).catch(() => null);
    if (!res?.ok) throw new ApiError(L('ເປີດໄຟລ໌ບໍ່ໄດ້'), res?.status ?? 0);
    return res.blob();
  },

  // ---------- delegation, watermark, sign-in log, password ----------
  delegations: () => call<DelegationRow[]>('GET', '/delegations'),
  delegationOptions: () => call<DelegationOptions>('GET', '/delegations/options'),
  createDelegation: (d: DelegationInput) => call<DelegationRow[]>('POST', '/delegations', d),
  endDelegation: (id: number) => call<DelegationRow[]>('POST', `/delegations/${id}/end`, {}),
  watermark: () => call<WatermarkInfo>('GET', '/settings/watermark'),
  setWatermark: (w: Watermark) => call<WatermarkInfo>('PUT', '/settings/watermark', w),
  logins: (q: { search: string; result: string; page: number; limit: number }) => {
    const p = new URLSearchParams({ page: String(q.page), limit: String(q.limit) });
    if (q.search) p.set('search', q.search);
    if (q.result) p.set('result', q.result);
    return call<Paginated<LoginRow> & { everyone: boolean }>('GET', `/audit-logs/logins?${p}`);
  },
  changePassword: (current_password: string, new_password: string) =>
    call<{ accessToken: string }>('POST', '/auth/change-password', { current_password, new_password }),

  // ---------- search and archive ----------
  archive: () => call<ArchiveOverview>('GET', '/archive'),
  cabinet: (document_type_id: number, year: number) => call<ArchiveDoc[]>('GET', `/archive/cabinet?document_type_id=${document_type_id}&year=${year}`),
  searchArchive: (q: { q: string; scope: string; type: string; year: string }) => {
    const p = new URLSearchParams({ scope: q.scope });
    if (q.q) p.set('q', q.q);
    if (q.type) p.set('document_type_id', q.type);
    if (q.year) p.set('year', q.year);
    return call<ArchiveResult>('GET', `/archive/search?${p}`);
  },

  // ---------- approvals ----------
  inbox: () => call<Inbox>('GET', '/approvals/inbox'),
  counts: () => call<Counts>('GET', '/approvals/counts'),
  allDocuments: (q: { search: string; status: string; page: number; limit: number }) => {
    const p = new URLSearchParams({ page: String(q.page), limit: String(q.limit), sort: 'desc' });
    if (q.search) p.set('search', q.search);
    if (q.status) p.set('status', q.status);
    return call<Paginated<DocRow>>('GET', `/approvals/documents?${p}`);
  },
  approval: (id: number) => call<ApprovalView>('GET', `/approvals/${id}`),
  openLocked: (id: number, access_code: string) => call<ApprovalView>('POST', `/approvals/${id}/open`, { access_code }),
  approvalPeople: (id: number) => call<{ seats: Candidate[]; advisers: Adviser[] }>('GET', `/approvals/${id}/people`),
  decide: (id: number, d: { action: Decision; version_id: number; comment?: string; comment_ids?: number[]; access_code?: string }) =>
    call<ApprovalView>('POST', `/approvals/${id}/decision`, d),
  reassign: (id: number, position_id: number, comment: string) => call<unknown>('POST', `/approvals/${id}/reassign`, { position_id, comment }),
  removeAsked: (id: number, userId: number) => call<unknown>('DELETE', `/approvals/${id}/opinions/${userId}`),
  askOpinion: (id: number, user_ids: number[], question: string) =>
    call<unknown>('POST', `/approvals/${id}/opinions`, { user_ids, question: question || undefined }),
  comment: (id: number, text: string, on?: { quote: string; anchors: NoteAnchor[] } | { reply_to: number }) => call<{ id: number; comment_id: number }>('POST', `/approvals/${id}/comments`, { text, ...on }),
  dashboard: () => call<DashboardData>('GET', '/dashboard'),

  // ---------- forms (ແບບຟອມ) and their default approval chain (ສາຍອະນຸມັດ) ----------
  forms: () => call<FormRow[]>('GET', '/forms'),
  createForm: (f: FormInput) => call<FormRow>('POST', '/forms', f),
  updateForm: (id: number, f: Partial<FormInput>) => call<FormRow>('PATCH', `/forms/${id}`, f),
  deleteForm: (id: number) => call<unknown>('DELETE', `/forms/${id}`),

  // ---------- users, roles and permissions ----------
  users: () => all<AdminUser>('/users'),
  orgUnits: () => all<OrgUnitRow>('/org-units'),
  positions: () => all<PositionRow>('/positions'),
  createPosition: (p: { org_unit_id: number; code: string; title: string; title_en: string; level: number }) => call<PositionRow>('POST', '/positions', p),
  createUser: (u: UserInput & { password?: string; role_id?: number; position_id?: number }) =>
    call<AdminUser & { temporary_password?: string }>('POST', '/users', u),
  updateUser: (id: number, u: Partial<UserInput>) => call<AdminUser>('PATCH', `/users/${id}`, u),
  /** null = use the role of the person's position */
  setUserRole: (id: number, role_id: number | null) => call<AdminUser>('PUT', `/users/${id}/role`, { role_id }),
  setUserActive: (id: number, on: boolean) => call<AdminUser>('POST', `/users/${id}/${on ? 'activate' : 'deactivate'}`, {}),
  unlockUser: (id: number) => call<AdminUser>('POST', `/users/${id}/unlock`, {}),
  resetPassword: (id: number) => call<{ user: AdminUser; temporary_password?: string }>('POST', `/users/${id}/reset-password`, {}),
  addUserPosition: (id: number, position_id: number) => call<unknown>('POST', `/users/${id}/positions`, { position_id }),
  endUserPosition: (rowId: number) => call<unknown>('POST', `/user-positions/${rowId}/end`, {}),
  deleteUserPosition: (rowId: number) => call<unknown>('DELETE', `/user-positions/${rowId}`),
  roles: () => call<Role[]>('GET', '/roles'),
  createRole: (r: RoleInput) => call<Role>('POST', '/roles', r),
  updateRole: (id: number, r: RoleInput) => call<Role>('PATCH', `/roles/${id}`, r),
  deleteRole: (id: number) => call<unknown>('DELETE', `/roles/${id}`),
  permissions: () => call<PermissionRow[]>('GET', '/permissions'),
  createPermission: (p: Omit<PermissionRow, 'id' | 'key' | 'is_system'>) => call<PermissionRow>('POST', '/permissions', p),
  deletePermission: (id: number) => call<unknown>('DELETE', `/permissions/${id}`),
};
