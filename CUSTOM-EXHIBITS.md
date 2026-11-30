# Customer-specific contract exhibits

This change is proposed from `bev-hub-preview` baseline `bae022c843d047b360f55cb7e1fd178c60e041a8`. It adds customer-owned exhibit settings without a database migration or changes to pricing. The development PR targets `bev-hub-preview`; merging or releasing it requires owner approval. `main`, existing shared records and Cloudflare resources are not modified by this development work.

## Use

1. Open a customer in **Contract Exhibits → Contract Setup → Edit Exhibits**.
2. Edit the letter/label, title or optional subtitle. Use **Up / Down** to change order and **Include in package** to include or exclude an entire exhibit.
3. **Add exhibit** creates a plain-text exhibit with the next available letter (E, F, …, Z, AA and beyond). Save settings, then select that exhibit in the sidebar to edit its headings and text sections. New terms start blank; no other customer's language is copied.
4. Save/reopen the customer through the existing shared library. The same settings, text and page selections are available in another signed-in browser.
5. Under **PDF Pages**, choose individual pages if necessary. Unchecking one page excludes only that page, not every page of the exhibit. For an entire exhibit, use the Include switch in Edit Exhibits.

The original A–D template identities remain available so their existing quote attachments, SKU specifications, material matrix and operational terms cannot be lost by renaming or reordering. To substitute a plain-text exhibit for one of them, exclude the original, add a text exhibit and give it the desired label. Included exhibits must have unique labels; excluded templates may retain their original labels/content for later use. There is deliberately no destructive Delete Exhibit action.

## Compatibility and storage

- New contracts start with the same A–D templates and headings as before.
- Older saved records without an `exhibits` field use A–D automatically. Simply viewing one does not add or rewrite settings or contractual language.
- Optional `exhibits` and `exhibitPageExclusions` fields live inside the existing client JSON payload. Stable IDs, rather than letters or list positions, identify templates and sections. Renaming or reordering does not detach content, attachments or page choices.
- Existing autosave, revision conflicts, shared-password permissions, history/recovery, browser imports and workspace backup/copy imports continue to apply. Settings are validated in both browser and Pages Functions.
- Original template kinds are fixed. There can be up to 50 total exhibits and 100 sections per additional exhibit, subject to the existing overall record size limit. Labels are up to 12 characters; titles 120; subtitles/headings 160; individual section text 100,000. Text is plain text, not HTML or a rich document editor.

## Previews, PDF and package behavior

Default A–D preview markup, document CSS, approved body text, and PDF drawing output are preserved. A small optional metadata hook lets customized template headings/subtitles wrap and move the existing content down without replacing its authoring logic. Additional text exhibits use the same page size, margins, Helvetica fonts, section style and footer, with paragraph-aware wrapping and pagination. Original source quote/specification files are never altered or silently merged into the authored PDF.

- **Download Selected PDF** follows included exhibit order and page selections.
- A normal A–D package keeps `Exhibits_A-D_Selected_Pages.pdf`. Customized packages use `Exhibits_Selected_Pages.pdf` and include `Exhibit_Index.json` identifying the exported labels, titles and pages.
- A package includes source quote/specification files only when the corresponding template has selected pages. Renamed template labels are reflected in package source paths. The importer accepts those paths and older A/B source paths.
- The package's editable project JSON retains the selected configuration. Wholly excluded additional exhibits are omitted, and wholly excluded standard-template body fields are cleared in the **exported copy only**. Saved customer data is never cleared. For partially selected exhibits, editable JSON still contains their full fields; page checkboxes control the PDF, not confidential text redaction.
- **Download Client Backup** and workspace backups retain the complete settings, all sections, excluded content, page choices and stored source attachments. Client backups keep legacy A/B source filenames for compatibility. Use a full backup, rather than an execution package, to preserve all editable work.
- Restoring either a client backup or package still creates a new client, preserving the original. Field revision recovery also retains the saved exhibit configuration.

The PDF writer keeps the application's existing built-in Helvetica/ASCII normalization behavior; this is not a new multilingual typesetting engine.

## Required review

Renaming a label **does not rewrite references inside approved contractual language or attached quote/specification files**. For example, a product-specification statement that explicitly says “Exhibit B” remains unchanged when its label is renamed. The user must review/update such references through the existing approved-language fields before execution. Similarly, new headings and sections require the normal Legal/Quality review. Exclusion preserves content in the library and full backups; it is not data erasure.

No new Cloudflare secret, binding, bucket, service or schema migration is required. Development branch previews can inherit the existing Preview bindings, so automated tests use isolated local SQLite/R2 fixtures and synthetic data only. Live customer data is not used for development tests. Stable preview and production remain unchanged until the PR is approved and merged.

## Validation

Run `npm ci`, `npm test`, `npm run build`, and `npm run test:browser` using the existing Node 24/Python/Chromium setup.

The tests include:

- Existing pricing/default/material/display hashes and the 32 pricing / 18 import scenarios.
- Original A–D CSS/preview hashes. The legacy PDF writer's original hash is retained after removing only its explicitly delimited metadata extension; no baseline hashes are regenerated. Independently captured pre-change PDF operation hashes verify identical standard and multipage A–D output at runtime.
- Client-specific settings, independent legacy/custom content, duplicate-label rejection, stable identities, labels beyond Z, long-text pagination, persistence, authenticated validation, conflict protection, backup data and revision restoration.
- Full two-browser legacy workflow plus a synthetic LEVELS contract with E/F/AA, renamed Q, custom subtitles, reordered exhibits, excluded exhibits/pages, source attachment byte preservation, PDF parsing/bounds checks, final package restoration, full backup restoration and narrow-screen settings.
