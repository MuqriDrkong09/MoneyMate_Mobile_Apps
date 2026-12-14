# MoneyMate Architecture

MoneyMate uses a **feature-based** structure under `src/`, with **thin Expo Router screens** in the root `app/` folder.

## Mental model

```text
app/          → routes only (navigation + screen composition)
src/features/ → domain logic (auth, transactions, budgets, …)
src/services/ → infrastructure (Supabase, storage, shared API helpers)
src/components/ → reusable UI with no business rules
```

Dependency direction (never reverse these):

```text
app (routes)
  → features
  → components / hooks / stores / constants / theme
features
  → services / utils / types / config / components
services
  → config / types / utils
components
  → theme / constants / utils / types
```

Features must not import other features directly. Share through `components`, `services`, `types`, or `utils`.

---

## Directory responsibilities

### Root `app/` (Expo Router)

File-based routes only. Screens should:

- compose UI from `@/components` and `@/features`
- call feature hooks/services
- avoid embedding Supabase queries or business rules

Route groups:

- `(auth)` — sign-in / sign-up
- `(tabs)` — authenticated main app

### `src/providers/`

App-level composition that is **not** a route:

- providers (`AppProviders`)
- future bootstrap utilities

> Do **not** put non-route code under `src/app/`. Expo Router prefers `src/app` over root `app/` when both exist, so providers live in `src/providers/` and routes stay in root `app/`.

### `src/theme/`

Centralized MD3 design tokens (navy + teal brand):

- `colors`, `spacing`, `radii`, `elevation`, `typography`, `icons`
- `paperTheme` light/dark themes for React Native Paper

### `src/components/`

Reusable presentational UI (design system kit):

| Folder | Purpose |
|--------|---------|
| `buttons/` | `AppButton` variants |
| `common/` | Screen, section header, loading/empty/error, skeletons |
| `forms/` | `AppTextInput` + RHF `FormTextField` |
| `cards/` | Balance + transaction cards |
| `charts/` | Chart wrappers (future) |

No feature-specific API calls here.

### `src/features/<name>/`

One folder per product domain. Typical layout:

```text
features/auth/
  components/   # auth-only UI (optional)
  hooks/        # useAuth
  services/     # authService (API calls)
  stores/       # authStore (Zustand)
  schemas/      # Zod validation
  types/        # feature-local types
  index.ts      # public API barrel
```

Only export what other layers need from `index.ts`.

Planned features: `auth`, `dashboard`, `transactions`, `budgets`, `categories`, `analytics`, `settings`, `notifications`.

### `src/hooks/`

Shared hooks used by multiple features (e.g. `useColorScheme`). Feature-specific hooks stay inside that feature.

### `src/services/`

Infrastructure, not UI:

| Folder | Purpose |
|--------|---------|
| `supabase/` | Typed Supabase client |
| `storage/` | SecureStore / AsyncStorage adapters |
| `api/` | Shared error mapping helpers |

Feature services (e.g. `authService`) live under the feature and call these clients.

### `src/stores/`

Cross-cutting client state (e.g. preferred currency). Auth session lives in `features/auth/stores` because it is domain-owned.

### `src/types/`

Shared TypeScript models (`database`, `currency`, …). Feature-only types stay in `features/<name>/types`.

### `src/utils/`

Pure helpers: currency formatting, error normalization. No React, no network.

### `src/constants/`

App-wide constants: name, redirects, spacing, navigation colors.

### `src/theme/`

Material Design 3 palette + Paper themes (light/dark).

### `src/config/`

Environment parsing and app configuration (`env`, QueryClient defaults).

---

## Naming conventions

| Kind | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `BalanceCard.tsx` |
| Hooks | `use` + camelCase | `useAuth.ts` |
| Services | camelCase + `Service` | `authService.ts` |
| Stores | camelCase + `Store` | `authStore.ts` |
| Schemas | camelCase + `Schema` | `signUpSchema.ts` |
| Types/interfaces | PascalCase | `AuthCredentials` |
| Constants | SCREAMING_SNAKE or camel object | `APP_NAME`, `spacing` |

---

## Error, loading, and empty states

- **Errors:** normalize with `getErrorMessage` / `AppError` (`src/utils/errors.ts`) and `mapServiceError` in services.
- **Loading:** `LoadingState` from `@/components/common`.
- **Empty:** `EmptyState` from `@/components/common`.
- **Recoverable UI failures:** `ErrorState` with optional retry.

Screens should not invent one-off loading/empty layouts unless the UX is unique.

---

## Import aliases

Configured in `tsconfig.json` and `jest.config.js`:

| Alias | Maps to |
|-------|---------|
| `@/*` | `src/*` |
| `@routes/*` | `app/*` (rarely needed) |

Examples:

```ts
import { useAuth } from '@/features/auth';
import { supabase } from '@/services/supabase';
import { LoadingState } from '@/components/common';
```

---

## Avoiding circular dependencies

1. Routes import features; features never import routes.
2. Features never import other features — extract shared code upward.
3. Services never import features or components.
4. Prefer feature `index.ts` barrels for external consumers; inside a feature, import concrete files to avoid barrel cycles.

---

## Growth guidance

When adding a capability (e.g. transactions):

1. Put Zod schemas, services, hooks, and types under `src/features/transactions/`.
2. Keep the Expo screen in `app/(tabs)/transactions.tsx` thin.
3. Reuse `Screen`, `EmptyState`, `ErrorState`, `LoadingState`.
4. Call Supabase only from `features/.../services`, never from JSX files.
