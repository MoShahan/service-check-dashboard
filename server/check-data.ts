import { loadUsageData } from './src/data.js';

const dataset = process.argv[2] ?? 'october';
if (dataset !== 'october' && dataset !== 'november') {
  throw new Error('Choose october or november.');
}
const { diagnostics, coverage } = await loadUsageData(dataset);
console.log(JSON.stringify({ diagnostics, coverage }, null, 2));
