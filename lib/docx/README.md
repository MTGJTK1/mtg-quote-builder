# Document generation (Phase 6)

Server-side `.docx` generation via the `docx` npm package.

    shared.ts        row(), cont(), hr(), bulletRow(), plain() — the formatting
                     helpers that encode spec §3 (Times New Roman, 11pt body /
                     10.5pt T&Cs, 2in hanging-indent column, keepNext on the
                     pricing block, forced page break before Terms & Conditions,
                     centered "Page X of Y" footer)
    sponsorQuote.ts  port of generateSponsorQuote()
    internalDraft.ts port of generateInternalDraft()

**Formatting is verified by comparison, not by inspection.** Every formatting
bug found so far was caught by rendering output next to a real quote, so:

```bash
soffice --headless --convert-to pdf output.docx
pdftoppm -jpeg -r 100 output.pdf page
# view page-1.jpg alongside a real uploaded quote
```

Requires LibreOffice and Poppler wherever this is tested. Not done until that
page-by-page comparison passes.

Generated files are not stored — regenerate on demand from `Quote.formData` so
a download always reflects the latest edits.

## Status, 2026-12-08

`sponsorQuote.ts` is built (the internal draft is not: the sponsor view and
the form's internal fields replace it for now). Download: `GET
/api/quotes/:id/docx`, linked from the quote page and the sponsor view.

Compared against `docs/quotes/QTE_NTA20260730_…plasma.txt` by rebuilding
that quote in the builder, rendering with LibreOffice and checking page by
page: same rows in the same order, I/E bullets and sub-bullets, the
underlined closing line, the underlined last addend, the pricing block kept
together, T&Cs on page 3, "Page X of Y". Same three pages.

**Still owed:** the comparison was against a *text extract*. Fonts, column
width and spacing still need checking against a real Word/PDF quote (ask
John for one) before formatting is signed off.
