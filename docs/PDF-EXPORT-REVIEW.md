# Contract PDF formatting review

Development baseline: `bev-hub-preview` at `fd2d39df15953ec9bc8dbd210e0363133bddf155`.

## Changes

- Standard B–D exports use measured Helvetica text wrapping, dynamic table row heights, consistent padding, reserved footer space, continuation labels and repeated table headers. Rows larger than a page split into safe fragments.
- Exhibit B keeps existing labels, column structure and product/specification language; long metadata values wrap instead of being truncated.
- Exhibit C includes an optional full-width Additional Terms heading and multiline body, independently from material rows. Toggle it in the existing Exhibit C editor. Turning it off retains its text. It is saved with the customer, included in previews, selected C PDFs, packages and full backups, and omitted from a selected-package project snapshot when C is excluded.
- An explicit **Move text to Additional Terms** button appears on included, unassigned custom material rows. It moves the selected row text and notes verbatim, retaining any existing additional terms, and checks length limits before changing data. It never moves saved rows automatically.
- Initial customer loading locks navigation, editing and export controls until both the record and attachments are ready, preventing an early PDF from incorrectly reporting a missing quote.
- Missing `cAdditionalTerms` means no extra section: legacy projects are not migrated. The optional object contains `included` (boolean), `heading` (up to 160 characters) and `text` (up to 10,000 characters). No database migration or Cloudflare binding changes are required.
- Exhibit D preserves explicit line and paragraph breaks, uses compact readable spacing and keeps headings with initial paragraph lines. Continuation pages retain exhibit identity.
- WinAnsi font encoding preserves common English punctuation and accented Latin text; supplemental Symbol glyphs support ≤, ≥, ≠, ≈ and − in B–D and added text exhibits. Characters outside these supported fonts cause an explicit export error rather than silently changing contractual text to question marks. Full multilingual typesetting remains outside this targeted change.
- Exhibit A's legacy page operations remain hash-identical for both existing regression fixtures. All original source attachments remain separate, unchanged files. Pricing, material defaults and approved preview-template text retain their existing frozen regression checks.

## Validation

- `npm ci`
- `npm run build` (existing Vite configuration/chunk-size warnings remain nonblocking)
- `npm test`: 24 passing tests, including unchanged A output, frozen pricing/template checks, legacy data compatibility, seven-section D, oversized table row pagination and optional terms validation.
- `npm run test:browser`: shared quote/client workflows, pricing/material modes, PDF exports, unchanged source attachment bytes, custom exhibit ordering/exclusions, backup restore, and new optional C terms persistence across reload and independent browsers.
- The added browser fixture checks full backup JSON, selected C PDF, complete package PDF/JSON, hiding/restoring terms, explicit paragraph breaks, smart punctuation and the ≤ glyph. PDF geometry checks reject text/rule intersections, out-of-bounds text and footer collisions.
- Rendered synthetic B, C and D PDF pages were visually reviewed locally. Thirteen material rows plus representative terms and seven short scheduling sections each fit one page. Long B rows paginate as needed.

## Customer-data handling

Private customer backups and rendered artifacts must remain ignored locally and outside this public repository. Keep customer-specific test results in the private review conversation. Only synthetic regression fixtures belong in version control.

## Release status

This change is for pull request review against `bev-hub-preview`; no production merge or deployment is included. No database migration or Cloudflare configuration change is required. The production and preview environments currently share storage, so tests use isolated local storage rather than modifying either live environment. Release still requires user review and approval.
