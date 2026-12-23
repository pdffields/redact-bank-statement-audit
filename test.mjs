import assert from 'node:assert/strict';
import { auditBankStatementPdf, isValidAbaRouting } from './cli.mjs';

// Test 1: ABA checksum validation
assert.equal(isValidAbaRouting('021000021'), true);
assert.equal(isValidAbaRouting('021000022'), false);

// Test 2: Detects raw account, ABA routing, fake black box, and multi-EOF
const leaky = Buffer.from(
  '%PDF-1.7\n1 0 obj<</Type/Page>>endobj\n' +
  '2 0 obj<</Subtype/Redact>>endobj\n' +
  'stream\nBT (Account #1234567890 Routing 021000021) Tj ET\n0 0 0 rg 10 10 200 20 re f\nendstream\n' +
  '%%EOF\n%%EOF\n',
  'latin1'
);
const r1 = auditBankStatementPdf(leaky, 'leaky.pdf');
assert.equal(r1.status, 'LEAK_RISK');
assert.equal(r1.accountCount, 1);
assert.equal(r1.abaRoutingCount, 1);
assert.equal(r1.hasRedactAnnot, true);
assert.equal(r1.eofCount, 2);

// Test 3: Clean rasterized single-EOF statement passes
const clean = Buffer.from(
  '%PDF-1.7\n1 0 obj<</Type/Page>>endobj\n2 0 obj<</Subtype/Image/Width 100/Height 100>>endobj\n%%EOF\n',
  'latin1'
);
const r2 = auditBankStatementPdf(clean, 'clean.pdf');
assert.equal(r2.status, 'CLEAN');
assert.equal(r2.findings.length, 0);

console.log('ALL 3 TESTS PASSED: redact-bank-statement-audit');
