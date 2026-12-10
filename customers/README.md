# Customers

One folder per deployment of this codebase. `NEXT_PUBLIC_CUSTOMER=<folder>` (set in that deployment's
Coolify or Vercel environment, at build time) picks which one a deployment is.

- `brand.js`: name, logo, colours, mode (`marketplace` or `academy`), the school, legal details, policy
  text and feature switches. No secrets here: keys live in the deployment's environment.
- Pictures live in `public/customers/<folder>/`.
- Register the folder in `customers/index.js`.

Code never checks which customer it runs for. It checks `isAcademy()` or `hasFeature("name")` from
`src/lib/site.js`. See `docs/superpowers/specs/2026-12-10-white-label-design.md`.
