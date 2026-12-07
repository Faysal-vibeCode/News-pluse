import { sessionFetch } from './sessionApi';

export function fetchGemini(path: `/api/ai/${string}`, init: RequestInit): Promise<Response> {
  return sessionFetch(path, init);
}
