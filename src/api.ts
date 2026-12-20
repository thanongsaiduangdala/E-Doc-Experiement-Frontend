import type { ApiEnvelope, CreateOptions, DocumentView, Draft, Folder, Paginated, Preview } from './types';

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
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('ເຊື່ອມຕໍ່ API ບໍ່ໄດ້ · cannot reach the API. Is edoc-api running?', 0);
  }
  const json = (await res.json().catch(() => null)) as (ApiEnvelope<T> & { message?: string | string[] }) | null;
  if (!res.ok || !json || json.success === false) {
    const raw = json?.message ?? res.statusText;
    const msg = Array.isArray(raw) ? raw.join(' · ') : String(raw);
    if (res.status === 401) auth.token = null;
    throw new ApiError(msg, res.status);
  }
  return { data: json.data, message: json.message };
}

/** Body the API expects for POST/PATCH /documents */
function payload(d: Draft) {
  const amount = d.amount.trim() === '' ? null : Number(d.amount.replace(/,/g, ''));
  return {
    org_unit_id: d.org_unit_id ?? undefined,
    title: d.title,
    secrecy: d.secrecy,
    access_code: d.access_code || undefined,
    doc_level: d.doc_level,
    is_urgent: d.is_urgent,
    amount,
    currency: amount === null ? null : d.currency,
    folder_id: d.folder_id,
    content: d.content,
    form_data: { layout: d.layout },
    route: d.route.filter((s) => s.length).map((position_ids) => ({ position_ids })),
  };
}

export const api = {
  login: (email: string, password: string) =>
    call<{ accessToken: string; user?: { full_name: string } }>('POST', '/auth/login', { email, password }),
  me: () => call<{ id: number; full_name: string; email: string; permissions: string[] }>('GET', '/auth/me'),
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
  cancel: (id: number) => call<{ id: number; status: string }>('DELETE', `/documents/${id}`),
  mine: (q: { status?: string; search?: string } = {}) => {
    const p = new URLSearchParams({ limit: '100', sort: 'desc' });
    if (q.status) p.set('status', q.status);
    if (q.search) p.set('search', q.search);
    return call<Paginated<DocumentView>>('GET', `/documents?${p}`);
  },
  one: (id: number) => call<DocumentView>('GET', `/documents/${id}`),
  createFolder: (name_lo: string) => call<Folder>('POST', '/folders', { name_lo }),
};
