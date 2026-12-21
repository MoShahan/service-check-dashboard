import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

import express from 'express';

import { createApp } from './app.js';
import { getServerConfig } from './config.js';
import { loadUsageData } from './data.js';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) loadEnvFile(envFile);

const { host, port, clientOrigins, serveClient } = getServerConfig(process.env);
const [october, november] = await Promise.all([
  loadUsageData('october'),
  loadUsageData('november'),
]);
for (const [name, { diagnostics, coverage }] of Object.entries({ october, november })) {
  console.info(
    `Usage data (${name}): ${diagnostics.acceptedRows}/${diagnostics.inputRows} rows accepted, ` +
      `${coverage.observedServiceDays}/${coverage.expectedServiceDays} service-days covered`,
  );
}
const app = createApp(october, clientOrigins, november);

if (serveClient) {
  app.use(express.static(fileURLToPath(new URL('../client/', import.meta.url))));
}

app.listen(port, host, (error) => {
  if (error) {
    console.error(`Unable to listen on ${host} port ${port}: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Server listening on ${host} port ${port}`);
});
