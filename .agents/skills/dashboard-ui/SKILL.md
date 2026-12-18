---
name: dashboard-ui
description: Build or review the dashboard's React interface, responsive Recharts visualizations, accessible controls, service table and loading or failure states.
---

# Design for the morning review

Start with [App.tsx](../../../client/src/App.tsx), [styles.css](../../../client/src/styles.css) and [the API helper](../../../client/src/api.ts). For the requested feature, identify what an operations lead should notice and what they can investigate next.

## Keep the view understandable

- Use Tailwind utilities in JSX. Keep shared tokens in the `@theme` block in [styles.css](../../../client/src/styles.css) and reuse common class lists from [ui.ts](../../../client/src/components/ui.ts). Only add custom CSS for styles Tailwind cannot express.
- Give the selected dates and service scope a visible home. Keep the service dropdown, date inputs, search and reset action together. Reset to the dataset bounds, including when today's date falls outside the file.
- Prioritize requests, error rate and recorded cost. Use thousands separators, consistent percentage precision and USD formatting. Display unavailable values as N/A. Preserve real zeros and the sign of credits.
- Use a daily requests line chart with labeled axes, readable ticks and tooltips. Leave gaps for missing points. Provide a text or table equivalent for keyboard and screen-reader users.
- Align table numbers for quick comparison. Show the strongest supported insight with dates and evidence. Keep data exclusions and assumptions accessible in expandable details.
- Use a light neutral background, white surfaces, dark text and restrained blue accents. Pair amber warnings and red adverse changes with words or icons.

## Check the interaction

Use one filter state across all views. Cancel or ignore stale requests if filters change rapidly. Keep loading, network failure with retry, no matches and insufficient insight coverage distinct.

Design for phone and desktop widths, keyboard use and reduced motion. Include visible focus, accessible names, readable chart labels and a reset path from empty results. Write interaction tests in `client/tests/`. Run tests or browser checks only when requested.
