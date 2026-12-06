# GRINDIT UP — Professional EdTech, Internship & Skill Development Platform

**Tagline:** *Learn Skills. Build Careers. Shape Your Future.*

Grindit Up is a full-stack Next.js (App Router + TypeScript) + PostgreSQL EdTech platform connecting **Students**, **Faculty/Mentors**, **Staff/Instructors**, and **Administrators** in one integrated system.

## Tech Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons, Recharts, React Hook Form + Zod.
- **Backend:** Next.js Server Route Handlers (`/api/**`), HTTP-only signed JWT sessions (`jose`), `bcryptjs` password hashing, server-side RBAC, rate limiting, audit logging.
- **Database:** PostgreSQL — runs locally out-of-the-box with embedded persistent **PGlite** (`./data/grindit-up-pg`) and deploys seamlessly to **Supabase PostgreSQL** via `DATABASE_URL` + SQL migrations (`database/migrations/001_init.sql`, `002_rls_policies.sql`).
- **Integrations:** Razorpay (order creation, HMAC-SHA256 verification, webhooks, refunds, transparent local test mode when keys are unset), Resend / Gmail SMTP email delivery with logs & retries, `pdfkit` + `qrcode` certificate generation & public QR verification.

## Quick Start
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open `http://localhost:3000`.

## Seeded Portal Accounts (Password: `GrinditUp@2026`)
| Portal | Route | Email |
|---|---|---|
| Admin #1 (jai) | `/admin` | `jaideepsaivamsimadhumohan@gmail.com` |
| Admin #2 (pavan) | `/admin` | `navaranpms@gmail.com` |
| Student | `/student` | `student@grinditup.edu` |
| Faculty / Mentor | `/faculty` | `mentor.rohan@grinditup.edu` |
| Staff / Instructor | `/staff` | `staff.web@grinditup.edu` |

## Key Routes
- **Public:** `/`, `/about`, `/courses`, `/courses/[slug]`, `/internships`, `/workshops`, `/mentors`, `/contact`, `/verify`, `/verify/SKL-2026-00001`, `/portfolio/aarav-sharma`
- **Auth & Enrollment:** `/login`, `/register`, `/forgot-password`, `/registration`
- **Portals:** `/admin`, `/student`, `/student/courses/[slug]`, `/faculty`, `/staff`

## Testing
```bash
npx vitest run
npm run build
```
