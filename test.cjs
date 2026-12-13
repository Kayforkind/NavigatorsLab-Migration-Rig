const test = require('node:test'), assert = require('node:assert/strict');
const { SPEC, TOOL_META, run, parseExternalFormat, analyzeArtifact, toSarif, toMarkdown } = require('./logic.js'), sample = require('./sample.json');

test('T148 catches non-concurrent index lock, checksum loss, and missing downSql', () => { const r = run(sample.input); assert.equal(r.case.gate, 'Blocked'); assert.ok(r.findings.length >= 4); });
test('T148 concurrent reversible migration reaches Ready', () => { assert.equal(run(SPEC.presets[1].input).case.gate, 'Ready'); });
test('T148 rejects invalid payload', () => { assert.throws(() => run(null)); assert.throws(() => run('')); });
test('T148 exposes its catalog case gate', () => { const r = run(sample.input); assert.equal(r.case.id, SPEC.case.id); assert.equal(r.case.gate, r.metrics.find(m => m.label === 'Case gate').value); assert.equal(r.case.acceptance.length, 3); });

test('T148 exposes Wave 1.5 TOOL_META and presets', () => {
  assert.equal(TOOL_META.id, 'T148');
  assert.equal(TOOL_META.slug, 'migration-rig');
  assert.equal(TOOL_META.version, '3.5.0');
  assert.deepEqual(TOOL_META.acceptedExtensions, ['.sql', '.prisma', '.py', '.json']);
  assert.ok(SPEC.presets.length >= 4);
  assert.equal(run(SPEC.presets[2].input).case.gate, 'Blocked');
  assert.notEqual(run(SPEC.presets[3].input).case.gate, 'Ready');
});

test('T148 parses raw .sql DDL with comments, exact startLine, and lock-safe fixPatch rewrites', () => {
  const sql = [
    '-- Header comment line 1',
    '/* Block comment line 2',
    '   Block comment line 3 */',
    '',
    'CREATE UNIQUE INDEX idx_invoices_ext',
    '  ON public.invoices (org_id, external_id);',
    '',
    'ALTER TABLE public.invoices',
    '  ADD COLUMN currency TEXT NOT NULL;',
    '',
    'ALTER TABLE public.invoices',
    '  ADD COLUMN issued_at TIMESTAMPTZ NOT NULL DEFAULT now();',
    '',
    'ALTER TABLE public.invoices',
    '  ALTER COLUMN amount TYPE BIGINT;',
    '',
    'ALTER TABLE public.users',
    '  DROP COLUMN legacy_name;',
    '',
    'ALTER TABLE public.payments',
    '  ADD CONSTRAINT fk_payments_inv FOREIGN KEY (invoice_id) REFERENCES public.invoices(id);'
  ].join('\n');

  const parsed = parseExternalFormat(sql, '20261213_billing.sql');
  assert.equal(parsed.format, 'sql');
  assert.equal(parsed.upStatements.length, 6);
  assert.equal(parsed.upStatements[0].startLine, 5);
  assert.equal(parsed.upStatements[1].startLine, 8);
  assert.equal(parsed.upStatements[4].startLine, 17);

  const r = run(sql, { filename: '20261213_billing.sql' });
  assert.equal(r.case.gate, 'Blocked');
  assert.ok(r.artifact && r.artifact.includes('CREATE UNIQUE INDEX CONCURRENTLY'));

  const idxFinding = r.findings.find(f => f.ruleId === 'T148-001');
  assert.ok(idxFinding, 'expected non-concurrent CREATE INDEX finding');
  assert.equal(idxFinding.startLine, 5);
  assert.match(idxFinding.fixPatch, /CREATE UNIQUE INDEX CONCURRENTLY idx_invoices_ext/);

  const notNullFinding = r.findings.find(f => f.ruleId === 'T148-006');
  assert.ok(notNullFinding, 'expected ADD COLUMN NOT NULL without DEFAULT finding');
  assert.equal(notNullFinding.startLine, 8);
  assert.match(notNullFinding.fixPatch, /NOT VALID/);
  assert.match(notNullFinding.fixPatch, /VALIDATE CONSTRAINT/);

  const volatileFinding = r.findings.find(f => f.ruleId === 'T148-007');
  assert.ok(volatileFinding, 'expected volatile DEFAULT now() finding');
  assert.equal(volatileFinding.startLine, 11);

  const alterTypeFinding = r.findings.find(f => f.ruleId === 'T148-008');
  assert.ok(alterTypeFinding, 'expected ALTER COLUMN TYPE table rewrite finding');
  assert.equal(alterTypeFinding.startLine, 14);

  const dropColFinding = r.findings.find(f => f.ruleId === 'T148-004');
  assert.ok(dropColFinding, 'expected DROP COLUMN finding');
  assert.equal(dropColFinding.startLine, 17);

  const fkNotValid = r.findings.find(f => f.ruleId === 'T148-009');
  assert.ok(fkNotValid, 'expected ADD CONSTRAINT FOREIGN KEY without NOT VALID finding');
  assert.equal(fkNotValid.startLine, 20);
  assert.match(fkNotValid.fixPatch, /NOT VALID/);

  const fkUnindexed = r.findings.find(f => f.ruleId === 'T148-005');
  assert.ok(fkUnindexed, 'expected unindexed FK finding');
  assert.equal(fkUnindexed.startLine, 20);
  assert.match(fkUnindexed.fixPatch, /CREATE INDEX CONCURRENTLY/);

  const lockTimeoutFinding = r.findings.find(f => f.ruleId === 'T148-010');
  assert.ok(lockTimeoutFinding, 'expected missing SET lock_timeout finding');
  assert.equal(lockTimeoutFinding.startLine, 8);
  assert.match(lockTimeoutFinding.fixPatch, /SET lock_timeout/);

  const missingDown = r.findings.find(f => f.ruleId === 'T148-002');
  assert.ok(missingDown, 'expected missing -- migrate:down finding');
});

test('T148 safe raw .sql with SET lock_timeout, CONCURRENTLY, and -- migrate:down reaches Ready', () => {
  const safeSql = [
    '-- Safe zero-downtime migration',
    "SET lock_timeout = '2s';",
    "SET statement_timeout = '30s';",
    '',
    '-- migrate:up',
    'ALTER TABLE public.invoices ADD COLUMN memo TEXT;',
    'CREATE INDEX CONCURRENTLY idx_invoices_org ON public.invoices (org_id);',
    '',
    '-- migrate:down',
    'DROP INDEX CONCURRENTLY IF EXISTS idx_invoices_org;',
    'ALTER TABLE public.invoices DROP COLUMN IF EXISTS memo;'
  ].join('\n');

  const r = run(safeSql, { filename: '20261213_safe.sql' });
  assert.equal(r.case.gate, 'Ready');
  assert.equal(r.findings.length, 0);
});

test('T148 detects Prisma schema.prisma missing FK @@index, non-nullable without @default, and @db narrowing', () => {
  const prisma = [
    'model Invoice {',
    '  id             String       @id @default(cuid())',
    '  organizationId String',
    '  organization   Organization @relation(fields: [organizationId], references: [id])',
    '  taxCode        String       @db.VarChar(16)',
    '  createdAt      DateTime     @default(now())',
    '}'
  ].join('\n');

  const r = run(prisma, { filename: 'schema.prisma' });
  assert.notEqual(r.case.gate, 'Ready');

  const fkIdx = r.findings.find(f => f.ruleId === 'T148-005');
  assert.ok(fkIdx, 'expected Prisma missing @@index finding');
  assert.equal(fkIdx.startLine, 4);
  assert.match(fkIdx.fixPatch, /@@index\(\[organizationId\]\)/);

  const nonNull = r.findings.find(f => f.ruleId === 'T148-006');
  assert.ok(nonNull, 'expected Prisma non-nullable without @default finding');
  assert.equal(nonNull.startLine, 5);

  const dbNarrow = r.findings.find(f => f.ruleId === 'T148-011');
  assert.ok(dbNarrow, 'expected Prisma @db.VarChar narrowing finding');
  assert.equal(dbNarrow.startLine, 5);

  const cleanPrisma = [
    'model Invoice {',
    '  id             String       @id @default(cuid())',
    '  organizationId String',
    '  organization   Organization @relation(fields: [organizationId], references: [id])',
    '  notes          String?',
    '  status         String       @default("open")',
    '  @@index([organizationId])',
    '}'
  ].join('\n');
  assert.equal(run(cleanPrisma, { filename: 'clean.prisma' }).case.gate, 'Ready');
});

test('T148 detects Alembic .py blocking index, nullable=False without server_default, drop_column, and empty downgrade()', () => {
  const alembicPy = [
    'from alembic import op',
    'import sqlalchemy as sa',
    '',
    'def upgrade() -> None:',
    "    op.create_index('ix_invoices_org', 'invoices', ['org_id'], unique=False)",
    "    op.add_column('invoices', sa.Column('currency', sa.String(), nullable=False))",
    "    op.drop_column('users', 'legacy_token')",
    '',
    'def downgrade() -> None:',
    '    pass'
  ].join('\n');

  const r = run(alembicPy, { filename: '20261213_rev.py' });
  assert.equal(r.case.gate, 'Blocked');

  const idx = r.findings.find(f => f.ruleId === 'T148-001');
  assert.ok(idx, 'expected Alembic op.create_index finding');
  assert.equal(idx.startLine, 5);
  assert.match(idx.fixPatch, /postgresql_concurrently=True/);

  const addCol = r.findings.find(f => f.ruleId === 'T148-006');
  assert.ok(addCol, 'expected Alembic op.add_column nullable=False finding');
  assert.equal(addCol.startLine, 6);

  const dropCol = r.findings.find(f => f.ruleId === 'T148-004');
  assert.ok(dropCol, 'expected Alembic op.drop_column finding');
  assert.equal(dropCol.startLine, 7);

  const emptyDown = r.findings.find(f => f.ruleId === 'T148-012');
  assert.ok(emptyDown, 'expected Alembic empty downgrade() finding');
  assert.equal(emptyDown.startLine, 9);

  const safeAlembic = [
    'from alembic import op',
    'import sqlalchemy as sa',
    '',
    'def upgrade() -> None:',
    "    op.add_column('invoices', sa.Column('memo', sa.Text(), nullable=True))",
    "    op.create_index('ix_invoices_org', 'invoices', ['org_id'], postgresql_concurrently=True)",
    '',
    'def downgrade() -> None:',
    "    op.drop_index('ix_invoices_org', table_name='invoices', postgresql_concurrently=True)",
    "    op.drop_column('invoices', 'memo')"
  ].join('\n');
  assert.equal(run(safeAlembic, { filename: '20261213_safe.py' }).case.gate, 'Ready');
});

test('T148 analyzeArtifact(), toSarif() (2.1.0 with startLine & fixPatch), and toMarkdown()', async () => {
  const rawSql = [
    '-- migration',
    'CREATE INDEX idx_orders_user ON orders (user_id);'
  ].join('\n');
  const bytes = new TextEncoder().encode(rawSql);

  const analysis = await analyzeArtifact([{ name: 'migrations/001_idx.sql', bytes }]);
  assert.equal(analysis.summary.status, 'fail');
  assert.ok(analysis.summary.errorCount >= 1);
  assert.equal(typeof analysis.summary.durationMs, 'number');
  assert.ok(analysis.visualModel && analysis.legacyResult);

  const idxDiag = analysis.diagnostics.find(d => d.ruleId === 'T148-001');
  assert.ok(idxDiag);
  assert.equal(idxDiag.uri, 'migrations/001_idx.sql');
  assert.equal(idxDiag.startLine, 2);
  assert.match(idxDiag.fixPatch, /CREATE INDEX CONCURRENTLY idx_orders_user/);

  const sarif = toSarif(analysis, 'migrations/001_idx.sql');
  assert.equal(sarif.version, '2.1.0');
  assert.equal(sarif.runs[0].tool.driver.name, '@navigatorslab/t148-migration-rig');
  const sarifIdxRes = sarif.runs[0].results.find(res => res.ruleId === 'T148-001');
  assert.ok(sarifIdxRes);
  assert.equal(sarifIdxRes.locations[0].physicalLocation.artifactLocation.uri, 'migrations/001_idx.sql');
  assert.equal(sarifIdxRes.locations[0].physicalLocation.region.startLine, 2);
  const sarifIdxRule = sarif.runs[0].tool.driver.rules.find(rule => rule.id === 'T148-001');
  assert.ok(sarifIdxRule && sarifIdxRule.help.text.includes('CREATE INDEX CONCURRENTLY'));

  const md = toMarkdown(analysis, 'migrations/001_idx.sql');
  assert.match(md, /### T148/);
  assert.match(md, /migrations\/001_idx\.sql:2/);
  assert.match(md, /CREATE INDEX CONCURRENTLY/);
});
