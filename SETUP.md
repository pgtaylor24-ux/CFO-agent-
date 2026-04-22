# Prime Land Solutions OS — Local Setup Guide

## Prerequisites
- Node.js 20+
- Docker Desktop (for Postgres + Redis)
- A Supabase project (free tier works)
- Google Cloud project with OAuth + Gmail API enabled
- Anthropic API key

---

## 1. Clone & Install

```bash
git clone <repo-url>
cd pls-os
npm install
```

---

## 2. Environment Variables

```bash
cp .env.example .env
```

Fill in `.env`:

| Variable | Where to get it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project → Settings → API |
| `DATABASE_URL` | Supabase project → Settings → Database → Connection string (Transaction) |
| `DIRECT_URL` | Supabase project → Settings → Database → Connection string (Session) |
| `ANTHROPIC_API_KEY` | https://console.anthropic.com |
| `GOOGLE_CLIENT_ID` | Google Cloud Console → Credentials → OAuth 2.0 |
| `GOOGLE_CLIENT_SECRET` | Google Cloud Console → Credentials |
| `REDIS_URL` | `redis://127.0.0.1:6379` (local Docker) |
| `CRON_SECRET` | Any random string |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` |

---

## 3. Start Local Services (Postgres + Redis)

```bash
docker compose up -d
```

This starts:
- PostgreSQL on port 5432
- Redis on port 6379

---

## 4. Set Up Database

```bash
# Generate Prisma client
npm run db:generate

# Push schema to database
npm run db:push

# Seed with sample data
npm run db:seed
```

---

## 5. Run the App

**Terminal 1 — Web App:**
```bash
npm run dev
```
Open http://localhost:3000

**Terminal 2 — Background Workers:**
```bash
npm run worker
```

Workers run every 5 minutes checking:
- Follow-up sequences due
- Gmail inbox changes
- Daily digest (7am)

---

## 6. First Login

1. Go to http://localhost:3000
2. Sign in with **Google** (recommended — connects Gmail automatically)
3. OR use email/password (create user in Supabase Auth dashboard first)

After Google sign-in, go to **Settings** → click **"Renew Gmail Watch"** to enable inbox push notifications.

---

## 7. Supabase Auth Setup

In your Supabase project:

1. **Authentication → Providers → Google** — enable and add your OAuth credentials
2. **Authentication → URL Configuration:**
   - Site URL: `http://localhost:3000`
   - Redirect URLs: `http://localhost:3000/api/auth/callback`
3. **Authentication → Email** — enable email sign-in if desired

---

## 8. Google Cloud Setup (Gmail API)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or use existing)
3. Enable these APIs:
   - Gmail API
   - Google Calendar API
   - Google Drive API
4. Create OAuth 2.0 credentials:
   - Application type: Web application
   - Authorized redirect URI: `http://localhost:3000/api/auth/callback`
5. Copy Client ID and Secret to `.env`

For Gmail push notifications (optional for local dev):
- Create a Pub/Sub topic: `gmail-watch`
- Grant `gmail-api-push@system.gserviceaccount.com` the Publisher role
- Set `GMAIL_PUBSUB_TOPIC` in `.env`

> **Note:** For local development, Gmail sync also runs on the 5-minute worker cron, so push notifications are optional.

---

## 9. Using the App

### Daily workflow:
1. **Dashboard** → See today's jobs, hot leads, recent activity
2. **Leads → New Lead** → Add a new lead (takes ~30 seconds)
3. **Leads → [Lead]** → View timeline, create quote
4. **Quotes** → Mark quote as sent → follow-up sequence starts automatically
5. **Jobs** → Track job progress, stages, expenses
6. **Invoices** → Record payments
7. **Follow-Ups** → See active AI follow-up drafts, stop any manually
8. **Financials** → Review revenue, expenses, margins

### On mobile:
- Open http://localhost:3000 in mobile browser
- Bottom nav: Home, Leads, Add Lead (+), Jobs, Follow-Ups
- Works as a Progressive Web App — add to home screen

---

## 10. Useful Commands

```bash
npm run dev            # Start Next.js (port 3000)
npm run worker         # Start background workers
npm run db:studio      # Open Prisma Studio (visual DB browser)
npm run db:seed        # Re-seed sample data
npm run type-check     # TypeScript check
docker compose up -d   # Start Postgres + Redis
docker compose down    # Stop services
```

---

## Architecture

```
src/
├── app/              # Next.js App Router pages + API routes
│   ├── api/          # REST API endpoints
│   ├── leads/        # Lead pages
│   ├── quotes/       # Quote pages
│   ├── jobs/         # Job pages
│   ├── invoices/     # Invoice pages
│   ├── follow-ups/   # Follow-up queue
│   ├── expenses/     # Expense tracking
│   ├── financials/   # Financial overview
│   ├── activity/     # Audit log
│   └── settings/     # App settings
├── components/       # Reusable UI components
│   ├── layout/       # Shell, Sidebar, MobileNav
│   └── ui/           # Button, Input, Card, Badge, etc.
├── lib/              # External integrations
│   ├── prisma.ts     # Database client
│   ├── claude.ts     # AI generation
│   ├── gmail.ts      # Gmail API
│   └── utils.ts      # Helpers
├── services/         # Business logic
│   ├── leadService.ts
│   ├── quoteService.ts
│   ├── jobService.ts
│   ├── followUpService.ts
│   ├── gmailSyncService.ts
│   └── auditService.ts
└── workers/          # Background jobs (BullMQ)
    ├── followUpWorker.ts
    ├── gmailSyncWorker.ts
    └── dailyDigestWorker.ts

prisma/
├── schema.prisma     # Full data model
└── seed.ts           # Sample data
```

---

## What's in V1

- ✅ Authentication (Google OAuth + email/password)
- ✅ Lead intake form (manual entry)
- ✅ Lead pipeline (list + kanban views)
- ✅ Lead detail page with full timeline
- ✅ Quote records with status tracking
- ✅ Auto follow-up sequences (AI-generated via Claude)
- ✅ Gmail sync (inbound + outbound email logging)
- ✅ Follow-up stops automatically when reply detected
- ✅ Jobs table with stages
- ✅ Invoices + payment recording
- ✅ Expense tracking per job
- ✅ Financial overview + job profitability
- ✅ Mobile-friendly UI (responsive + PWA)
- ✅ Audit trail + activity log
- ✅ Background workers (BullMQ + Redis)

## Coming in V2

- Wave invoice sync
- Google Calendar sync
- Google Drive file storage
- PDF quote generation
- SMS alerts (Twilio)
- Client quote acceptance portal
- Revenue forecasting
- Equipment/crew tracker
