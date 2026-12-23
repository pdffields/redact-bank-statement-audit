# redact-bank-statement-audit

Zero-dependency Node.js CLI to audit redacted bank statement PDFs before sending them to mortgage underwriters, landlords, auditors, or opposing counsel.

- Flags unapplied `/Redact` annotations and cosmetic black boxes layered over active text streams
- Detects raw account numbers, checksum-valid 9-digit US ABA routing numbers, and SSN patterns in uncompressed PDF streams
- Flags `/Info` dictionaries, XMP `/Metadata` streams, and multi-`%%EOF` incremental saves that preserve prior revisions
- Runs 100% locally with zero network requests and zero external dependencies

## Browser-Local Workbench

Need to permanently burn out account numbers, balances, or transaction lines in a bank statement PDF with 0 KB uploaded?
Use [PDFFields Redact Bank Statement PDF](https://www.pdffields.com/redact-bank-statement-pdf).

## Usage

```bash
node cli.mjs statement.pdf
node cli.mjs statement.pdf --json
node test.mjs
```

## License

MIT
