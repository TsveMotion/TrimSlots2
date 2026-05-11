<h1 align="center">TrimSlots</h1>

<p align="center">
  <b>A comprehensive barber shop booking system.</b><br/>
  Multi-role platform for shop owners, staff, and customers — bookings, Stripe payments, staff scheduling, and customer management in one place.
</p>

<p align="center">
  <img alt="Next.js"    src="https://img.shields.io/badge/Next.js-14-000000?style=for-the-badge&logo=nextdotjs"/>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white"/>
  <img alt="Stripe"     src="https://img.shields.io/badge/Stripe-635BFF?style=for-the-badge&logo=stripe&logoColor=white"/>
  <img alt="MongoDB"    src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white"/>
  <img alt="Tailwind"   src="https://img.shields.io/badge/Tailwind-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white"/>
</p>

---

## What it is

TrimSlots is a booking platform built for independent barber shops who want to take online bookings without paying per-cover platform fees. It's a multi-role Next.js app — shop owners run the admin, staff manage their own schedule, and customers book through a clean public storefront.

This is the **v2 build** — a full rewrite of the original TrimSlots prototype, with Stripe payments, real auth, and a proper role-based dashboard.

## Roles &amp; areas

| Area | For | Key features |
|---|---|---|
| `app/admin` | Shop owner | Manage staff, services, opening hours, view all bookings, view revenue |
| `app/staff` | Individual barber | View own calendar, accept/cancel bookings, manage personal availability |
| `app/customer` | End customer | View own bookings, reschedule, cancel |
| `app/book` | Anyone | Public booking funnel — pick service → staff → time → pay |
| `app/business` | Onboarding | Self-serve shop signup &amp; setup |
| `app/auth` | All | Sign in / sign up with NextAuth (email + JWT) |

## Features

- **Stripe Checkout** for booking deposits and full-fee captures — funds go directly to the shop's Stripe account
- **Multi-staff scheduling** with per-staff availability windows
- **Service catalogue** with custom durations, prices, and staff-restrictions
- **Customer accounts** — track booking history, reschedule, no-show flagging
- **Role-based access** — separate admin, staff, and customer dashboards with NextAuth + JWT
- **Recharts dashboards** for revenue, booking volume, no-show rates
- **Email notifications** via React Hot Toast (in-app) + transactional email hooks
- **Date handling** with `date-fns` — proper timezone-aware booking slots
- **Form validation** with `react-hook-form`
- **Headless UI + Heroicons + Lucide** for consistent components

## Tech stack

- **Framework**: Next.js 14 (App Router) + TypeScript
- **Auth**: NextAuth.js + JWT + bcryptjs
- **Database**: MongoDB (Mongoose) + Supabase (auth + edge data)
- **Payments**: Stripe (Checkout + Webhooks)
- **UI**: Tailwind CSS, Headless UI, Lucide, Heroicons
- **Forms**: React Hook Form
- **Charts**: Recharts
- **Notifications**: React Hot Toast

## Run locally

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env.local
# fill in: MONGODB_URI, NEXTAUTH_SECRET, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
# NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, SUPABASE_URL, SUPABASE_ANON_KEY

# 3. Run
npm run dev
# → open http://localhost:3000
```

Use the auth flow to register your first user — promote them to `admin` in the database to access the shop owner area.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev`        | Local dev server on port 3000 |
| `npm run build`      | Production build |
| `npm run start`      | Run the built app |
| `npm run lint`       | ESLint |
| `npm run type-check` | TypeScript check, no emit |

## Built by

[**TsvWeb**](https://tsvweb.com) — Birmingham, UK web design &amp; development studio. We build fast, conversion-focused websites for businesses across the UK and beyond.

## Licence

MIT
