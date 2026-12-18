# Service Usage Dashboard

Help an operations lead use ten minutes each morning to spot changes in traffic, reliability and cost across eight services. Make it easy to see which service deserves attention and what evidence supports that decision.

## Working in this repository

- Work from the repository root with Node.js 22.12+ and npm workspaces. Use `npm ci` for a fresh checkout and `npm run dev` to start both workspaces.
- Read the [skill index](./skills.md) and open the relevant `SKILL.md` files under `.agents/skills/`. Follow the links directly if your editor does not discover skills.
- Check [README.md](./README.md) and the current code before assuming a planned feature exists. Local copies of `question.md`, `project-plan.md` and `todo.md` are optional, Git-ignored context. Keep them out of commits.
- When asked to implement selected checklist items, stay within that scope. Mark only verified items complete in the local checklists when present. Keep each line of `todo.md` a single checkbox.

## Project boundaries

- Treat [service-usage.json](./service-usage.json) as immutable input. Never edit, reformat or regenerate it. Use in-memory fixtures for experiments and tests.
- Keep validation, conflict resolution and metric calculations in `server/src/`. Reuse the accepted records, diagnostics and coverage from the data loader. Keep the raw dataset off the public site.
- Build the interface in `client/src/` with React, Vite, Recharts and Tailwind CSS. Prefer Tailwind utilities and shared theme tokens. Write custom CSS only when Tailwind cannot express the styling. Use [the API helper](./client/src/api.ts) for requests so the local proxy and hosted API use the same code.
- Use strict TypeScript and ES modules. Validate external data as `unknown`, avoid `any` and unsafe assertions, and keep type-only imports grouped according to [ESLint](./eslint.config.mjs). Use `.js` extensions on relative server imports for NodeNext.
- Keep Vercel and Render independently buildable. Store deployment values in the hosts' environment settings. Anything under `VITE_` is public.

## Routine checks

- **Run only ESLint automatically.** After code edits, lint the changed TypeScript files together from the repository root, for example `npm exec -- eslint client/src/App.tsx server/src/app.ts`. Use `npm.cmd` if PowerShell blocks `npm.ps1`.
- Fix lint errors in the changed code and rerun ESLint on the affected files. Skip checks for questions and documentation-only changes.
- Run builds, TypeScript checks, Prettier, tests, data reports and browser checks only when the user explicitly requests them. This also applies to the workflows in `.agents/skills/`. Avoid `npm start` for routine verification because it runs a build.
- Leave CI and pre-commit automation in place. Report only checks that actually ran.
