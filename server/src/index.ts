import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import express from 'express';

import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const app = createApp();
const clientDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../client');

app.use(express.static(clientDirectory));

app.listen(port, '127.0.0.1', () => {
  console.log(`Server listening on http://127.0.0.1:${port}`);
});
