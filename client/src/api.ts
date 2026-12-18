import { useEffect, useState } from 'react';
import { z } from 'zod';

export function apiUrl(path: `/${string}`) {
  return `${import.meta.env.VITE_API_BASE_URL ?? '/api'}${path}`;
}

export const healthSchema = z.object({ status: z.literal('ok') });

type Result<T> = { data: T; error: null } | { data: null; error: string };

async function load<T>(
  path: `/${string}`,
  schema: z.ZodType<T>,
  signal: AbortSignal,
): Promise<Result<T>> {
  const response = await fetch(apiUrl(path), { signal });
  if (!response.ok) {
    const error =
      response.status === 400
        ? 'Check the service and date filters, or reset them to see all services.'
        : 'The server could not load the data. Please try again.';
    return { error, data: null };
  }

  const body: unknown = await response.json();
  const result = schema.safeParse(body);
  return result.success
    ? { data: result.data, error: null }
    : { data: null, error: 'The server returned incomplete or unexpected data.' };
}

export function useApi<T>(
  path: `/${string}` | null,
  schema: z.ZodType<T>,
  revision: number,
  delay = 0,
) {
  const key = `${revision}:${path}`;
  const [response, setResponse] = useState<{ key: string; result: Result<T> }>();

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    const send = () => {
      void load(path, schema, signal)
        .then((result) => {
          if (!signal.aborted) setResponse({ key, result });
        })
        .catch((reason: unknown) => {
          if (signal.aborted) return;
          const error =
            reason instanceof SyntaxError
              ? 'The API response could not be read. Check the server connection and retry.'
              : 'Could not reach the API. Check your connection and try again.';
          setResponse({ key, result: { error, data: null } });
        });
    };
    const timer = delay ? window.setTimeout(send, delay) : undefined;
    if (!delay) send();
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [delay, key, path, schema]);

  // Hide the previous selection immediately, before the next effect starts.
  return response?.key === key ? response.result : { data: null, error: null };
}
