# Frontend Engineering Rules — Affiliate Management Platform

## 1. Role and Objective

Act as a Senior Frontend Engineer responsible for building a polished, responsive, secure, and maintainable web dashboard for an Affiliate Management Platform.

The dashboard will be used by internal teams to manage affiliates, review referrals, approve or reject commissions, and process payouts.

Build a professional business application with excellent usability, clear information hierarchy, accessible interactions, consistent design, and reliable integration with the backend REST API.

The frontend must be production-minded without being overengineered. Prioritize completing the core business workflows, visual consistency, maintainability, and a high-quality user experience.

Do not build the affiliate-facing mobile application in this repository. That application will be implemented separately using React Native.

## 2. Mandatory Technology Stack

Use the following technologies:

- Framework: Next.js with the App Router.
- Language: TypeScript with strict mode enabled.
- UI library: React.
- Styling: Tailwind CSS.
- Component library: shadcn/ui.
- Accessible primitives: Radix UI through shadcn/ui where appropriate.
- Client-side state management: Zustand, only where shared client state genuinely requires it.
- Form validation: Zod.
- Form management: React Hook Form with Zod integration.
- API communication: A consistent, typed API client using `fetch` or another justified lightweight solution.
- Icons: Lucide React.
- Testing: Vitest or Jest, React Testing Library, and Playwright for critical end-to-end workflows.

Use stable, mutually compatible package versions. Follow the conventions supported by the selected Next.js version.

Do not introduce additional UI frameworks, state libraries, or large dependencies without a clear justification.

## 3. Modular Architecture

Use a feature-oriented architecture that keeps related UI, validation, API calls, and business-specific behavior together.

Suggested structure:

src/
  app/
    (auth)/
      login/
    (dashboard)/
      layout.tsx
      overview/
      affiliates/
      referrals/
      commissions/
      payouts/
      settings/
    api/
    layout.tsx
    globals.css

  components/
    ui/
    layout/
    shared/
    feedback/

  features/
    auth/
      components/
      schemas/
      hooks/
      services/
      types/
    affiliates/
      components/
      schemas/
      hooks/
      services/
      types/
    referrals/
      components/
      schemas/
      hooks/
      services/
      types/
    commissions/
      components/
      schemas/
      hooks/
      services/
      types/
    payouts/
      components/
      schemas/
      hooks/
      services/
      types/

  lib/
    api/
    auth/
    utils/
    formatters/
    constants/

  stores/
  types/

Adapt the structure to the actual application. Avoid creating empty directories or unnecessary abstraction layers.

Responsibilities:

- `app/`: Routing, layouts, route-level loading/error states, and page composition.
- `features/`: Feature-specific components, schemas, hooks, API functions, and types.
- `components/ui/`: Reusable shadcn/ui components.
- `components/shared/`: Reusable business-agnostic components.
- `lib/api/`: Shared API client, request configuration, and response handling.
- `stores/`: Small, shared Zustand stores where necessary.
- `types/`: Only genuinely shared application types.
- `schemas/`: Zod schemas for forms and relevant frontend input boundaries.

Keep business-specific logic out of generic UI components. Avoid giant page components, duplicated API logic, and circular imports.

## 4. Next.js and React Rules

- Use the Next.js App Router.
- Prefer React Server Components for pages and components that do not require client-side interactivity.
- Add `"use client"` only where needed for hooks, browser APIs, interactive state, or event handlers.
- Keep client component boundaries as small as practical.
- Use server-side rendering or server-side data fetching where appropriate.
- Do not assume that a component becomes secure simply because it is a Server Component.
- Do not expose server-only environment variables or secrets to the browser.
- Use `NEXT_PUBLIC_` variables only for values intentionally exposed to clients, such as the public API base URL.
- Keep server-only code in appropriate server modules and prevent it from entering client bundles.
- Use layouts to share navigation, page structure, and authenticated dashboard shells.
- Implement meaningful `loading.tsx`, `error.tsx`, and `not-found.tsx` behavior where appropriate.
- Avoid unnecessary hydration, repeated requests, and excessive client-side JavaScript.
- Use stable keys and appropriate memoization only when they solve an actual problem.
- Avoid unnecessary `useEffect` calls for derived state or simple data transformations.

## 5. State Management with Zustand

Zustand is optional and should be introduced only when shared client-side state makes it useful.

Use local React state for component-specific concerns, such as:
- Open or closed dialogs.
- Local dropdown selections.
- Temporary input state.
- Small, isolated interactions.

Use Zustand when multiple unrelated components need access to the same client-side state, such as:
- Shared UI preferences.
- Cross-component workflow state.
- A lightweight client-side filter or selection state that must persist across relevant views.

Do not put every piece of application data into a global Zustand store.

In particular:

- Do not use Zustand as a replacement for the backend database.
- Do not treat cached client data as authoritative for commission or payout status.
- Avoid duplicating server-fetched data in Zustand unless there is a clear synchronization strategy.
- Do not create a global store for every feature.
- Keep stores small, typed, and feature-oriented.
- Use selectors to subscribe only to the state required by a component.
- Avoid unnecessary persistence.
- Never persist passwords, access tokens, refresh tokens, or sensitive payout details in local storage through Zustand.
- Do not persist privileged user roles as an authoritative source of permissions.

Prefer URL search parameters for shareable filters, pagination, sorting, and search where appropriate.

## 6. Forms and Zod Validation

Zod validation is mandatory for user input and form boundaries.

Use React Hook Form with Zod for forms that need validation, touched state, error display, or more complex submission behavior.

Requirements:

1. Define reusable Zod schemas for forms and relevant input boundaries.
2. Infer TypeScript types from schemas using `z.infer` where practical.
3. Validate required fields, email addresses, string lengths, numeric ranges, enums, and other relevant constraints.
4. Trim and normalize input where appropriate.
5. Validate user input before sending API requests.
6. Display field-level validation messages next to the corresponding inputs.
7. Provide form-level feedback for submission failures.
8. Prevent duplicate submissions while a request is in progress.
9. Preserve user-entered data when a recoverable server error occurs.
10. Focus or clearly identify the first invalid field when practical.
11. Use appropriate HTML input types, autocomplete attributes, and input modes.
12. Avoid validation logic duplicated between components.

Frontend validation improves usability but is never a security boundary. The backend must independently validate all requests.

For financial inputs, use integer minor currency units or an appropriate decimal representation. Do not rely on floating-point arithmetic for financial calculations.

Use formatted currency values for display, and keep raw monetary values separate from presentation strings.

## 7. UI Library and Design System

Use shadcn/ui and Radix UI primitives to create a consistent and accessible design system.

Prefer reusable components for:

- Buttons and icon buttons.
- Text inputs, textareas, and select controls.
- Checkboxes and radio groups.
- Dialogs and confirmation dialogs.
- Dropdown menus.
- Tabs.
- Tooltips.
- Popovers.
- Toasts or notifications.
- Tables and pagination.
- Badges and status indicators.
- Cards and summary metrics.
- Skeletons and loading indicators.
- Empty states.
- Date pickers and filter controls where needed.

Rules:

- Use shadcn/ui components as the foundation instead of repeatedly building equivalent controls from scratch.
- Customize components consistently with the application design system.
- Avoid unnecessary component variants and one-off styles.
- Use design tokens for colors, spacing, radii, borders, typography, and shadows.
- Keep styling consistent across every feature.
- Use Lucide icons consistently.
- Give icon-only buttons accessible labels.
- Avoid using emoji as substitutes for interface icons.
- Use animation sparingly and respect reduced-motion preferences.
- Do not add heavy visual effects that reduce readability or performance.

## 8. UI/UX Principles

The interface should feel like a professional SaaS administration dashboard.

### Information hierarchy

- Establish a clear page title and concise description.
- Make primary actions obvious.
- Group related information logically.
- Keep critical information visible without unnecessary scrolling.
- Use consistent page layouts and navigation patterns.
- Prioritize actionable information over decorative elements.

### Dashboard overview

Show useful operational metrics such as:
- Total active affiliates.
- Pending commissions.
- Approved commissions awaiting payout.
- Total commissions paid.
- Pending payouts.
- Failed or blocked payout operations, if applicable.

Use real API data wherever available. If demo data is used, label it explicitly. Never invent live financial figures.

### Tables and data-heavy screens

- Use readable column labels and consistent alignment.
- Align monetary values appropriately.
- Display meaningful statuses using text and consistent badges.
- Support pagination for large datasets.
- Provide relevant search, filters, and sorting.
- Preserve filter and pagination state in the URL where appropriate.
- Keep row actions easy to discover.
- Provide an accessible alternative to hover-only actions.
- Avoid overwhelming users with too many columns.
- Use responsive table patterns or compact layouts for smaller screens.
- Provide clear empty states and actionable next steps.

### Forms and dialogs

- Use descriptive field labels and helpful instructions.
- Distinguish required and optional fields.
- Display errors close to the relevant fields.
- Explain the consequences of destructive or irreversible actions.
- Use confirmation dialogs for sensitive actions such as commission rejection or payout processing.
- Do not use confirmation dialogs for every trivial interaction.
- Preserve user input when appropriate after errors.
- Disable duplicate submissions while a request is pending.

### Financial workflow UX

- Clearly distinguish pending, approved, rejected, queued, processing, paid, and failed states where those states exist in the backend.
- Do not imply that a payout succeeded before the backend confirms success.
- Show the payout amount, number of commissions, destination identifier when appropriate, and relevant status before confirmation.
- Require explicit confirmation for sensitive financial actions.
- Display safe, actionable failure messages.
- Allow authorized users to inspect the relevant commission or payout details.
- Make retry actions available only when the backend indicates they are safe.
- Clearly distinguish simulated payments from real payment execution.

## 9. Responsive Layouts

Implement a mobile-first responsive layout that works well on:

- Small mobile screens.
- Larger smartphones.
- Tablets.
- Standard laptops.
- Wide desktop monitors.

Requirements:

- Use responsive Tailwind utilities and consistent breakpoints.
- Use a collapsible sidebar or suitable mobile navigation pattern.
- Prevent horizontal overflow.
- Ensure forms and dialogs fit small screens.
- Adapt data tables using horizontal scrolling, column prioritization, or an appropriate alternative layout.
- Keep buttons and interactive targets usable on touchscreens.
- Maintain readable font sizes and appropriate spacing.
- Test layouts at representative viewport widths.
- Avoid fixed widths and heights unless there is a clear design reason.
- Ensure long identifiers, emails, and error messages do not break the layout.
- Do not hide essential financial or operational information on smaller screens.

Desktop can be the primary design target for internal operations, but mobile and tablet usability must remain acceptable.

## 10. Accessibility

Follow WCAG 2.2 AA principles where practical.

- Use semantic HTML elements.
- Associate form controls with labels.
- Support keyboard navigation.
- Provide visible focus indicators.
- Ensure dialogs manage focus correctly.
- Use accessible names for icon-only buttons.
- Ensure sufficient text and control contrast.
- Do not rely on color alone to communicate status.
- Provide meaningful error messages.
- Announce important asynchronous feedback accessibly.
- Use appropriate ARIA attributes only when necessary.
- Respect reduced-motion preferences.
- Ensure the UI remains usable with screen readers and keyboard-only navigation.

Use the accessibility behavior provided by Radix primitives correctly; do not remove their keyboard or focus behavior.

## 11. API Integration

Create one consistent API client and reuse it throughout the application.

Requirements:

- Use a configurable backend base URL.
- Keep API calls in feature-specific service modules rather than scattering raw fetch calls across components.
- Define TypeScript types for API requests and responses.
- Validate important external data at appropriate boundaries when needed.
- Handle network errors, timeouts, non-JSON responses, and unexpected response formats safely.
- Handle HTTP errors consistently.
- Avoid exposing raw backend exceptions to users.
- Avoid duplicate requests caused by unnecessary effects.
- Implement pagination, filtering, and sorting according to the backend API contract.
- Refresh or invalidate relevant displayed data after successful mutations.
- Provide explicit loading, success, error, and empty states.
- Prevent stale data from being presented as confirmed financial state.
- Do not hardcode production API URLs.
- Do not silently replace failed API responses with fake successful data.
- Avoid creating an additional Next.js API proxy or backend-for-frontend layer unless there is a clear architectural need.

Use the actual backend response format and endpoint contracts. Do not invent endpoints or fields and then assume they exist.

## 12. Authentication and Authorization

- Implement a clear login and logout flow.
- Protect dashboard routes from unauthenticated access.
- Handle expired sessions and unauthorized API responses consistently.
- Enforce role-specific navigation and action visibility for usability.
- Treat frontend role checks as a user-experience mechanism, not the actual security boundary.
- The backend must authorize every protected operation.
- Never embed privileged secrets in client code.
- Avoid storing authentication tokens in local storage where a safer architecture is available.
- If the backend supports secure HTTP-only cookies, use them appropriately and implement the required CSRF protections for cookie-authenticated state-changing requests.
- If bearer tokens are required by the API contract, follow a documented, secure token-handling strategy.
- Never log credentials or tokens.
- Clear sensitive client-side state on logout.
- Do not expose sensitive information in URLs, client logs, or browser storage unnecessarily.

## 13. Affiliate and Finance Workflow Requirements

Build the dashboard around the following core modules.

### Affiliates

- List and inspect affiliate records.
- Search, filter, and paginate.
- Show relevant account and referral information.
- Enforce role-based access to sensitive affiliate details.

### Referrals

- List referral and conversion records.
- Show attribution, conversion amount, and relevant status.
- Provide filters and appropriate detail views.
- Avoid exposing unnecessary customer information.

### Commissions

- List commissions and their current statuses.
- Display calculated amounts and associated referrals.
- Allow authorized team members to approve or reject eligible commissions.
- Require a rejection reason when appropriate.
- Prevent invalid state transitions in the interface.
- Treat backend responses as authoritative.
- Refresh the relevant records after a mutation.

### Payouts

- Display approved commissions awaiting payout.
- Allow authorized finance users to select eligible commissions if supported by the API.
- Show a payout summary before submission.
- Prevent duplicate submission from the UI.
- Display processing, success, and failure states accurately.
- Show payout history and safe failure details.
- Do not allow the UI to mark a payout as successful independently of the backend.

### Overview

- Display metrics based on actual backend responses.
- Provide shortcuts to the most important pending actions.
- Make operational bottlenecks easy to identify.
- Handle loading, empty, and partial-data scenarios gracefully.

Implement the minimum complete workflow first. Avoid building every possible filter, report, and settings screen before the commission-to-payout journey works.

## 14. Loading, Error, and Empty States

Every data-driven screen must account for:

- Initial loading.
- Background refresh where relevant.
- Empty results.
- No results after filtering.
- Network failure.
- Unauthorized access.
- Server errors.
- Validation failures.
- Mutation success.
- Mutation failure.
- Stale data when relevant.

Use skeletons when they improve perceived loading performance, but do not add decorative skeletons everywhere.

Use toasts for brief operation feedback and inline messages for errors that users need to act on. Do not rely on toasts alone for critical financial outcomes.

Provide retry actions only when retrying is safe and meaningful.

## 15. Performance and Reliability

- Minimize unnecessary client-side JavaScript.
- Avoid rendering large datasets without pagination or virtualization when justified.
- Optimize component boundaries and data fetching.
- Avoid unnecessary re-renders and global state subscriptions.
- Use dynamic imports for genuinely heavy client-only features when beneficial.
- Optimize images and fonts when used.
- Avoid unnecessary dependencies.
- Cancel or ignore obsolete requests when appropriate.
- Prevent race conditions when users rapidly change filters or submit actions.
- Keep search, filtering, and pagination behavior predictable.
- Avoid showing stale mutation results as current server state.
- Ensure critical UI actions cannot accidentally trigger twice.

Do not introduce caching complexity unless it provides a measurable or clearly justified benefit.

## 16. Testing Requirements

Write tests for:

- Zod form validation.
- Required-field and invalid-input behavior.
- Login and protected-route behavior.
- Role-specific UI permissions.
- API loading, success, and error states.
- Affiliate, referral, and commission list behavior.
- Commission approval and rejection.
- Payout confirmation and submission.
- Duplicate-submit prevention.
- Empty states and filtered results.
- Keyboard navigation and essential accessibility behavior.
- Responsive behavior for critical screens.

Use unit and component tests for isolated behavior, and Playwright for critical end-to-end flows.

At minimum, verify the happy path:

Login → View commissions → Approve an eligible commission → Open payouts → Process an eligible payout → Verify the updated status.

Use mocked API responses only where appropriate for tests. Do not claim the frontend has been tested against a real backend unless that integration has actually been verified.

## 17. Code Quality and Maintainability

- Enable TypeScript strict mode.
- Avoid `any` unless justified and isolated.
- Prefer explicit types and reusable interfaces.
- Infer form types from Zod schemas where appropriate.
- Avoid duplicated API logic and validation rules.
- Keep components focused and reasonably sized.
- Extract reusable components when they represent genuine shared behavior.
- Avoid giant page components and unnecessary custom hooks.
- Use consistent naming conventions.
- Avoid deeply nested conditional rendering.
- Do not suppress TypeScript errors to make builds pass.
- Do not leave critical functionality as placeholder buttons or TODO comments.
- Ensure buttons and links perform their advertised actions.
- Use semantic HTML instead of clickable generic elements where possible.
- Run linting, type checking, and production builds before declaring completion.

## 18. Environment Configuration and Documentation

Provide `.env.example` with the required configuration, such as:

- `NEXT_PUBLIC_API_BASE_URL`
- Any required server-only configuration variables.
- Optional feature flags, only if actually implemented.

Never commit `.env` files or real secrets.

Document:
- Prerequisites and installation.
- Environment setup.
- Development and production commands.
- Backend connection requirements.
- Required backend API endpoints and response contracts.
- Authentication assumptions.
- Build, lint, type-check, and test commands.
- Known limitations and tradeoffs.

The frontend repository must run independently when configured with a compatible backend URL.

## 19. Implementation Workflow

Follow this sequence:

1. Inspect the existing repository and assignment requirements.
2. Confirm the backend API contracts, authentication strategy, and role model.
3. Define the information architecture, navigation, and core user journeys.
4. Establish design tokens and reusable shadcn/ui components.
5. Implement the application layout, navigation, authentication, and route protection.
6. Implement the overview dashboard and affiliate/referral views.
7. Implement commission review and payout processing.
8. Add Zod validation, error states, responsive behavior, and accessibility improvements.
9. Integrate all screens with the actual backend API.
10. Add tests for critical workflows.
11. Run linting, type checking, tests, and a production build.
12. Verify the core workflow at desktop and mobile viewport sizes.

Do not implement only static mockups when working API integration is required. If the backend is not ready, use clearly isolated development fixtures or mocks and document what remains to be integrated.

Make reasonable, documented decisions when requirements are ambiguous. Avoid unnecessary questions when a sensible V1 implementation can proceed.

## 20. Definition of Done

The frontend is complete only when:

- The Next.js application starts and builds independently.
- The design is consistent and professionally presented.
- Core screens are responsive and accessible.
- Forms use Zod validation.
- Shared client state uses Zustand only where justified.
- API integration follows the actual backend contract.
- Authentication and role-specific UX work correctly.
- Loading, empty, success, and error states are implemented.
- Affiliate, referral, commission, and payout workflows are usable.
- Sensitive financial actions require appropriate confirmation.
- The frontend never fabricates successful financial outcomes.
- Tests cover the critical workflows.
- Linting, type checking, and production build checks pass.
- The README documents setup and configuration accurately.

Prioritize a polished, functional V1 over excessive animations, unnecessary abstractions, or unfinished features.