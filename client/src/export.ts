import { percentagePoints } from './format';

import type { ServiceRow } from './dashboard';

export function exportServices(rows: ServiceRow[], from: string, to: string) {
  const header =
    'Service,From,To,Requests,Errors,Error rate (%),Cost (USD),Error rate change (pp),Observed days,Expected days';
  const lines = rows.map(({ service, metrics, comparison, coverage }) => {
    // Keep service names literal in spreadsheet applications.
    const name = /^[=+@-]/.test(service) ? `'${service}` : service;
    return [
      `"${name.replaceAll('"', '""')}"`,
      from,
      to,
      metrics?.totalRequests,
      metrics?.totalErrors,
      metrics?.errorRatePercent?.toFixed(2),
      metrics?.recordedCostUsd.toFixed(2),
      comparison.status === 'compared' ? percentagePoints(comparison.changePercentagePoints) : '',
      coverage.observedDays,
      coverage.expectedDays,
    ].join(',');
  });

  const csv = new Blob([[header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(csv);
  link.download = `services-${from}-to-${to}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
