const test = require('node:test'), assert = require('node:assert/strict');
const { SPEC, run } = require('./logic.js'), sample = require('./sample.json');
test('T148 catches non-concurrent index lock, checksum loss, and missing downSql', () => { const r = run(sample.input); assert.equal(r.case.gate, 'Blocked'); assert.ok(r.findings.length >= 4); });
test('T148 concurrent reversible migration reaches Ready', () => { assert.equal(run(SPEC.presets[1].input).case.gate, 'Ready'); });
test('T148 rejects invalid payload', () => { assert.throws(() => run(null)); assert.throws(() => run('')); });
test('T148 exposes its catalog case gate', () => { const r = run(sample.input); assert.equal(r.case.id, SPEC.case.id); assert.equal(r.case.gate, r.metrics.find(m => m.label === 'Case gate').value); assert.equal(r.case.acceptance.length, 3); });
