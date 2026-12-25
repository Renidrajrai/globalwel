export type Role = 'CEO' | 'STAFF';

let csrf = '';
export const setCsrf = (token: string) => {
  csrf = token;
};

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  requestId?: string;
  details?: unknown;
  constructor(status: number, message: string, fields?: Record<string, string>, requestId?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.requestId = requestId;
    this.details = details;
  }
}

async function errorFrom(response: Response): Promise<ApiError> {
  if (response.status === 401 && csrf && location.pathname !== '/login') window.dispatchEvent(new Event('session-expired'));
  const data = await response.json().catch(() => null);
  return new ApiError(response.status, data?.error ?? 'Something went wrong. Try again.', data?.fields, data?.requestId, data?.details);
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = opts.method ?? 'GET';
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrf) headers['x-csrf-token'] = csrf;

  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) throw await errorFrom(res);
  return (await res.json().catch(() => null)) as T;
}

export async function uploadFile(file: File, profileFor?: number): Promise<{ id: number; originalFileName: string; mimeType: string; fileSize: string }> {
  const headers: Record<string, string> = { 'content-type': file.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name) };
  if (csrf) headers['x-csrf-token'] = csrf;
  const res = await fetch(profileFor ? '/api/files?profileFor=' + profileFor : '/api/files', { method: 'POST', credentials: 'include', headers, body: file });
  if (!res.ok) throw await errorFrom(res);
  const payload = (await res.json()) as { data: { id: number; originalFileName: string; mimeType: string; fileSize: string } };
  return payload.data;
}

export const downloadFile = (id: string | number, fallbackName = 'download') => downloadPath(`/files/${id}`, fallbackName);

export async function downloadPath(path: string, fallbackName: string) {
  const res = await fetch(`/api${path}`, { credentials: 'include' });
  if (!res.ok) throw await errorFrom(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function previewFile(id: string | number): Promise<{ url: string; mimeType: string; fileName: string }> {
  const res = await fetch(`/api/files/${id}`, { credentials: 'include' });
  if (!res.ok) throw await errorFrom(res);
  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), mimeType: blob.type || res.headers.get('content-type') || 'application/octet-stream', fileName: decodeURIComponent(res.headers.get('content-disposition')?.split('filename=')[1]?.replaceAll('"', '') || 'document') };
}
