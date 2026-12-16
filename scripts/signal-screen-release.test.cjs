'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadHtml } = require('./signal-screen-harness.cjs');
const root = path.join(__dirname, '..');
const readable = fs.readFileSync(path.join(root, 'dist/index.html'));
assert.deepEqual(fs.readFileSync(path.join(root, 'signal-screen.html')), readable, 'root download must match the built readable app');
assert.equal(loadHtml(path.join(root, 'dist/index.self-extract.html')), readable.toString('utf8'), 'self-extract payload must restore exact readable bytes');
const source = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8');
const appScript = html => [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).find(s=>s.includes('const translations ='));
assert.equal(appScript(readable.toString('utf8')), appScript(source), 'distribution application logic must match source');
assert.match(readable.toString('utf8'), /connect-src 'none'/);
const terms = name => fs.readFileSync(path.join(root, name), 'utf8').trim().replace(/\r\n/g, '\n');
const embedded = id => readable.toString('utf8').split('id="' + id + '" lang="en">')[1].split('</pre>')[0]
  .replace(/&quot;/g, '"').replace(/\r\n/g, '\n');
assert.equal(embedded('appLicenseText'), terms('LICENSE'), 'Help includes the actual app license');
assert.equal(embedded('qrLicenseText'), terms('THIRD_PARTY_NOTICES.md').split('### MIT license notice for QRCode for JavaScript')[1].trim(),
  'Help includes the complete QR library license');
console.log('ok - readable, self-extract, root, and source application parity');
