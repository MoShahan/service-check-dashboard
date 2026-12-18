function parseOrigin(value: string, key: string, isRender: boolean) {
  const url = URL.parse(value.trim());
  if (
    !url ||
    !['http:', 'https:'].includes(url.protocol) ||
    (isRender && url.protocol !== 'https:') ||
    url.hostname.includes('*') ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      `${key} must contain exact ${isRender ? 'HTTPS' : 'HTTP or HTTPS'} origins without paths`,
    );
  }

  return url.origin;
}

export function getServerConfig(env: NodeJS.ProcessEnv) {
  const isRender = env.RENDER === 'true';
  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const clientOrigin = env.CLIENT_ORIGIN?.trim();
  if (isRender && !clientOrigin) {
    throw new Error('Set CLIENT_ORIGIN in Render to the HTTPS origin of the Vercel frontend');
  }

  const clientOrigins = clientOrigin ? [parseOrigin(clientOrigin, 'CLIENT_ORIGIN', isRender)] : [];
  if (env.PREVIEW_ORIGINS?.trim()) {
    for (const origin of env.PREVIEW_ORIGINS.split(',')) {
      clientOrigins.push(parseOrigin(origin, 'PREVIEW_ORIGINS', isRender));
    }
  }

  const production = isRender || env.NODE_ENV === 'production';
  return {
    port,
    host: env.HOST?.trim() || (production ? '0.0.0.0' : '127.0.0.1'),
    clientOrigins,
    serveClient: !isRender,
  };
}
