import { loadUsageData } from './src/data.js';

const { diagnostics, coverage } = await loadUsageData();
console.log(JSON.stringify({ diagnostics, coverage }, null, 2));
