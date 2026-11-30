# Combined contract PDF export

## User workflow

1. Attach the approved quote PDF under Exhibit A and specifications under Exhibit B.
2. For a Word specification, use **Add PDF copy** under Exhibit B to upload its approved PDF rendering. The Word file stays unchanged. PDF copies can be replaced with the same control.
3. Open **PDF Pages**. Each generated exhibit is followed by its attachment pages, in the configured exhibit order. Specifications follow matching SKU order where possible; unmatched files retain upload order.
4. Preview any page, then select or clear its checkbox. Choices are saved with the customer. Entire exhibits can still be excluded in Edit Exhibits, which also excludes their attachments.
5. **Download Combined PDF** creates one sequential PDF. **Download Contract Package** includes that combined PDF, the exhibit-only PDF, page indexes, project JSON and unchanged original source files. **Download Exhibits Only** remains available for the existing generated-page workflow.

A typical sequence is A → quote pages → B → specification pages → C → D. Reordered or renamed exhibits retain the same attachment associations. Additional text exhibits stay in their configured positions. Individual attachment pages can be included even when the corresponding generated cover page is unchecked.

## Formatting and blank pages

The PDF assembler copies selected source PDF pages without reflow, rasterization or scaling. Existing generated-exhibit layout and pricing calculations are unchanged. It does not compress a multi-page specification into an unreadable single page or remove content to force a page count.

Truly blank attachment pages start unchecked. Users can explicitly include them or select all pages. Detection is conservative: any text or rendered marks retain a page by default. A page with only a header/footer is not silently discarded; it can be excluded manually. Previews render on white backgrounds. No original PDF or Word attachment is overwritten by selection or assembly.

## Why Word specifications use PDF copies

Browser Word renderers do not provide sufficiently reliable pagination for complex approved specifications. PDF copies preserve the layout supplied by the document author while keeping the Word originals in shared storage, full backups and contract ZIPs. Word files are never silently approximated or omitted from a combined export: a missing or outdated PDF copy produces an actionable message.

The application fingerprints both files when a PDF copy is linked. If either source changes, the combined export requires a fresh link/copy rather than using stale specifications. There is no external conversion service, subscription or additional Cloudflare resource requirement. Accurate Word-to-PDF conversion remains the document author's responsibility; previously prepared PDF copies can be included in a client backup.

## Data and compatibility

Legacy clients need no database migration. Two optional JSON fields are saved through the existing client API and backup flow:

- `attachmentPageSelections`: content-derived attachment page identities mapped to explicit booleans. Missing preferences default to include visible pages and exclude blank pages. Changing a source file resets its derived page identities safely.
- `specificationPdfCopies`: Word filenames mapped to PDF filenames and SHA-256 fingerprints for both source files. Missing metadata on legacy Word attachments prompts for an approved PDF copy; exhibit-only PDFs and editable backups remain available.

The generated-page `exhibitPageExclusions` field remains unchanged. Blank-page defaults do not modify saved records until the user makes a selection. Full backups retain all attachments and selection preferences. Selected contract packages retain the original source files for any selected exhibit, even if some source pages are omitted from the combined PDF.

Rendering and assembly run in the signed-in browser. PDF libraries and their worker are bundled locally, with no CDN or customer-document upload to another service. Preparation and exports guard against client switches and pending attachment operations. Exports also check the shared attachment manifest before and after assembly, rejecting stale locally loaded sources if another user changes an attachment. Attachment limits are 20 MB/file and 250 pages/file; combined exports allow 1,000 selected pages and 150 MB of unique PDF inputs.

## Validation

- Build and Node tests include frozen pricing/templates and legacy Exhibit A output, page ordering, exclusions, stable preferences, PDF-copy metadata and actual PDF page dimensions/rotation preservation.
- Synthetic browser tests cover ordering, page previews, white blank-page defaults and overrides, individual source-page exclusions, independent-browser reopening, full backups/imports, unchanged source bytes, PDF-copy linking and stale-source rejection.
- Customer documents and customer-specific validation artifacts remain local and ignored, outside version control.

Production release requires review and approval; this feature is prepared on a separate development branch targeting `bev-hub-preview`.
