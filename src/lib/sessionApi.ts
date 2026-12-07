export const SESSION_CHANGE_EVENT = 'newspulse:session-change';

export async function sessionFetch(path: string, init: RequestInit & { notifyExpiry?: boolean } = {}): Promise<Response> {
  const { notifyExpiry = true, ...options } = init;
  const response = await fetch(path, { ...options, credentials: 'same-origin', cache: 'no-store' });
  if (notifyExpiry && response.status === 401) window.dispatchEvent(new Event(SESSION_CHANGE_EVENT));
  return response;
}
