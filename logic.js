/*
 * T148 Migration Rig — @bespoke-standalone-v3
 * Zero dependencies, zero parent imports, zero network calls.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Tool = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SPEC = {
  "id": "T148",
  "slug": "migration-rig",
  "name": "Migration Rig",
  "category": "testing-qa",
  "categoryLabel": "Testing & QA",
  "accent": "#78c6a3",
  "tier": "major",
  "score": 96,
  "problem": "Migrations tested only forward on empty local DBs trigger ACCESS EXCLUSIVE outages on 10M-row prod tables or corrupt data during emergency rollbacks",
  "solution": "Verifies up/down roundtrip row-checksum parity, blocks non-concurrent index locks on large tables, flags irreversible DROP/TRUNCATE steps, and checks FK indexes",
  "gap": "ORM migration runners execute `up` without testing `up -> down -> up` data preservation or PostgreSQL lock hazards",
  "mode": "audit",
  "modeLabel": "SQL Up/Down Roundtrip Parity & Table-Lock Safety Rig",
  "schemaLabel": "Database Migration Roundtrip & Lock Audit Register (JSON)",
  "workflow": [
    "Load migration verification records (migrationId, tableRows, upSql, downSql, preChecksum, postRollbackChecksum).",
    "Verify `downSql` exists and restores `postRollbackChecksum === preChecksum`.",
    "Scan `upSql` on tables >= 100k rows for `CREATE INDEX` without `CONCURRENTLY`.",
    "Flag `DROP COLUMN` / `DROP TABLE` / `TRUNCATE` lacking expand-contract safety."
  ],
  "presets": [
    {
      "id": "unsafe-migration",
      "label": "Checksum Drift + Blocking Index Lock + Missing Down (Seeded)",
      "input": {
        "largeTableThreshold": 100000,
        "records": [
          {
            "migrationId": "20261110_01_idx_invoices",
            "tableRows": 2400000,
            "upSql": "CREATE INDEX idx_invoices_org ON invoices(org_id);",
            "downSql": "DROP INDEX idx_invoices_org;",
            "preChecksum": "sha256:88a1",
            "postRollbackChecksum": "sha256:88a1"
          },
          {
            "migrationId": "20261110_02_split_names",
            "tableRows": 85000,
            "upSql": "ALTER TABLE users DROP COLUMN full_name;",
            "downSql": "ALTER TABLE users ADD COLUMN full_name TEXT;",
            "preChecksum": "sha256:99b2",
            "postRollbackChecksum": "sha256:00ff"
          },
          {
            "migrationId": "20261110_03_audit_fk",
            "tableRows": 12000,
            "upSql": "ALTER TABLE events ADD COLUMN actor_id UUID REFERENCES users(id);",
            "downSql": "",
            "preChecksum": "sha256:11c3",
            "postRollbackChecksum": "sha256:11c3"
          }
        ]
      }
    },
    {
      "id": "expand-contract-safe",
      "label": "Zero-Downtime Reversible Migrations (Ready)",
      "input": {
        "largeTableThreshold": 100000,
        "records": [
          {
            "migrationId": "20261110_01_idx_invoices",
            "tableRows": 2400000,
            "upSql": "CREATE INDEX CONCURRENTLY idx_invoices_org ON invoices(org_id);",
            "downSql": "DROP INDEX CONCURRENTLY idx_invoices_org;",
            "preChecksum": "sha256:88a1",
            "postRollbackChecksum": "sha256:88a1"
          }
        ]
      }
    }
  ],
  "sample": {
    "largeTableThreshold": 100000,
    "records": [
      {
        "migrationId": "20261110_01_idx_invoices",
        "tableRows": 2400000,
        "upSql": "CREATE INDEX idx_invoices_org ON invoices(org_id);",
        "downSql": "DROP INDEX idx_invoices_org;",
        "preChecksum": "sha256:88a1",
        "postRollbackChecksum": "sha256:88a1"
      },
      {
        "migrationId": "20261110_02_split_names",
        "tableRows": 85000,
        "upSql": "ALTER TABLE users DROP COLUMN full_name;",
        "downSql": "ALTER TABLE users ADD COLUMN full_name TEXT;",
        "preChecksum": "sha256:99b2",
        "postRollbackChecksum": "sha256:00ff"
      },
      {
        "migrationId": "20261110_03_audit_fk",
        "tableRows": 12000,
        "upSql": "ALTER TABLE events ADD COLUMN actor_id UUID REFERENCES users(id);",
        "downSql": "",
        "preChecksum": "sha256:11c3",
        "postRollbackChecksum": "sha256:11c3"
      }
    ]
  },
  "case": {
    "id": "CASE-T148",
    "name": "Migration Rig",
    "failure": "Migrations tested only forward on empty local DBs trigger ACCESS EXCLUSIVE outages on 10M-row prod tables or corrupt data during emergency rollbacks",
    "objective": "Verifies up/down roundtrip row-checksum parity, blocks non-concurrent index locks on large tables, flags irreversible DROP/TRUNCATE steps, and checks FK indexes",
    "gap": "ORM migration runners execute `up` without testing `up -> down -> up` data preservation or PostgreSQL lock hazards",
    "acceptance": [
      "Evidence exists for the stated objective: Verifies up/down roundtrip row-checksum parity, blocks non-concurrent index locks on large tables, flags irreversible DROP/TRUNCATE steps, and checks FK indexes",
      "The open gap has an owner and a closure decision: ORM migration runners execute `up` without testing `up -> down -> up` data preservation or PostgreSQL lock hazards",
      "The exported result is reviewed and signed off by a human owner."
    ]
  },
  "auditMeta": {
    "version": "3.0.0",
    "scoreBreakdown": {
      "problemWedge": 20,
      "domainEngine": 24,
      "actionableOutput": 19,
      "validationSecurity": 18,
      "isolatedE2EProof": 15
    },
    "bespokeFeatures": [
      "Up/Down Checksum Parity Check",
      "Large-Table Lock Hazard Scanner",
      "Non-Concurrent Index Blocker",
      "Destructive DDL Guard"
    ],
    "replacedFrom": null,
    "discardReason": null
  }
};
  const MAX_INPUT = 200000;
  const SEVERITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

  function fail(msg) { throw new Error(msg); }
  function clip(v, max) { return String(v == null ? '' : v).slice(0, max || 4000); }
  function parseDay(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return NaN;
    const t = Date.parse(v + 'T00:00:00Z');
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v ? t : NaN;
  }
  function finding(severity, title, detail, meta) {
    return {
      severity: SEVERITY_RANK[severity] == null ? 'medium' : severity,
      title: clip(title, 180),
      detail: clip(detail, 900),
      meta: clip(meta, 160)
    };
  }
  function gateOf(findings) {
    if (findings.some(f => f.severity === 'critical')) return 'Blocked';
    if (findings.some(f => f.severity === 'high')) return 'Review required';
    if (findings.some(f => f.severity === 'medium')) return 'Review';
    return 'Ready';
  }
  function finalize(summary, metrics, findings, extra) {
    const sorted = (findings || []).slice().sort((a, b) => (SEVERITY_RANK[a.severity] ?? 2) - (SEVERITY_RANK[b.severity] ?? 2)).slice(0, 80);
    const gate = gateOf(sorted);
    const mList = (metrics || []).slice(0, 5);
    mList.push({ label: 'Case gate', value: gate, tone: gate === 'Blocked' ? 'bad' : gate === 'Ready' ? 'good' : 'warn' });
    return Object.assign({
      summary: ('Case ' + SPEC.case.id + ' · ' + gate + ': ' + summary).slice(0, 1400),
      metrics: mList,
      findings: sorted,
      artifact: '',
      domainRows: [],
      domainColumns: [],
      tags: [SPEC.categoryLabel, SPEC.mode, 'bespoke-v3'],
      case: Object.assign({}, SPEC.case, { gate })
    }, extra || {});
  }

function runEngine(input) {
    if (input == null) fail('Provide migration rig register.');
    let payload = typeof input === 'string' ? (input.trim() ? JSON.parse(input) : fail('Empty JSON.')) : input;
    const records = Array.isArray(payload) ? payload : (payload && payload.records);
    if (!Array.isArray(records) || !records.length) fail('Provide records[].');
    const rowLimit = Number((payload && payload.largeTableThreshold) != null ? payload.largeTableThreshold : 100000);
    if (!Number.isFinite(rowLimit) || rowLimit < 1) fail('Invalid largeTableThreshold.');
    const findings = [], domainRows = [];
    let rollbackBreaks = 0, lockHazards = 0;
    records.forEach((r, i) => {
      if (!r || typeof r !== 'object' || !String(r.migrationId || '').trim()) fail('Record ' + (i + 1) + ' missing migrationId.');
      const id = String(r.migrationId).trim(), rows = Number(r.tableRows || 0);
      if (!Number.isFinite(rows) || rows < 0) fail('Invalid tableRows on ' + id);
      const up = String(r.upSql || '').trim(), down = String(r.downSql || '').trim();
      if (!up) fail('Missing upSql on ' + id);
      const issues = [];
      if (!down || /^--\s*(noop|irreversible)/i.test(down)) { rollbackBreaks++; issues.push('MISSING DOWN'); findings.push(finding('critical', 'Missing rollback `downSql` in `' + id + '`', 'Provide a tested down migration.', id)); }
      if (r.preChecksum && r.postRollbackChecksum && r.preChecksum !== r.postRollbackChecksum) { rollbackBreaks++; issues.push('CHECKSUM DRIFT'); findings.push(finding('critical', 'Up->Down data loss in `' + id + '` (`' + r.preChecksum + '` != `' + r.postRollbackChecksum + '`)', 'Rollback failed to restore pre-migration row state.', id)); }
      if (rows >= rowLimit && /CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(up) && !/CONCURRENTLY/i.test(up)) { lockHazards++; issues.push('WRITE LOCK'); findings.push(finding('critical', 'Blocking `CREATE INDEX` without `CONCURRENTLY` on ' + rows.toLocaleString() + '-row table (`' + id + '`)', 'Use `CREATE INDEX CONCURRENTLY`.', id)); }
      if (/\b(DROP\s+COLUMN|DROP\s+TABLE|TRUNCATE)\b/i.test(up)) { lockHazards++; issues.push('DESTRUCTIVE DDL'); findings.push(finding('high', 'Destructive DDL in `' + id + '` breaks N-1 rolling deploys', 'Defer `DROP` to a post-deploy contract release.', id)); }
      if (/\bREFERENCES\b/i.test(up) && !/CREATE\s+(UNIQUE\s+)?INDEX/i.test(up)) { issues.push('Unindexed FK'); findings.push(finding('medium', 'Foreign key added without supporting index in `' + id + '`', 'Index FKs to avoid sequential scans on parent deletes.', id)); }
      domainRows.push({ migration: id, scale: rows.toLocaleString() + ' rows', parity: (r.preChecksum === r.postRollbackChecksum && down) ? 'Parity OK' : 'BROKEN', verdict: issues.join('; ') || 'Zero-Downtime Ready' });
    });
    return finalize('Verified ' + records.length + ' migration(s): ' + rollbackBreaks + ' rollback break(s), ' + lockHazards + ' lock/DDL hazard(s).', [
      { label: 'Migrations', value: String(records.length) },
      { label: 'Rollback breaks', value: String(rollbackBreaks), tone: rollbackBreaks ? 'bad' : 'good' },
      { label: 'Lock / DDL hazards', value: String(lockHazards), tone: lockHazards ? 'bad' : 'good' },
      { label: 'Exceptions', value: String(findings.length), tone: findings.length ? 'warn' : 'good' }
    ], findings, {
      domainTitle: 'Migration Roundtrip Parity & Lock-Safety Matrix',
      domainColumns: [{ key: 'migration', label: 'Migration ID' }, { key: 'scale', label: 'Table Scale' }, { key: 'parity', label: 'Up/Down Parity' }, { key: 'verdict', label: 'Deploy Verdict' }],
      domainRows
    });
  }

  return { SPEC, run: runEngine, parseExternalFormat: typeof parseExternalFormat === 'function' ? parseExternalFormat : null, version: '3.0.0' };
});
