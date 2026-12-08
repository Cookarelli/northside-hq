# Slab recovery verification — December 8, 2026

## Recovery scope and verified access
- Existing draft PR #25 and feature branch only. Production promotion and Shopify mutations remain prohibited.
- Supabase Northside HQ project is active/healthy. Existing public hub_context and hub_agreement_gate are callable by authenticated users, not anon; private.require_staff additionally enforces the agreement gate. Existing private.staff_access has active staff and org_id fields. No slab intake tables or slab photo bucket were found.
- The protected feature preview has its public Supabase URL and publishable key configured. No Shopify read-only credential was found for this branch.
- Existing original D1/R2 records, schema, original worker and approved DYMO source remain unavailable. Do not apply speculative DDL or insert the Griffey record as if recovered.

## Read-only reconciliation improvements
- A staff- and agreement-gated GET endpoint, bounded Shopify query, UI retry/cancel and loading reset. No Shopify mutation or database write. Exact SKU/handle, product/variant identities and duplicate search results are checked; the known Griffey SKU must match both recovery IDs.
- Unavailable or invalid Shopify responses never become invented results. Registered codes do not establish physical QR/label readiness.
- Local isolated helper tests: 10/10 passed with Node 22.16 using node --experimental-strip-types --test tests/slab-reconciliation.test.mjs; helper TypeScript check passed. Mocked data is not live verification. Complete project lint/typecheck/build and authenticated desktop/mobile, physical label and Shopify acceptance remain required.
- Keep original application in service. Do not merge the PR until source migration, live acceptance and explicit production approval.
