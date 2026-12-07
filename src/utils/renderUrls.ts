const MAX_URL_LENGTH = 2048;
export const MAX_PNG_DATA_URL_LENGTH = 1_400_000;
const controlCharacters = /[\u0000-\u001f\u007f]/;

export function normalizeHttpUrl(input: unknown): string | undefined {
  if (typeof input !== 'string') return;
  const value = input.trim();
  if (value.length > MAX_URL_LENGTH || !/^https?:\/\//i.test(value) || controlCharacters.test(value) || value.includes('\\')) return;

  try {
    const url = new URL(value);
    if (url.hostname && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

export function normalizePngDataUrl(input: unknown): string | undefined {
  if (typeof input !== 'string' || input.length > MAX_PNG_DATA_URL_LENGTH) return;
  return /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(input) ? input : undefined;
}

export function normalizeImageSrc(input: unknown): string | undefined {
  if (typeof input !== 'string') return;
  const value = input.trim();
  if (value.length <= MAX_URL_LENGTH && /^\/(?!\/)/.test(value) && !value.includes('\\') && !controlCharacters.test(value)) return value;
  return normalizeHttpUrl(value) ?? normalizePngDataUrl(value);
}
