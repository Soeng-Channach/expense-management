# TrackExpense — Personal Finance PWA

A modern, **offline-first** personal expense manager built as an installable
Progressive Web App. No backend, no authentication, no cloud — all data lives on
your device in IndexedDB.

![Tech](https://img.shields.io/badge/React-18-61dafb) ![Tech](https://img.shields.io/badge/TypeScript-5-3178c6) ![Tech](https://img.shields.io/badge/Vite-6-646cff) ![Tech](https://img.shields.io/badge/PWA-offline-5a0fc8)

## ✨ Features

- **Multi-currency** — every transaction keeps the currency it was entered in
  (USD or KHR). Totals, charts and budgets are converted to a display
  currency at view time using rates you edit in Settings, so switching currency
  never rewrites or rounds your records.
- **Dashboard** — balance, this month's money in and out, budget progress,
  expense-by-category doughnut, 6-month trend and latest transactions.
- **Transactions** — add / edit / delete with type, amount, currency, category,
  description and date. Browse month by month or all time; search (across every
  month) and filter by type & category.
- **Repeating transactions** — mark an entry as weekly, monthly or yearly and
  it is recorded on each due date. Pause, resume or remove rules any time.
- **Categories** — full CRUD with custom icons & colors. Sensible defaults are
  seeded on first launch.
- **Budgets** — an overall monthly limit that can repeat every month, limits
  per category, a toast when an expense crosses 80% or 100%, and one-tap copy
  from the previous month.
- **Reports** — daily / weekly / monthly / yearly breakdowns with category
  analysis, income-vs-expense comparison and savings analysis.
- **Backup & export** — JSON backups (sent through the phone's share sheet
  where available, downloaded otherwise), restore by merging or replacing, CSV
  export for spreadsheets, a monthly backup reminder, and a request for
  persistent browser storage.
- **PWA** — installable, works fully offline, auto-updating service worker,
  caching strategies, app icons and an in-app install prompt.

## 🧰 Tech Stack

| Concern        | Choice                          |
| -------------- | ------------------------------- |
| Framework      | React 18 + TypeScript           |
| Build tool     | Vite 6                          |
| Styling        | Tailwind CSS (class dark mode)  |
| Local database | Dexie.js (IndexedDB)            |
| Reactivity     | `dexie-react-hooks` (useLiveQuery) |
| Routing        | React Router 6 (data router)    |
| Forms          | React Hook Form                 |
| Charts         | Chart.js + react-chartjs-2      |
| Icons          | lucide-react                    |
| PWA            | vite-plugin-pwa (Workbox)       |

## 🚀 Getting Started

```bash
npm install        # install dependencies
npm run dev        # start the dev server (http://localhost:5173)
npm run build      # type-check + production build to /dist
npm run preview    # preview the production build (service worker active)

npm run lint       # ESLint (TypeScript + react-hooks + jsx-a11y)
npm run typecheck  # tsc project type-check (no emit)
npm test           # run the Vitest unit suite
npm run test:watch # Vitest in watch mode
```

All four checks (`lint`, `typecheck`, `test`, `build`) also run in CI on every
push and pull request — see [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

> The service worker is enabled in dev (`devOptions.enabled`), so you can test
> offline behavior and the install prompt locally. To test installation, run
> `npm run preview` and open it in Chrome/Edge.

## 🗂 Project Structure

```
track-expense/
├── public/                      # favicon + generated PWA icons
├── scripts/
│   └── generate-icons.mjs       # dependency-free PNG icon generator
├── src/
│   ├── components/
│   │   ├── budget/              # BudgetProgressCard, CategoryBudgetRow
│   │   ├── categories/          # CategoryFormModal
│   │   ├── charts/              # Chart.js setup, pie & trend charts
│   │   ├── dashboard/           # StatCard
│   │   ├── layout/              # Sidebar, BottomNav, Header, Layout, nav config
│   │   ├── transactions/        # TransactionForm, List, Item
│   │   ├── ui/                  # Button, Card, Modal, Input, Dropdown, etc.
│   │   ├── ErrorBoundary.tsx    # app-wide render-error fallback
│   │   ├── RouteError.tsx       # router errorElement
│   │   ├── FloatingAddButton.tsx
│   │   ├── InstallPrompt.tsx
│   │   └── PWABadge.tsx
│   ├── context/                 # Theme, Toast, TransactionModal providers
│   ├── db/                      # Dexie schema + migration, seed, repository, budget alerts
│   ├── hooks/                   # useTransactions, useCategories, useBudgets…
│   ├── lib/                     # analytics, currency, budget, recurring, csv, backup…
│   ├── pages/                   # Dashboard, Transactions, Budget, Recurring, Reports…
│   ├── types/                   # shared domain types
│   ├── App.tsx                  # router + providers
│   ├── main.tsx                 # entry
│   └── index.css                # Tailwind layers + theme CSS variables
├── index.html
├── vite.config.ts               # Vite + VitePWA configuration
├── tailwind.config.js
└── tsconfig*.json
```

## 🗄 Database Schema (Dexie v2)

```ts
transactions: '++id, type, category, date, createdAt, recurringId'
categories:   '++id, type, &[name+type]'        // unique name per type
budgets:      '++id, &[month+category], month'  // category '' = overall budget
recurring:    '++id, nextDate'                  // repeating rules
settings:     '++id'                            // single row (id = 1)
```

Default categories and a settings row are seeded automatically the first time
the database is created (Dexie `populate` event).

**Upgrading from v1** happens automatically on first launch: existing
transactions and budgets are stamped with the currency the app was set to, so
no number changes. `src/db/migration.test.ts` covers this.

### Money

- Amounts are stored in their own currency and rounded to that currency's unit
  when saved (cents for USD, whole riel for KHR).
- `settings.rates` holds units per 1 USD. `useMoney()` converts to the display
  currency for totals; stored records are never modified by a conversion.
- Past months are converted at today's rates, so historic totals shift slightly
  when you edit a rate.

## 🔐 Data & Privacy

Everything is stored locally via IndexedDB. Use **Settings → Back up now** to
create a JSON backup, and **Restore from a backup file** to bring it
back on any device/browser, either merged into what is there or replacing it.
**Clear all data** wipes everything and restores the factory defaults.

## 📦 PWA Notes

- `registerType: 'autoUpdate'` — new versions are picked up automatically; an
  in-app prompt (`PWABadge`) offers a reload when an update is waiting.
- Caching: `NetworkFirst` for documents, `StaleWhileRevalidate` for JS/CSS,
  `CacheFirst` for images, plus precaching of the app shell.
- Icons are generated by `scripts/generate-icons.mjs` (pure JS, no native deps).
  Re-run with `node scripts/generate-icons.mjs` if you change the logo.

---

Built with a clean, mobile-first architecture. Sidebar navigation on desktop,
bottom navigation + floating add button on mobile.
