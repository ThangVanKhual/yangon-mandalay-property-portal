# Project instructions

This repository is a web-first property portal for Yangon and Mandalay. Keep changes aligned with the existing architecture and user request; avoid unrelated rewrites.

## Project map

- `frontend/`: React 19, TypeScript, Vite, React Router, TanStack Query, React Hook Form, Zod, and Tailwind CSS v4.
- `frontend/src/App.tsx`: route-level pages and current application flows. Extract reusable pieces into named components as this file grows; avoid adding more dense, compressed JSX.
- `frontend/src/components/`: shared UI, including the existing button, input, card, badge, and listing-card components.
- `frontend/src/lib/api.ts`: API types, session helpers, URL helpers, and the shared `api()` client.
- `frontend/src/i18n.tsx`: English, Burmese, and Zomi language state and translations.
- `backend/`: Express, TypeScript, Prisma, and SQLite. The API is served under `/api/v1`.
- `mobile/`: placeholder only; do not assume a mobile app implementation exists.

## React and TypeScript

- Use function components and named custom Hooks. Follow the Rules of Hooks: call Hooks unconditionally at the top level of a component or custom Hook.
- Keep component and Hook render logic pure. Do not mutate props, state, query data, or shared values. Do not perform fetches, storage writes, navigation, or DOM changes during render.
- Put user-triggered side effects in event handlers. Use `useEffect` only to synchronize with an external system; compute values from props/state during render instead of mirroring them into state with an Effect.
- Keep state minimal and local to the component that owns it. Use context for genuinely shared app state. Use `useMemo` only when a calculation is measurably expensive or stable identity is required.
- Preserve strict TypeScript settings. Prefer explicit domain types and `unknown` plus validation over adding `any`, non-null assertions, or casts. Do not weaken compiler options to make a change pass.
- Use stable IDs as React list keys. Avoid array indexes when items can be inserted, removed, filtered, or reordered.
- Prefer small, named components with clear props. Keep data fetching, form state, and rendering responsibilities understandable; extract repeated behavior rather than copying it.

## Existing frontend patterns

- Use TanStack Query for server state. Give each query a stable, descriptive key; keep its request in `queryFn`; expose loading, empty, and error states; invalidate or refetch affected queries after mutations.
- Use the shared `api()` helper from `frontend/src/lib/api.ts` rather than duplicating fetch headers, token refresh, and error handling.
- Build forms with React Hook Form and Zod, following the typed schema pattern already used in `App.tsx`. Show field and submission errors accessibly.
- Use React Router `Link`/`useNavigate` for in-app navigation. Use full-page browser navigation only when a real document reload is intended.
- Reuse `frontend/src/components/ui/` primitives and `ListingCard` before adding new visual components or dependencies.
- Keep translation strings in `i18n.tsx`; do not translate by mutating the DOM. Scope language-specific typography to the active `html[lang]`. Burmese needs a Myanmar-capable font and room for its glyphs; check headings and controls as well as body text.
- The frontend loads `index.css`, then `styles.css`, then `overrides.css`. Put new shared overrides in the intended layer and avoid scattered specificity hacks or broad `!important` rules.
- Keep layouts responsive and accessible: use semantic elements, associated form labels, useful image alt text, visible keyboard focus, and ARIA only when native HTML does not express the behavior.

## Backend and data safety

- Keep API validation and response shapes consistent with existing Zod schemas and frontend types. Update both sides deliberately when changing a contract.
- Do not expose secrets or commit local `.env` files. Use the checked-in `.env.example` files for configuration names.
- Database reset and migration commands can delete or alter local data. Inspect the target and ask before destructive resets unless the user explicitly requested them.

## Verification

- Frontend production build: `npm --prefix frontend run build`.
- Backend TypeScript build: `npm --prefix backend run build`.
- Backend API tests: `npm --prefix backend test` (uses a throwaway SQLite database per test file).
- Start both development services from the repository root with `npm run dev`.
- Run checks appropriate to the changed area. The frontend package currently defines a build script but no test or lint script; do not invent command names.

## React references

- [Rules of React](https://react.dev/reference/rules)
- [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React Hooks ESLint plugin](https://react.dev/reference/eslint-plugin-react-hooks)
