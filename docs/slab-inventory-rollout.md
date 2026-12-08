# Slab Inventory integration — draft rollout

## Phase 1: read-only verification
The native `/slab-inventory-tool` route uses the existing HQ workspace layout, session refresh, staff identity and employee-agreement gate. It accepts a Northside intake SKU and reads the associated variant, draft status, retail-floor stock, image readiness and registered label codes directly from Shopify. There are no writes, no customer-facing route changes and no data migrations in this phase. The header entry is a preview only.

Configure `SLAB_SHOPIFY_ADMIN_TOKEN` on an isolated Vercel preview environment using the authorized Northside shop's read-only access (products and inventory; location access if required). Do not copy tokens into code, chat or Git. Production remains untouched. If the existing app instead uses client-credentials token exchange, adapt the server-side token provider before preview. Do not use the connector's access token as a substitute for a configured app credential.

Acceptance SKU: NS0E2533A86A5C. Expected existing Shopify draft: 16272307028337, variant 69329945919857, $25.00, quantity 1 at Retail Floor. Both the SKU and the scan URL should be registered as barcodes. This does not prove the QR destination or physical scanner works.

## Phase 2: preserve and migrate existing records
- Export the original D1 `intakes` and `card_lookups` tables and R2 objects through authorized hosting controls. Keep an immutable, checksummed export and record row/object counts.
- Preserve intake IDs, certification keys, product/variant/inventory item IDs, photo hashes, revisions, publication states and audit history. Map legacy site owner identities to verified HQ staff identities; do not infer identity from the inventory attribution dropdown. Quarantine unmapped owners or incomplete records.
- Translate SQLite statements to PostgreSQL, including JSON operations, compare-and-set writes, leases, partial unique indexes and workflow transitions. Add dedicated staff-scoped tables and private photo storage with least privilege and RLS; do not modify existing HQ records.
- Store uploads directly to private storage and validate JPEGs, limits and hashes on the server. Identification and creation endpoints should accept only saved photo references, avoiding oversized Vercel requests.
- Retain original workflow and label geometry. Port the worker's Shopify reconciliation, QR URL, dual barcodes, DYMO XML and four-channel publication verification. Require server-side staff authorization and same-origin checks for all mutations; never trust a caller-supplied identity header.
- Keep publishing disabled by default. Recover an existing product by handle/SKU/certification without recreating it; persist reconciliation before labeling. Treat indexing delays and media-processing delays as retryable, not new intake requests.
- Compare export/import counts and photo checksums, reconcile against Shopify, then test physical printing/scanning at the counter and approve a protected preview. Keep the original site available until cutover is verified; freeze writes during final reconciliation to prevent split-brain.
- Do not merge this draft or publish inventory without Steve's production approval.

The original hosted project configuration provides binding names, not data export credentials. The exact original 409 response is not recovered. This phase does not claim to repair it.
