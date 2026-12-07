const credentialParameters = new Set([
  'accesskey', 'accesstoken', 'apikey', 'apitoken', 'auth', 'authorization', 'authtoken',
  'clientsecret', 'credential', 'credentials', 'idtoken', 'jwt', 'key', 'oauthtoken',
  'password', 'passwd', 'refreshtoken', 'secret', 'sig', 'signature', 'token',
  'xamzcredential', 'xamzsecuritytoken', 'xamzsignature', 'xgoogcredential', 'xgoogsignature',
]);

export const PUBLIC_CONFIG_URL_ERROR = 'Enter an HTTP or HTTPS URL without login details, tokens, or signed credentials.';

export function normalizePublicConfigUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value) return '';

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) return null;

  const fragment = url.hash.slice(1);
  const queryStart = fragment.indexOf('?');
  const fragmentParameters = new URLSearchParams(queryStart === -1 ? fragment : fragment.slice(queryStart + 1));
  const parameters = [...url.searchParams.keys(), ...fragmentParameters.keys()];
  const hasCredentials = parameters.some((name) => credentialParameters.has(name.toLowerCase().replace(/[^a-z0-9]/g, '')));
  return hasCredentials ? null : value;
}
