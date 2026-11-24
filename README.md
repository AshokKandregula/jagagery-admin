# Verified Anakapalli Jaggery — Mill Console (Admin)

React + TypeScript + Vite operations console. Talks to the Django API (`jagagery-backend`).

## Run it
```bash
npm install
npm run dev          # http://localhost:5174  (proxies /api -> http://localhost:8000)
```

## What's built (foundation)
- Design (`src/styles.css`) — calm, dense, task-first (design 3k).
- Overview dashboard shell: sidebar nav, KPI cards, and a **live Products table** from the API.

## Remaining (per design system)
Staff authentication, the order queue (needs backend staff endpoints), the lot record /
compliance screen (production log, lab & licence, allocated-to-SKUs, publish gate),
inventory, wholesale quotes, and discounts management.

> Note: order/lot/compliance data needs staff-scoped API endpoints on the backend
> (currently only the public catalog + customer-scoped endpoints exist). Until then the
> mill can use Django admin at `/admin/` for those.
