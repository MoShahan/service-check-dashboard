export function resolveApiBaseUrl(value?: string, target: 'local' | 'vercel' = 'local') {
  const base = value?.trim().replace(/\/+$/, '');
  if (target === 'local' && (!base || base === '/api')) return '/api';

  const url = base ? URL.parse(base) : null;
  if (target === 'vercel' && url?.protocol !== 'https:') {
    throw new Error('Set VITE_API_BASE_URL in Vercel to the HTTPS URL of the Render API');
  }
  if (
    !url ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('VITE_API_BASE_URL must be /api or a public HTTP or HTTPS API URL');
  }

  return url.pathname === '/' ? `${url.origin}/api` : url.href;
}
