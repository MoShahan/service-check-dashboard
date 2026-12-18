# Service Usage Dashboard

A portfolio-focused operations dashboard built with React, Vite, Express and strict TypeScript.

## Current status

The project scaffold includes a React page, an Express health endpoint, workspace scripts and quality checks. The dashboard analytics, filters and charts are planned in [project-plan.md](./project-plan.md).

## Getting started

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Vite proxies API requests to the Express server at http://127.0.0.1:3001.

To build and serve the production application with one command after installation:

```sh
npm start
```

Open http://127.0.0.1:3001. Set `PORT` to change the Express port for production.

## Quality checks

| Command                                          | Purpose                             |
| ------------------------------------------------ | ----------------------------------- |
| `npm run lint`                                   | Lint both workspaces                |
| `npm run lint:frontend` / `npm run lint:backend` | Lint a single workspace             |
| `npm run typecheck`                              | Check TypeScript in both workspaces |
| `npm test`                                       | Run all tests                       |
| `npm run test:frontend` / `npm run test:backend` | Run tests for one workspace         |
| `npm run format`                                 | Format project files                |
| `npm run format:check`                           | Check formatting                    |
| `npm run build`                                  | Build the client and server         |

Husky runs lint-staged on pre-commit. Staged TypeScript files are formatted and linted. GitHub Actions runs separate quality jobs in `.github/workflows/quality.yml`.

## Project structure

- `client/` — React application and frontend tests
- `server/` — Express application and backend tests
- `service-usage.json` — original source dataset
- `question.md` — assignment brief
- `project-plan.md` — implementation checklist and data-handling decisions

## Data handling

The original JSON will remain unchanged. The planned processing removes exact duplicates, flags ambiguous service records, preserves missing latency and documents negative costs. See the plan for details.
