#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const MAX_BYTES = 50 * 1024 * 1024;

export function isValidAbaRouting(digits) {
  if (!/^\d{9}$/.test(digits)) return false;
  const d = [...digits].map(Number);
  const sum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8]);
  return sum % 10 === 0;
}

export function auditBankStatementPdf(buf, filename = 'statement.pdf') {
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw new Error('Input buffer is empty');
  if (buf.length > MAX_BYTES) throw new Error(`Input exceeds ${MAX_BYTES} byte safety limit`);
  const head = buf.subarray(0, 8).toString('latin1');
  if (!head.startsWith('%PDF-')) throw new Error('Input does not start with %PDF- signature');

  const raw = buf.toString('latin1');
  const pages = (raw.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  const eofCount = (raw.match(/%%EOF/g) || []).length;
  const hasInfo = /\/Info\s+\d+\s+\d+\s+R/.test(raw) || /\/Producer\s*\(/.test(raw);
  const hasXmp = /<x:xmpmeta\b|\/Subtype\s*\/XML\b/.test(raw);
  const hasRedactAnnot = /\/Subtype\s*\/Redact\b/.test(raw);
  const hasTextOps = /\bTj\b|\bTJ\b/.test(raw);
  const hasBlackFillRect = /(?:0\s+0\s+0\s+rg|0\s+g)[\s\S]{0,120}\bre\s+f\b/.test(raw);
  const ssnMatches = raw.match(/\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g) || [];
  const acctMatches = raw.match(/(?:Account|Acct)[\s#:.-]{1,6}\d{6,17}/gi) || [];
  const nineDigit = raw.match(/\b\d{9}\b/g) || [];
  const abaMatches = nineDigit.filter(isValidAbaRouting);

  const findings = [];
  if (hasRedactAnnot) findings.push('Unapplied /Redact annotation objects found in PDF (underlying text not burned)');
  if (hasBlackFillRect && hasTextOps) findings.push('Black-filled vector rectangles coexist with text operators (potential fake overlay redaction)');
  if (ssnMatches.length > 0) findings.push(`${ssnMatches.length} raw SSN pattern(s) visible in uncompressed PDF stream`);
  if (acctMatches.length > 0) findings.push(`${acctMatches.length} raw account number string(s) visible in PDF stream`);
  if (abaMatches.length > 0) findings.push(`${abaMatches.length} checksum-valid 9-digit ABA routing number(s) found in PDF stream`);
  if (eofCount > 1) findings.push(`Multiple incremental updates (${eofCount} %%EOF markers) may preserve pre-redaction history`);
  if (hasInfo) findings.push('/Info dictionary metadata present');
  if (hasXmp) findings.push('XMP /Metadata stream present');

  return {
    file: path.basename(filename),
    bytes: buf.length,
    pages,
    eofCount,
    hasInfo,
    hasXmp,
    hasRedactAnnot,
    hasBlackFillRect,
    ssnCount: ssnMatches.length,
    accountCount: acctMatches.length,
    abaRoutingCount: abaMatches.length,
    status: findings.length === 0 ? 'CLEAN' : 'LEAK_RISK',
    findings
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const jsonFlag = args.includes('--json');
  const target = args.find((a) => !a.startsWith('-'));
  if (!target) {
    console.error('Usage: node cli.mjs <statement.pdf> [--json]');
    process.exit(2);
  }
  const res = auditBankStatementPdf(fs.readFileSync(target), target);
  if (jsonFlag) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`[${res.status}] ${res.file} (${res.bytes} bytes, ${res.pages} pages, ${res.eofCount} %%EOF)`);
    console.log(`  Account strings: ${res.accountCount} | ABA routing: ${res.abaRoutingCount} | SSN: ${res.ssnCount} | /Info: ${res.hasInfo} | XMP: ${res.hasXmp}`);
    for (const f of res.findings) console.log(`  FINDING: ${f}`);
  }
  process.exit(res.status === 'CLEAN' ? 0 : 1);
}
