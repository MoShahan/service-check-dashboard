export function apiUrl(path: `/${string}`) {
  return `${import.meta.env.VITE_API_BASE_URL ?? '/api'}${path}`;
}

export async function checkHealth(signal: AbortSignal) {
  const response = await fetch(apiUrl('/health'), { signal });
  if (!response.ok) return false;

  const data: unknown = await response.json();
  return typeof data === 'object' && data !== null && 'status' in data && data.status === 'ok';
}
