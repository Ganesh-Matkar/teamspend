# TeamSpend

**Team expense tracking with role-based access control.** Create a workspace, invite your team as admins, managers or members, submit expenses, and run them through an approval workflow.

Built with the MERN stack and TypeScript end to end.

![CI](https://github.com/Ganesh-Matkar/teamspend/actions/workflows/ci.yml/badge.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)

![Manager dashboard](docs/dashboard.png)

## Features

- **Multi-tenant workspaces.** A user can belong to many workspaces, with a different role in each.
- **Role-based access control.** One permission table ([`server/src/lib/roles.ts`](server/src/lib/roles.ts)) decides what each role can do, enforced by middleware on every route.
- **Approval workflow.** Members submit, managers and admins approve or reject with a note. Nobody can review their own expense, and reviewed expenses are locked.
- **Data isolation.** Members only ever see their own expenses. Non-members get a 404 for a workspace, so ids can't be probed.
- **Dashboard.** Totals by status and approved spend by category, computed with MongoDB aggregation pipelines.
- **Filtering and pagination** on the server, by status, category and date range.
- **Production touches.** JWT auth, bcrypt hashing, zod validation on every input, Helmet, CORS, rate-limited auth routes, money stored in minor units, compound indexes, graceful shutdown.

| Permission | Admin | Manager | Member |
| --- | :---: | :---: | :---: |
| Submit expenses | ✅ | ✅ | ✅ |
| See everyone's expenses | ✅ | ✅ | Own only |
| Approve / reject | ✅ | ✅ | ❌ |
| Add, remove and change roles of members | ✅ | ❌ | ❌ |
| Rename / delete workspace | ✅ | ❌ | ❌ |

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Router |
| Backend | Node.js, Express 5, TypeScript, Mongoose, zod, JSON Web Tokens, bcrypt |
| Database | MongoDB |
| Testing | Vitest, Supertest, mongodb-memory-server |
| DevOps | Docker, Docker Compose, nginx, GitHub Actions |

## Architecture

```
client/  React SPA ──fetch /api──▶  server/  Express API ──▶ MongoDB
                                      │
                                      ├─ requireAuth        verify JWT
                                      ├─ loadWorkspace      resolve caller's role (404 for outsiders)
                                      ├─ requirePermission  check the permission table
                                      └─ validate           zod-parse body / query / params
```

## Getting started

**With Docker** (needs only Docker):

```bash
docker compose up --build
# open http://localhost:8080
```

**Locally** (needs Node 20+ and MongoDB on localhost:27017):

```bash
npm install
cp server/.env.example server/.env
npm run seed --workspace server   # optional demo data
npm run dev                       # API on :4000, app on :5173
```

Demo logins after seeding: `admin@demo.dev`, `manager@demo.dev`, `member@demo.dev`, all with password `password123`.

## Testing

```bash
npm test                                   # spins up an in-memory MongoDB
npm run test:coverage --workspace server   # with a coverage report
```

The API suite covers auth, workspace membership rules, every role boundary, the review workflow, filtering, pagination and the summary aggregation.

## API overview

| Method | Route | Who |
| --- | --- | --- |
| `POST` | `/api/auth/register`, `/api/auth/login` | Anyone |
| `GET` | `/api/auth/me` | Signed in |
| `GET` `POST` | `/api/workspaces` | Signed in |
| `GET` `PATCH` `DELETE` | `/api/workspaces/:id` | Member / admin / admin |
| `POST` | `/api/workspaces/:id/members` | Admin |
| `PATCH` | `/api/workspaces/:id/members/:userId` | Admin (not on yourself) |
| `DELETE` | `/api/workspaces/:id/members/:userId` | Admin (or yourself, to leave) |
| `GET` `POST` | `/api/workspaces/:id/expenses` | Member |
| `GET` | `/api/workspaces/:id/expenses/summary` | Member |
| `GET` `PATCH` `DELETE` | `/api/workspaces/:id/expenses/:expenseId` | Submitter (admins can delete) |
| `POST` | `/api/workspaces/:id/expenses/:expenseId/review` | Manager, admin |

## Roadmap

- Receipt uploads to object storage
- Email invites for people without an account
- CSV export and monthly budget limits per category
- Refresh tokens in httpOnly cookies

## License

MIT
