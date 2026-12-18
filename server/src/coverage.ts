type ServiceDay = { service: string; date: string };

export function calendarDates(from: string | null, to: string | null): string[] {
  const calendar: string[] = [];
  if (!from || !to) return calendar;

  const end = Date.parse(to);
  for (let time = Date.parse(from); time <= end; time += 86_400_000) {
    calendar.push(new Date(time).toISOString().slice(0, 10));
  }
  return calendar;
}

export function getCoverage(sourceDays: ServiceDay[], records: ServiceDay[]) {
  const dates = sourceDays.map(({ date }) => date).sort();
  const from = dates.at(0) ?? null;
  const to = dates.at(-1) ?? null;
  const calendar = calendarDates(from, to);

  // Multiple regions on the same date count as one observed day for the service.
  const observed = new Map<string, Set<string>>();
  for (const { service } of sourceDays) {
    if (!observed.has(service)) observed.set(service, new Set());
  }
  for (const { service, date } of records) {
    observed.get(service)?.add(date);
  }

  const byService = Array.from(observed, ([service, days]) => ({
    service,
    observedDays: days.size,
    missingDates: calendar.filter((day) => !days.has(day)),
  })).sort((a, b) => a.service.localeCompare(b.service));

  return {
    from,
    to,
    calendar,
    days: calendar.length,
    expectedServiceDays: calendar.length * byService.length,
    observedServiceDays: byService.reduce((sum, entry) => sum + entry.observedDays, 0),
    byService,
  };
}
