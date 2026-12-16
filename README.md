# MoneyMate

A personal finance tracker for Android and iOS. Track income and expenses, set monthly category budgets, automate recurring bills, and see where your money goes, with data stored per user in Supabase and an offline-tolerant sync queue for transactions.

Built with Expo (SDK 58), React Native 0.88, TypeScript, Supabase and TanStack Query.

> **Release status:** feature-complete and fully tested at the logic level (lint, typecheck, 203 unit and component tests, and Android/iOS JavaScript bundling all pass). It has **not** yet been verified as a signed store build or run on physical devices, so it is not claimed to be production-ready. See [Release status](#release-status) for exactly what has and has not been verified.

## Screenshots

Add screenshots to `docs/screenshots/` and they will render here. Capture them from a preview build.

| Home | Transactions | Budgets |
| --- | --- | --- |
| ![Home](docs/screenshots/home.png) | ![Transactions](docs/screenshots/transactions.png) | ![Budgets](docs/screenshots/budgets.png) |

| Analytics | Recurring | Profile (dark mode) |
| --- | --- | --- |
| ![Analytics](docs/screenshots/analytics.png) | ![Recurring](docs/screenshots/recurring.png) | ![Profile](docs/screenshots/profile-dark.png) |

## Main features

- **Authentication:** email and password sign-up, sign-in, forgot and reset password through a deep link, change password, secure session storage on the device.
- **Dashboard:** greeting, balance and income/expense summary, quick actions and recent activity.
- **Transactions:** create, edit, delete, search and filter income and expenses, with date pickers and category selection.
- **Budgets:** monthly budget per category with progress and over-budget indicators.
- **Analytics:** income vs expense and spending-trend charts, plus a category breakdown, filterable by period.
- **Recurring transactions:** daily, weekly, monthly or yearly schedules. Occurrences are generated in Postgres and are idempotent, so they are not duplicated.
- **Notifications:** budget approaching or exceeded, upcoming recurring expense and monthly summary alerts, with per-type preferences. Delivered locally, with optional Expo push dispatch.
- **Offline-tolerant sync:** transaction changes made while offline are queued and replayed. Conflicts are surfaced and the user chooses to keep or discard their change.
- **Design system:** Material Design 3 (React Native Paper) with a navy and teal brand theme, light and dark mode, responsive layout, virtualized lists, skeleton, empty and error states.

## Technology stack

| Area | Choice |
| --- | --- |
| Framework | Expo SDK 58, React Native 0.88, React 19, New Architecture |
| Language | TypeScript (strict) |
| Navigation | Expo Router (file-based routes, typed routes) |
| UI | React Native Paper (MD3), `react-native-gifted-charts`, `expo-linear-gradient` |
| Server state | TanStack Query |
| Client state | Zustand |
| Forms and validation | React Hook Form with Zod |
| Backend | Supabase (Auth, Postgres, Row Level Security, Edge Function, `pg_cron`) |
| Storage | `expo-secure-store` for the session, AsyncStorage for the offline queue and cache |
| Notifications | `expo-notifications` |
| Testing | Jest 30, `jest-expo`, React Native Testing Library |
| Quality | ESLint (flat config), Prettier, `tsc --noEmit` |
| Build and release | EAS Build with `development`, `preview` and `production` profiles |

## Application architecture

MoneyMate uses a feature-based layout. Routes in `app/` are thin and only compose screens. Domain logic lives in `src/features/*`, and infrastructure (Supabase client, storage) lives in `src/services`.

```text
┌───────────────────────────────────────────────┐
│ app/  (Expo Router screens: navigation only)  │
└──────────────────────┬────────────────────────┘
                       │
┌──────────────────────▼────────────────────────┐
│ src/features/<name>/                          │
│  components · hooks · services · schemas ·    │
│  stores · types                               │
└───────┬──────────────────────────┬────────────┘
        │                          │
┌───────▼──────────┐      ┌────────▼────────────┐
│ src/components   │      │ src/services        │
│ src/theme, hooks │      │ supabase · storage  │
└──────────────────┘      └────────┬────────────┘
                                   │
                          ┌────────▼────────────┐
                          │ Supabase            │
                          │ Auth · Postgres+RLS │
                          └─────────────────────┘
```

Key rules, documented in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md):

- Dependencies point downward only. Features never import other features, and services never import features or components.
- Supabase is called only from feature services and repositories, never from JSX.
- Server data flows through TanStack Query. Zustand holds only auth session state and cross-cutting preferences.
- Errors are normalized into `AppError` and shown through shared loading, empty and error components.

More detail, including engineering decisions, is in [`docs/PROJECT_SUMMARY.md`](docs/PROJECT_SUMMARY.md).

## Folder structure

```text
app/                    Expo Router routes ((auth), (tabs), budget, transaction, recurring, modal)
src/
  components/           Reusable UI: buttons, cards, charts, forms, common states
  config/               Environment parsing, QueryClient defaults
  constants/            App name, redirects
  features/
    auth/               Sign-in/up, reset password, route gates, session store
    transactions/       CRUD, filters, repository
    budgets/            Budgets and progress
    analytics/          Aggregations for charts
    dashboard/          Home summary
    recurring/          Schedules and screens
    notifications/      Preferences and delivery
    offline/            Sync queue, conflict handling, status banner
    settings/ profile/  Profile and preferences
    finance/ categories/ Shared finance models and demo data layer
  hooks/ providers/ services/ stores/ theme/ types/ utils/
supabase/
  migrations/           Schema, RLS, functions, hardening
  functions/            dispatch-notifications Edge Function
  tests/                SQL RLS isolation test
  seed.sql              Local development seed
tests/                  Jest tests (mirrors the src and app layout)
docs/                   Architecture, project summary, email templates
app.json                Static Expo config
app.config.ts           Per-environment name and application identifiers
eas.json                EAS Build profiles
```

## Installation

Requirements: Node.js 22 or newer, npm, and either the Android or iOS toolchain for local device builds. The project is set up for development builds (`expo-dev-client`) rather than Expo Go, so use `npx expo run:*` or an EAS `development` build.

```bash
git clone <your-repo-url> moneymate
cd moneymate
npm install
cp .env.example .env     # then fill in your Supabase values (PowerShell: Copy-Item .env.example .env)
```

Start the app:

```bash
npx expo start                # Metro dev server
npx expo run:android          # build and run a development build on Android
npx expo run:ios              # macOS only
```

## Environment setup

All variables are public (`EXPO_PUBLIC_*`) and are inlined into the app bundle. Never place a service-role or secret key in them.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL (origin only, no `/rest/v1`) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Publishable or anon key |
| `EXPO_PUBLIC_APP_ENV` | `development`, `preview` or `production` |

`EXPO_PUBLIC_APP_ENV` also selects the app name and identifiers in `app.config.ts`:

| Environment | Display name | Bundle ID / package |
| --- | --- | --- |
| `development` | MoneyMate Dev | `com.moneymate.app.dev` |
| `preview` | MoneyMate Preview | `com.moneymate.app.preview` |
| `production` | MoneyMate | `com.moneymate.app` |

Each variant installs side by side on one device. `preview` and `production` fail at config time if the Supabase variables are missing, so a release can never silently fall back to the demo data layer. In development, if the variables are missing, the app runs against in-memory demo data.

`com.moneymate.app` is the current identifier. Change it in `app.json` to a reverse-domain you own before your first store submission, because it cannot be changed after publishing.

## Supabase configuration

1. Create a Supabase project and copy the project URL and publishable (anon) key into `.env`.
2. Apply the migrations in order, from the SQL editor or with the Supabase CLI:

   ```bash
   supabase link --project-ref <ref>
   supabase db push
   ```

3. In **Authentication → URL Configuration**, add the redirect URL used by the password reset deep link. Use `moneymate://**` for builds and the `exp://` URL printed by Metro for development.
4. Optionally paste the branded templates from [`docs/email-templates`](docs/email-templates/README.md) into **Authentication → Email Templates**.
5. For push delivery (optional), deploy the Edge Function and set its secret:

   ```bash
   supabase secrets set DISPATCH_SECRET=<long random value>
   supabase functions deploy dispatch-notifications
   ```

   Call it from a scheduler with `POST` and the header `x-dispatch-secret: <value>`. Without the secret it returns `401`.
6. Local notifications work without step 5. Push also requires an EAS project ID (see [Build instructions](#build-instructions)).

Review these Auth settings in the dashboard before release, because they live outside this repository: email confirmation required, leaked-password protection on, a sensible minimum password length, and the redirect allow-list limited to your own URLs.

## Database schema

Every table has Row Level Security enabled, and every policy restricts access to `auth.uid() = user_id` (or `id` for profiles).

| Table | Purpose | Notes |
| --- | --- | --- |
| `profiles` | One row per user | `id` references `auth.users`; display name and currency (default `MYR`) |
| `accounts` | Wallets and bank accounts | Type check: cash, bank, ewallet, credit, other |
| `categories` | Income and expense categories | Unique per user, name and type; defaults seeded on sign-up |
| `transactions` | Income, expense and transfer rows | `amount > 0`; unique `(user_id, client_id)` for idempotent offline retries; unique `(recurring_transaction_id, occurrence_date)` so a schedule never double-generates |
| `budgets` | Monthly category budgets | Unique `(user_id, category_id, month)` |
| `recurring_transactions` | Schedules | Frequency daily, weekly, monthly, yearly; start and end dates; active flag |
| `notification_preferences` | Per-user alert toggles | Budget alerts, recurring reminders, monthly summary |
| `push_tokens` | Expo push tokens | Unique per `(user_id, token)` |
| `notification_outbox` | Delivery queue | Unique `(user_id, dedupe_key)`, so each alert is delivered once; `sent_at` marks delivery |

Triggers enforce that a transaction, budget or schedule can only reference accounts and categories owned by the same user. Server-side functions (`generate_my_recurring_transactions`, `enqueue_my_finance_notifications`) are `security definer` with a fixed `search_path`, check `auth.uid()`, and are callable only by signed-in users. The scheduled jobs are not callable by clients. `pg_cron` runs the daily generation and enqueue job when the extension is available.

## Testing instructions

```bash
npm test                 # all Jest tests
npm run test:watch       # watch mode
npm run test:coverage    # coverage report in coverage/ (open coverage/index.html)
npm run lint             # ESLint
npm run typecheck        # tsc --noEmit
```

Tests live in `tests/` and mirror the `src/` and `app/` layout. They cover utilities, Zod schemas, stores, services and mappers, the offline sync engine, recurring schedule maths, analytics calculations, shared components, route screens, the Expo config per environment, and a security contract that reads the SQL migrations and sources.

Current figures: 44 suites and 203 tests pass. Overall line coverage is about 34%. Pure logic (utils, schemas, mappers, analytics, schedules) is covered much more heavily than screens and presentational components, which are the main gap.

Database isolation can be checked against a local or staging stack that has the migrations and `supabase/seed.sql` applied:

```bash
psql "$DATABASE_URL" -f supabase/tests/rls_isolation.sql
```

## Build instructions

Builds use EAS Build. Run EAS CLI with `npx eas-cli@latest <command>`.

One-time setup:

```bash
npx eas-cli@latest login
npx eas-cli@latest init                  # creates the EAS project and writes its ID into app config
npx eas-cli@latest env:create --environment preview     # EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY
npx eas-cli@latest env:create --environment production  # same two variables for production
npx eas-cli@latest env:create --environment development
```

Profiles in `eas.json`:

| Profile | Use | Output |
| --- | --- | --- |
| `development` | Dev client for physical devices | Android APK, iOS internal build |
| `development-simulator` | Dev client for the iOS simulator | Simulator build |
| `preview` | Internal testing build | Android APK, iOS internal build |
| `production` | Store build with auto-incrementing build number | Android AAB, iOS store build |

```bash
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile preview --platform all
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --profile production --platform android
```

iOS builds need an Apple Developer account. Internal iOS builds need registered devices. Store builds are submitted with `eas submit` once App Store Connect is configured. Permissions are minimal: the Android build blocks storage and overlay permissions it does not use, and iOS declares no usage-description permissions because the app does not use the camera, photos or location. Notification permission is requested at runtime.

## Release status

Verified so far:

- `npm run lint` and `npm run typecheck` are clean.
- All 203 tests pass.
- `npx expo-doctor` passes all 20 checks.
- The JavaScript bundles for both Android and iOS compile in production mode.
- Native config generates correctly for Android (`expo prebuild`) and iOS config resolves (identifiers, display name, encryption declaration, URL schemes).
- `npm audit --omit=dev` reports no high or critical issues. The remaining moderate advisories are in build and test tooling.

Not yet verified, and required before calling it production-ready:

- A signed Android build (`eas build --profile production --platform android`) installed and smoke-tested on a device.
- An iOS build (these cannot be built on Windows) and a TestFlight run.
- The Supabase Auth dashboard settings listed above, and a run of `supabase/tests/rls_isolation.sql` against your own project.
- A manual check of the notification and offline-sync flows on real devices.

## Future improvements

- Raise automated coverage of screens and forms, and add end-to-end tests (Maestro).
- Multi-account transfers with balance reconciliation.
- Receipt capture and CSV export or import.
- Multi-currency support with exchange rates.
- Biometric app lock.
- Crash and performance monitoring, such as Sentry or Expo Observe.
- Over-the-air updates with `expo-updates`.
- Localization and accessibility audit with screen-reader testing.
- Home-screen widgets.

## License

See [LICENSE](LICENSE).
