/*
 * T148 Migration Rig — @bespoke-standalone-v3.5 (Wave 1.5)
 * Zero dependencies, zero parent imports, zero network calls.
 * Supports JSON roundtrip registers, raw PostgreSQL/MySQL .sql DDL,
 * Prisma schema.prisma, and Alembic .py migrations + SARIF 2.1.0 & PR Markdown.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Tool = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TOOL_META = {
    id: 'T148',
    slug: 'migration-rig',
    title: 'SQL & Prisma Migration Lock Rig',
    version: '3.5.0',
    acceptedExtensions: ['.sql', '.prisma', '.py', '.json']
  };

  const RAW_SQL_PRESET = [
    '-- 20261213_billing_schema.sql',
    '-- Pre-release billing & ledger migration (missing lock_timeout & down section)',
    '',
    'CREATE INDEX idx_invoices_customer_status',
    '  ON public.invoices (customer_id, status);',
    '',
    'ALTER TABLE public.invoices',
    '  ADD COLUMN currency_code TEXT NOT NULL;',
    '',
    'ALTER TABLE public.invoices',
    '  ALTER COLUMN total_cents TYPE BIGINT;',
    '',
    'ALTER TABLE public.users',
    '  DROP COLUMN legacy_full_name;',
    '',
    'ALTER TABLE public.payments',
    '  ADD CONSTRAINT fk_payments_invoice FOREIGN KEY (invoice_id) REFERENCES public.invoices(id);'
  ].join('\n');

  const PRISMA_PRESET = [
    '// schema.prisma — Production billing schema audit',
    'datasource db {',
    '  provider = "postgresql"',
    '  url      = env("DATABASE_URL")',
    '}',
    '',
    'model Organization {',
    '  id        String    @id @default(cuid())',
    '  name      String',
    '  invoices  Invoice[]',
    '  createdAt DateTime  @default(now())',
    '}',
    '',
    'model Invoice {',
    '  id             String       @id @default(cuid())',
    '  organizationId String',
    '  organization   Organization @relation(fields: [organizationId], references: [id])',
    '  invoiceCode    String       @db.VarChar(24)',
    '  status         String       @default("draft")',
    '  createdAt      DateTime     @default(now())',
    '}'
  ].join('\n');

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
    "solution": "Verifies up/down roundtrip row-checksum parity, parses raw .sql DDL, schema.prisma, and Alembic .py migrations, blocks non-concurrent index locks and unsafe table rewrites, flags irreversible DROP/TRUNCATE steps, and generates lock-safe rewrite patches with SARIF 2.1.0 export",
    "gap": "ORM migration runners execute `up` without testing `up -> down -> up` data preservation or PostgreSQL lock hazards",
    "mode": "audit",
    "modeLabel": "SQL, Prisma & Alembic Lock-Safety & Up/Down Parity Rig",
    "schemaLabel": "Migration Audit Input (JSON Register, Raw .sql DDL, schema.prisma, or Alembic .py)",
    "workflow": [
      "Load a JSON migration verification register, raw PostgreSQL/MySQL .sql migration, Prisma schema.prisma, or Alembic .py script.",
      "Verify `downSql` / `-- migrate:down` / `def downgrade()` exists and restores `postRollbackChecksum === preChecksum`.",
      "Scan DDL statements for blocking `CREATE INDEX` without `CONCURRENTLY`, `ADD COLUMN NOT NULL`, `ALTER COLUMN TYPE`, and missing `SET lock_timeout`.",
      "Flag `DROP COLUMN` / `DROP TABLE` / `TRUNCATE`, unindexed foreign keys, and export lock-safe patches, SARIF 2.1.0, or PR Markdown."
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
      },
      {
        "id": "raw-postgres-ddl",
        "label": "Raw PostgreSQL DDL Migration (.sql)",
        "filename": "20261213_billing_schema.sql",
        "input": RAW_SQL_PRESET
      },
      {
        "id": "prisma-schema-audit",
        "label": "Prisma schema.prisma Audit",
        "filename": "schema.prisma",
        "input": PRISMA_PRESET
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
      "version": "3.5.0",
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
        "Raw .sql / Prisma / Alembic Parser",
        "Lock-Safe CONCURRENTLY Patch & SARIF 2.1.0 Export"
      ],
      "replacedFrom": null,
      "discardReason": null
    }
  };

  const MAX_INPUT = 500000;
  const SEVERITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };
  const PRISMA_SCALARS = new Set([
    'String', 'Boolean', 'Int', 'BigInt', 'Float', 'Decimal', 'DateTime', 'Json', 'Bytes'
  ]);
  const VOLATILE_DEFAULT_RE = /\b(now|clock_timestamp|statement_timestamp|transaction_timestamp|timeofday|random|gen_random_uuid|uuid_generate_v1|uuid_generate_v4|nextval|current_timestamp|current_time|current_date|uuid)\s*(\(\s*\)|\([^)]*\))?/i;

  function fail(msg) { throw new Error(msg); }
  function clip(v, max) { return String(v == null ? '' : v).slice(0, max || 4000); }

  function cleanIdent(raw) {
    return String(raw || '').trim().replace(/^["`\[\]]+|["`\[\]]+$/g, '').replace(/["`]/g, '');
  }

  function normIdent(raw) {
    const cleaned = cleanIdent(raw).toLowerCase();
    const parts = cleaned.split('.');
    return parts[parts.length - 1] || cleaned;
  }

  function sanitizeName(raw) {
    return cleanIdent(raw).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'col';
  }

  function finding(severity, title, detail, meta, opts) {
    const o = opts || {};
    const out = {
      severity: SEVERITY_RANK[severity] == null ? 'medium' : severity,
      title: clip(title, 220),
      detail: clip(detail, 1200),
      meta: clip(meta, 180)
    };
    if (o.ruleId) out.ruleId = String(o.ruleId);
    if (Number.isInteger(o.startLine) && o.startLine > 0) out.startLine = o.startLine;
    else out.startLine = 1;
    if (o.uri) out.uri = String(o.uri);
    if (o.fixPatch) out.fixPatch = clip(o.fixPatch, 2400);
    return out;
  }

  function gateOf(findings) {
    if (findings.some(f => f.severity === 'critical')) return 'Blocked';
    if (findings.some(f => f.severity === 'high')) return 'Review required';
    if (findings.some(f => f.severity === 'medium')) return 'Review';
    return 'Ready';
  }

  function buildPatchArtifact(findings, format) {
    const patches = (findings || []).filter(f => f.fixPatch);
    if (!patches.length) return '';
    const commentPrefix = format === 'alembic' ? '# ' : format === 'prisma' ? '// ' : '-- ';
    const lines = [
      commentPrefix + 'T148 Migration Rig · Suggested Lock-Safe Rewrite Patches',
      commentPrefix + 'Review and apply in order before production rollout.',
      ''
    ];
    patches.forEach((f, idx) => {
      const loc = (f.uri ? f.uri + ':' : 'line ') + (f.startLine || 1);
      lines.push(commentPrefix + '[' + (f.ruleId || ('T148-' + String(idx + 1).padStart(3, '0'))) + '] (' + loc + ') ' + f.title);
      lines.push(f.fixPatch.trim());
      lines.push('');
    });
    return lines.join('\n').trim() + '\n';
  }

  function finalize(summary, metrics, findings, extra) {
    const sorted = (findings || []).slice().sort((a, b) => {
      const rankDiff = (SEVERITY_RANK[a.severity] ?? 2) - (SEVERITY_RANK[b.severity] ?? 2);
      if (rankDiff !== 0) return rankDiff;
      return (a.startLine || 1) - (b.startLine || 1);
    }).slice(0, 120);
    const gate = gateOf(sorted);
    const mList = (metrics || []).slice(0, 5);
    mList.push({ label: 'Case gate', value: gate, tone: gate === 'Blocked' ? 'bad' : gate === 'Ready' ? 'good' : 'warn' });
    const fmt = (extra && extra.sourceFormat) || 'json';
    const artifactExt = fmt === 'alembic' ? '.py' : fmt === 'prisma' ? '.prisma' : '.sql';
    const generatedArtifact = (extra && typeof extra.artifact === 'string') ? extra.artifact : buildPatchArtifact(sorted, fmt);
    return Object.assign({
      summary: ('Case ' + SPEC.case.id + ' · ' + gate + ': ' + summary).slice(0, 1400),
      metrics: mList,
      findings: sorted,
      artifact: generatedArtifact,
      artifactExt,
      domainRows: [],
      domainColumns: [],
      tags: [SPEC.categoryLabel, SPEC.mode, 'bespoke-v3.5', fmt],
      case: Object.assign({}, SPEC.case, { gate })
    }, extra || {});
  }

  /* =========================================================================
   * FORMAT AUTO-DETECTION
   * ========================================================================= */
  function detectFormat(rawText, filename) {
    const ext = filename ? String(filename).trim().toLowerCase().match(/(\.[a-z0-9]+)$/)?.[1] : '';
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return 'empty';

    if (ext === '.prisma') return 'prisma';
    if (ext === '.py') return 'alembic';
    if (ext === '.sql') return 'sql';
    if (ext === '.json') {
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';
    }

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';

    if (
      /\bmodel\s+[A-Za-z_]\w*\s*\{/.test(trimmed) ||
      /\bdatasource\s+\w+\s*\{/.test(trimmed) ||
      /\bgenerator\s+\w+\s*\{/.test(trimmed) ||
      /@relation\s*\(/.test(trimmed) ||
      /@@index\s*\(/.test(trimmed)
    ) {
      return 'prisma';
    }

    if (
      /\bdef\s+(?:upgrade|downgrade)\s*\(/.test(trimmed) ||
      /\bfrom\s+alembic\s+import\b/.test(trimmed) ||
      /\bop\.(?:create_index|add_column|drop_column|drop_table|alter_column|create_foreign_key|execute|create_table)\s*\(/.test(trimmed)
    ) {
      return 'alembic';
    }

    if (
      /\b(?:CREATE\s+(?:UNIQUE\s+)?INDEX|ALTER\s+TABLE|DROP\s+(?:TABLE|INDEX|COLUMN)|TRUNCATE\b|CREATE\s+TABLE|SET\s+(?:LOCAL\s+|SESSION\s+)?(?:lock_timeout|statement_timeout|lock_wait_timeout)|BEGIN\b)/i.test(trimmed) ||
      /--\s*(?:migrate:(?:up|down)|\+?goose\s+(?:Up|Down)|\+?migrate\s+(?:Up|Down)|Down\b)/i.test(trimmed)
    ) {
      return 'sql';
    }

    return 'unknown';
  }

  /* =========================================================================
   * RAW SQL STATEMENT-LEVEL PARSER (PostgreSQL / MySQL)
   * ========================================================================= */
  function splitTopLevelCommas(str) {
    const parts = [];
    let depth = 0, inSingle = false, inDouble = false, start = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (inSingle) {
        if (ch === "'" && str[i + 1] === "'") { i++; continue; }
        if (ch === "'") inSingle = false;
        continue;
      }
      if (inDouble) {
        if (ch === '"' && str[i + 1] === '"') { i++; continue; }
        if (ch === '"') inDouble = false;
        continue;
      }
      if (ch === "'") { inSingle = true; continue; }
      if (ch === '"') { inDouble = true; continue; }
      if (ch === '(') depth++;
      else if (ch === ')' && depth > 0) depth--;
      else if (ch === ',' && depth === 0) {
        parts.push(str.slice(start, i).trim());
        start = i + 1;
      }
    }
    const tail = str.slice(start).trim();
    if (tail) parts.push(tail);
    return parts;
  }

  function extractAlterClauses(cleanSql) {
    const m = cleanSql.match(/^ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*)(?:\.(?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))?)\s+([\s\S]+)$/i);
    if (!m) return null;
    const tableRaw = m[1];
    const body = m[2].replace(/;\s*$/, '').trim();
    return {
      tableRaw,
      table: cleanIdent(tableRaw),
      normTable: normIdent(tableRaw),
      clauses: splitTopLevelCommas(body)
    };
  }

  function parseSqlMigration(rawText, filename) {
    const text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const statements = [];
    let currentSection = 'up';
    let hasDownMarker = false;
    let downMarkerLine = null;
    let downMarkedIrreversible = false;
    let rowHint = null;

    const rowHintMatch = text.match(/--\s*(?:table_rows|rows|estimated_rows)\s*[:=]\s*([\d,_]+)/i);
    if (rowHintMatch) {
      const parsedRows = Number(rowHintMatch[1].replace(/[,_]/g, ''));
      if (Number.isFinite(parsedRows) && parsedRows > 0) rowHint = parsedRows;
    }

    let line = 1;
    let i = 0;
    const n = text.length;

    let stmtRaw = '';
    let stmtClean = '';
    let stmtStartLine = null;
    let stmtSection = currentSection;

    function flushStmt(endLine) {
      const clean = stmtClean.replace(/\s+/g, ' ').trim();
      const raw = stmtRaw.trim();
      if (clean && raw) {
        statements.push({
          index: statements.length,
          section: stmtSection,
          startLine: stmtStartLine || endLine,
          endLine,
          rawSql: raw,
          cleanSql: clean
        });
      }
      stmtRaw = '';
      stmtClean = '';
      stmtStartLine = null;
      stmtSection = currentSection;
    }

    function inspectCommentMarker(commentBody, commentLine) {
      const trimmed = commentBody.trim();
      if (/^(?:\+?goose\s+down|\+?migrate\s+down|migrate\s*:\s*down|@down|down(?:\s+migration)?|rollback(?:\s+migration)?|==+\s*down\b)/i.test(trimmed)) {
        if (stmtClean.trim()) flushStmt(commentLine);
        currentSection = 'down';
        stmtSection = 'down';
        hasDownMarker = true;
        if (downMarkerLine == null) downMarkerLine = commentLine;
      } else if (/^(?:\+?goose\s+up|\+?migrate\s+up|migrate\s*:\s*up|@up|up(?:\s+migration)?|==+\s*up\b)/i.test(trimmed)) {
        if (stmtClean.trim()) flushStmt(commentLine);
        currentSection = 'up';
        stmtSection = 'up';
      } else if (currentSection === 'down' && /^(?:noop|no-op|irreversible|none|empty)\b/i.test(trimmed)) {
        downMarkedIrreversible = true;
      }
    }

    while (i < n) {
      const ch = text[i];
      const next = text[i + 1];

      // Single-line comment --
      if (ch === '-' && next === '-') {
        const commentLine = line;
        let j = i + 2;
        while (j < n && text[j] !== '\n') j++;
        const commentBody = text.slice(i + 2, j);
        inspectCommentMarker(commentBody, commentLine);
        if (stmtStartLine !== null) {
          stmtRaw += text.slice(i, j);
          stmtClean += ' ';
        }
        i = j;
        continue;
      }

      // Block comment /* ... */
      if (ch === '/' && next === '*') {
        const commentLine = line;
        let j = i + 2;
        while (j < n && !(text[j] === '*' && text[j + 1] === '/')) {
          if (text[j] === '\n') line++;
          j++;
        }
        const commentBody = text.slice(i + 2, j);
        inspectCommentMarker(commentBody, commentLine);
        if (j < n) j += 2;
        if (stmtStartLine !== null) {
          stmtRaw += text.slice(i, j);
          stmtClean += ' ';
        }
        i = j;
        continue;
      }

      // Single-quoted string '...'
      if (ch === "'") {
        if (stmtStartLine === null) { stmtStartLine = line; stmtSection = currentSection; }
        let j = i + 1;
        while (j < n) {
          if (text[j] === '\n') line++;
          if (text[j] === "'" && text[j + 1] === "'") { j += 2; continue; }
          if (text[j] === '\\' && j + 1 < n) { j += 2; continue; }
          if (text[j] === "'") { j++; break; }
          j++;
        }
        const lit = text.slice(i, j);
        stmtRaw += lit;
        stmtClean += lit;
        i = j;
        continue;
      }

      // Double-quoted identifier "..."
      if (ch === '"') {
        if (stmtStartLine === null) { stmtStartLine = line; stmtSection = currentSection; }
        let j = i + 1;
        while (j < n) {
          if (text[j] === '\n') line++;
          if (text[j] === '"' && text[j + 1] === '"') { j += 2; continue; }
          if (text[j] === '"') { j++; break; }
          j++;
        }
        const lit = text.slice(i, j);
        stmtRaw += lit;
        stmtClean += lit;
        i = j;
        continue;
      }

      // Backtick identifier `...`
      if (ch === '`') {
        if (stmtStartLine === null) { stmtStartLine = line; stmtSection = currentSection; }
        let j = i + 1;
        while (j < n) {
          if (text[j] === '\n') line++;
          if (text[j] === '`') { j++; break; }
          j++;
        }
        const lit = text.slice(i, j);
        stmtRaw += lit;
        stmtClean += lit;
        i = j;
        continue;
      }

      // PostgreSQL dollar-quoted string $tag$...$tag$
      if (ch === '$') {
        const tagMatch = text.slice(i).match(/^\$([a-zA-Z_]\w*)?\$/);
        if (tagMatch) {
          const tag = tagMatch[0];
          if (stmtStartLine === null) { stmtStartLine = line; stmtSection = currentSection; }
          let j = i + tag.length;
          const endIdx = text.indexOf(tag, j);
          const stop = endIdx === -1 ? n : endIdx + tag.length;
          for (let k = j; k < stop; k++) {
            if (text[k] === '\n') line++;
          }
          const lit = text.slice(i, stop);
          stmtRaw += lit;
          stmtClean += lit;
          i = stop;
          continue;
        }
      }

      // Semicolon ends statement
      if (ch === ';') {
        if (stmtStartLine !== null) {
          stmtRaw += ';';
          flushStmt(line);
        }
        i++;
        continue;
      }

      // Whitespace
      if (/\s/.test(ch)) {
        if (stmtStartLine !== null) {
          stmtRaw += ch;
          stmtClean += (ch === '\n' ? ' ' : ch);
        }
        if (ch === '\n') line++;
        i++;
        continue;
      }

      // Normal SQL token character
      if (stmtStartLine === null) {
        stmtStartLine = line;
        stmtSection = currentSection;
      }
      stmtRaw += ch;
      stmtClean += ch;
      i++;
    }

    if (stmtClean.trim()) flushStmt(line);

    const upStatements = statements.filter(s => s.section === 'up');
    const downStatements = statements.filter(s => s.section === 'down');

    let lockTimeoutLine = null;
    let statementTimeoutLine = null;
    let hasTransactionBlock = false;
    const indexedByTable = {};

    function markIndexed(tableRaw, colsRaw) {
      const tbl = normIdent(tableRaw);
      const firstCol = normIdent(String(colsRaw || '').split(',')[0].replace(/\s+(?:ASC|DESC|NULLS\s+\w+|COLLATE\s+\S+|\w+_ops)\b/ig, '').trim());
      if (!tbl || !firstCol) return;
      if (!indexedByTable[tbl]) indexedByTable[tbl] = new Set();
      indexedByTable[tbl].add(firstCol);
    }

    upStatements.forEach(stmt => {
      const sql = stmt.cleanSql;
      if (/^SET\s+(?:LOCAL\s+|SESSION\s+)?(?:lock_timeout|lock_wait_timeout)\b/i.test(sql)) {
        if (lockTimeoutLine == null) lockTimeoutLine = stmt.startLine;
      }
      if (/^SET\s+(?:LOCAL\s+|SESSION\s+)?statement_timeout\b/i.test(sql)) {
        if (statementTimeoutLine == null) statementTimeoutLine = stmt.startLine;
      }
      if (/^(?:BEGIN|START\s+TRANSACTION)\b/i.test(sql)) {
        hasTransactionBlock = true;
      }
      const idxMatch = sql.match(/^CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?(?:\S+\s+)?ON\s+(?:ONLY\s+)?((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*)(?:\.(?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))?)\s*(?:USING\s+\w+\s*)?\(([^)]+)\)/i);
      if (idxMatch) {
        markIndexed(idxMatch[1], idxMatch[2]);
      }
      const alter = extractAlterClauses(sql);
      if (alter) {
        alter.clauses.forEach(cl => {
          const uniq = cl.match(/^ADD\s+(?:CONSTRAINT\s+\S+\s+)?(?:UNIQUE|INDEX|KEY)\s*(?:\S+\s*)?\(([^)]+)\)/i);
          if (uniq) markIndexed(alter.tableRaw, uniq[1]);
        });
      }
    });

    return {
      format: 'sql',
      filename: filename || 'migration.sql',
      largeTableThreshold: 100000,
      lineCount: text.split('\n').length,
      statements,
      upStatements,
      downStatements,
      meta: {
        hasLockTimeout: lockTimeoutLine !== null,
        lockTimeoutLine,
        hasStatementTimeout: statementTimeoutLine !== null,
        statementTimeoutLine,
        hasTransactionBlock,
        hasDownSection: hasDownMarker && downStatements.length > 0 && !downMarkedIrreversible,
        hasDownMarker,
        downMarkerLine,
        downMarkedIrreversible,
        indexedByTable,
        rowHint
      },
      rawText: text
    };
  }

  /* =========================================================================
   * PRISMA schema.prisma PARSER
   * ========================================================================= */
  function parsePrismaSchema(rawText, filename) {
    const text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const lines = text.split('\n');
    const models = [];
    const enums = new Set();
    let currentModel = null;
    let inEnum = false;
    let braceDepth = 0;

    for (let idx = 0; idx < lines.length; idx++) {
      const lineNum = idx + 1;
      const rawLine = lines[idx];
      const code = rawLine.replace(/\/\/.*$/, '').trim();
      if (!code) continue;

      if (!currentModel && !inEnum) {
        const enumMatch = code.match(/^enum\s+([A-Za-z_]\w*)\s*\{/);
        if (enumMatch) {
          enums.add(enumMatch[1]);
          if (!code.includes('}')) inEnum = true;
          continue;
        }
        const modelMatch = code.match(/^model\s+([A-Za-z_]\w*)\s*\{/);
        if (modelMatch) {
          currentModel = {
            name: modelMatch[1],
            startLine: lineNum,
            endLine: lineNum,
            fields: [],
            blockIndexes: [],
            fkScalarFields: new Set()
          };
          braceDepth = (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length;
          if (braceDepth <= 0) {
            models.push(currentModel);
            currentModel = null;
          }
          continue;
        }
        continue;
      }

      if (inEnum) {
        if (code.includes('}')) inEnum = false;
        continue;
      }

      braceDepth += (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length;
      if (braceDepth <= 0) {
        currentModel.endLine = lineNum;
        models.push(currentModel);
        currentModel = null;
        continue;
      }

      // Block-level attributes: @@index, @@unique, @@id
      const blkIdx = code.match(/^@@(index|unique|id)\s*\(\s*\[([^\]]+)\]/);
      if (blkIdx) {
        const cols = blkIdx[2].split(',').map(s => s.trim().replace(/\(.*\)$/, '').trim()).filter(Boolean);
        currentModel.blockIndexes.push({ kind: blkIdx[1], fields: cols, line: lineNum });
        continue;
      }
      if (code.startsWith('@@')) continue;

      // Field definition: name Type[?][[]] @attrs...
      const fieldMatch = code.match(/^([a-zA-Z_]\w*)\s+([A-Za-z_]\w*(?:\([^)]*\))?)(\[\])?(\?)?(?:\s+(.*))?$/);
      if (fieldMatch) {
        const fieldName = fieldMatch[1];
        const baseType = fieldMatch[2];
        const isList = Boolean(fieldMatch[3]);
        const isOptional = Boolean(fieldMatch[4]);
        const attrs = (fieldMatch[5] || '').trim();

        const relMatch = attrs.match(/@relation\s*\(([^)]*)\)/);
        let relationFields = null;
        if (relMatch) {
          const fMatch = relMatch[1].match(/\bfields\s*:\s*\[([^\]]+)\]/);
          if (fMatch) {
            relationFields = fMatch[1].split(',').map(s => s.trim()).filter(Boolean);
            relationFields.forEach(rf => currentModel.fkScalarFields.add(rf));
          }
        }

        const dbAttrMatch = attrs.match(/@db\.([A-Za-z_]\w*(?:\([^)]*\))?)/);
        currentModel.fields.push({
          name: fieldName,
          baseType,
          isList,
          isOptional,
          attrs,
          line: lineNum,
          hasDefault: /@default\s*\(/.test(attrs),
          hasId: /@id\b/.test(attrs),
          hasUnique: /@unique\b/.test(attrs),
          hasUpdatedAt: /@updatedAt\b/.test(attrs),
          hasRelation: Boolean(relMatch),
          relationFields,
          dbAttr: dbAttrMatch ? ('@db.' + dbAttrMatch[1]) : null,
          rawLine: rawLine.trim()
        });
      }
    }

    return {
      format: 'prisma',
      filename: filename || 'schema.prisma',
      largeTableThreshold: 100000,
      lineCount: lines.length,
      models,
      enums: Array.from(enums),
      rawText: text
    };
  }

  /* =========================================================================
   * ALEMBIC .py MIGRATION PARSER
   * ========================================================================= */
  function parseAlembicMigration(rawText, filename) {
    const text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const lines = text.split('\n');

    // Locate def upgrade and def downgrade line ranges
    let upgradeRange = null;
    let downgradeRange = null;
    const funcDefs = [];

    for (let idx = 0; idx < lines.length; idx++) {
      const m = lines[idx].match(/^([ \t]*)def\s+([a-zA-Z_]\w*)\s*\([^)]*\)\s*(?:->\s*[^:]+)?\s*:/);
      if (m) {
        funcDefs.push({ name: m[2], indent: m[1].length, startLine: idx + 1, endLine: lines.length });
      }
    }

    for (let f = 0; f < funcDefs.length; f++) {
      const fn = funcDefs[f];
      let endLine = lines.length;
      for (let idx = fn.startLine; idx < lines.length; idx++) {
        const ln = lines[idx];
        const trimmed = ln.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const indent = (ln.match(/^([ \t]*)/) || ['', ''])[1].length;
        if (indent <= fn.indent) {
          endLine = idx;
          break;
        }
      }
      fn.endLine = endLine;
      if (fn.name === 'upgrade') upgradeRange = fn;
      if (fn.name === 'downgrade') downgradeRange = fn;
    }

    function sectionAt(lineNum) {
      if (downgradeRange && lineNum >= downgradeRange.startLine && lineNum <= downgradeRange.endLine) return 'down';
      if (upgradeRange && lineNum >= upgradeRange.startLine && lineNum <= upgradeRange.endLine) return 'up';
      return 'up';
    }

    // Check if downgrade is empty / pass / NotImplementedError
    let downgradeEmpty = !downgradeRange;
    if (downgradeRange) {
      const bodyLines = [];
      let inTriple = null;
      for (let lnIdx = downgradeRange.startLine; lnIdx < downgradeRange.endLine; lnIdx++) {
        const trimmed = lines[lnIdx].trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        if (inTriple) {
          if (trimmed.includes(inTriple)) inTriple = null;
          continue;
        }
        if (trimmed.startsWith('"""') || trimmed.startsWith("'''")) {
          const q = trimmed.slice(0, 3);
          const rest = trimmed.slice(3);
          if (!rest.includes(q)) inTriple = q;
          continue;
        }
        const noComment = trimmed.replace(/#.*$/, '').trim();
        if (noComment) bodyLines.push(noComment);
      }
      if (
        !bodyLines.length ||
        bodyLines.every(l => l === 'pass' || l === '...' || l === 'return' || l === 'return None' || /^raise\s+NotImplementedError\b/.test(l))
      ) {
        downgradeEmpty = true;
      }
    }

    // Extract balanced op.<method>(...) calls with exact startLine
    const ops = [];
    let i = 0, line = 1;
    const n = text.length;

    while (i < n) {
      const ch = text[i];
      if (ch === '#') {
        while (i < n && text[i] !== '\n') i++;
        continue;
      }
      if (ch === '\n') { line++; i++; continue; }

      // Skip string literals at top scan
      if (ch === '"' || ch === "'") {
        const triple = text.slice(i, i + 3) === ch + ch + ch;
        const delim = triple ? ch + ch + ch : ch;
        i += delim.length;
        while (i < n) {
          if (text[i] === '\n') line++;
          if (!triple && text[i] === '\\') { i += 2; continue; }
          if (text.slice(i, i + delim.length) === delim) { i += delim.length; break; }
          i++;
        }
        continue;
      }

      // Match op.<method>(
      if (text.slice(i, i + 3) === 'op.' && (i === 0 || !/[A-Za-z0-9_]/.test(text[i - 1]))) {
        const callMatch = text.slice(i).match(/^op\.([a-zA-Z_]\w*)\s*\(/);
        if (callMatch) {
          const method = callMatch[1];
          const startLine = line;
          const callStart = i;
          let j = i + callMatch[0].length;
          let depth = 1;
          while (j < n && depth > 0) {
            const c = text[j];
            if (c === '\n') { line++; j++; continue; }
            if (c === '#') {
              while (j < n && text[j] !== '\n') j++;
              continue;
            }
            if (c === '"' || c === "'") {
              const triple = text.slice(j, j + 3) === c + c + c;
              const delim = triple ? c + c + c : c;
              j += delim.length;
              while (j < n) {
                if (text[j] === '\n') line++;
                if (!triple && text[j] === '\\') { j += 2; continue; }
                if (text.slice(j, j + delim.length) === delim) { j += delim.length; break; }
                j++;
              }
              continue;
            }
            if (c === '(') depth++;
            else if (c === ')') depth--;
            j++;
          }
          const rawCall = text.slice(callStart, j);
          const argsText = rawCall.slice(callMatch[0].length, rawCall.length - 1);
          ops.push({
            method,
            section: sectionAt(startLine),
            startLine,
            endLine: line,
            rawCall,
            argsText
          });
          i = j;
          continue;
        }
      }
      i++;
    }

    return {
      format: 'alembic',
      filename: filename || 'alembic_migration.py',
      largeTableThreshold: 100000,
      lineCount: lines.length,
      upgradeRange,
      downgradeRange,
      downgradeEmpty,
      ops,
      rawText: text
    };
  }

  /* =========================================================================
   * PUBLIC parseExternalFormat(rawText, filename)
   * ========================================================================= */
  function parseExternalFormat(rawText, filename) {
    if (rawText == null) fail('Provide migration input text.');
    if (typeof rawText === 'object') {
      if (rawText.format && (rawText.statements || rawText.models || rawText.ops || rawText.records)) return rawText;
      return { format: 'json', filename: filename || 'migration-register.json', payload: rawText };
    }
    const str = String(rawText);
    if (!str.trim()) fail('Empty migration input.');
    if (str.length > MAX_INPUT) fail('Input exceeds ' + MAX_INPUT.toLocaleString() + ' character safety limit.');

    const fmt = detectFormat(str, filename);
    if (fmt === 'json') {
      const parsed = JSON.parse(str);
      const unwrapped = (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && !parsed.records && parsed.input && typeof parsed.input === 'object')
        ? parsed.input
        : parsed;
      return {
        format: 'json',
        filename: filename || 'migration-register.json',
        payload: unwrapped,
        rawText: str
      };
    }
    if (fmt === 'sql') return parseSqlMigration(str, filename);
    if (fmt === 'prisma') return parsePrismaSchema(str, filename);
    if (fmt === 'alembic') return parseAlembicMigration(str, filename);

    fail('Unrecognized migration format. Provide a JSON register, raw .sql DDL, Prisma schema.prisma, or Alembic .py migration.');
  }

  /* =========================================================================
   * RAW SQL RULE ENGINE
   * ========================================================================= */
  function buildConcurrentIndexPatch(rawSql, hasTransactionBlock) {
    const rewritten = rawSql.replace(/^(\s*CREATE\s+(?:UNIQUE\s+)?INDEX)\b/i, '$1 CONCURRENTLY');
    const cleanOut = rewritten.endsWith(';') ? rewritten : (rewritten + ';');
    if (hasTransactionBlock) {
      return '-- Run outside BEGIN/COMMIT transaction block:\n' + cleanOut;
    }
    return cleanOut;
  }

  function evaluateSqlMigration(parsed) {
    const uri = parsed.filename || 'migration.sql';
    const upStmts = parsed.upStatements || [];
    const downStmts = parsed.downStatements || [];
    if (!upStmts.length && !downStmts.length) {
      fail('No executable SQL statements found in ' + uri + '.');
    }

    const findings = [];
    const domainRows = [];
    const parsedRecords = [];
    const reverseDownScaffolds = [];
    let rollbackBreaks = 0;
    let lockHazards = 0;
    const alterTableStmts = [];
    const indexedByTable = parsed.meta.indexedByTable || {};
    const estRows = parsed.meta.rowHint || parsed.largeTableThreshold;

    upStmts.forEach((stmt, idx) => {
      const sql = stmt.cleanSql;
      const raw = stmt.rawSql;
      const line = stmt.startLine;
      const issues = [];
      let targetTable = '';
      let stmtHasWriteLock = false;
      let stmtHasDestructive = false;
      let stmtHasUnindexedFk = false;
      let stmtFixPatch = '';
      const migLabel = 'L' + line + ' · ' + sql.split(/\s+/).slice(0, 3).join(' ').toUpperCase();

      // 1. CREATE [UNIQUE] INDEX without CONCURRENTLY
      const createIdx = sql.match(/^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:(CONCURRENTLY)\s+)?(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z_"`][\w$."`]*\s+)?ON\s+(?:ONLY\s+)?((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*)(?:\.(?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))?)/i);
      if (createIdx) {
        const isUnique = Boolean(createIdx[1]);
        const isConcurrent = Boolean(createIdx[2]);
        const idxName = cleanIdent((createIdx[3] || '').trim()) || 'idx_name';
        targetTable = cleanIdent(createIdx[4]);
        reverseDownScaffolds.push('DROP INDEX CONCURRENTLY IF EXISTS ' + idxName + ';');
        if (!isConcurrent) {
          lockHazards++;
          stmtHasWriteLock = true;
          issues.push('WRITE LOCK');
          const patch = buildConcurrentIndexPatch(raw, parsed.meta.hasTransactionBlock);
          stmtFixPatch = patch;
          findings.push(finding(
            'critical',
            'Blocking `CREATE ' + (isUnique ? 'UNIQUE ' : '') + 'INDEX` without `CONCURRENTLY` on `' + targetTable + '` (line ' + line + ')',
            'Acquires a PostgreSQL `SHARE` table lock (compatible only with `ACCESS SHARE` reads) that blocks all concurrent `INSERT`, `UPDATE`, and `DELETE` writes until the index build completes.',
            migLabel,
            { ruleId: 'T148-001', startLine: line, uri, fixPatch: patch }
          ));
        }
      }

      // 2. DROP TABLE / TRUNCATE
      const dropTbl = sql.match(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*)(?:\.(?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))?)/i);
      if (dropTbl) {
        targetTable = cleanIdent(dropTbl[1]);
        lockHazards++;
        stmtHasDestructive = true;
        issues.push('DESTRUCTIVE DDL');
        const patch = '-- Expand-contract: stop all reads/writes to ' + targetTable + ', snapshot backup, then drop in release N+1:\n-- DROP TABLE IF EXISTS ' + targetTable + ';';
        stmtFixPatch = patch;
        findings.push(finding(
          'high',
          'Destructive `DROP TABLE ' + targetTable + '` violates expand-contract (line ' + line + ')',
          'Dropping a table causes irreversible data loss and crashes N-1 application replicas still querying `' + targetTable + '`.',
          migLabel,
          { ruleId: 'T148-004', startLine: line, uri, fixPatch: patch }
        ));
      }

      const truncTbl = sql.match(/^TRUNCATE\s+(?:TABLE\s+)?(?:ONLY\s+)?((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*)(?:\.(?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))?)/i);
      if (truncTbl) {
        targetTable = cleanIdent(truncTbl[1]);
        lockHazards++;
        stmtHasDestructive = true;
        issues.push('DESTRUCTIVE DDL');
        const patch = '-- Avoid TRUNCATE (ACCESS EXCLUSIVE + irreversible data wipe); archive or delete in bounded batches instead.';
        stmtFixPatch = patch;
        findings.push(finding(
          'high',
          'Destructive `TRUNCATE ' + targetTable + '` acquires `ACCESS EXCLUSIVE` & wipes rows (line ' + line + ')',
          '`TRUNCATE` locks out all readers/writers and cannot be rolled back once committed.',
          migLabel,
          { ruleId: 'T148-004', startLine: line, uri, fixPatch: patch }
        ));
      }

      // 3. ALTER TABLE clauses
      const alter = extractAlterClauses(sql);
      if (alter) {
        targetTable = alter.table;
        alterTableStmts.push({ stmt, alter });

        alter.clauses.forEach(cl => {
          // 3a. ADD COLUMN ... NOT NULL (missing default or volatile default)
          const addColMatch = cl.match(/^ADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?(?!CONSTRAINT\b|PRIMARY\b|UNIQUE\b|FOREIGN\b|CHECK\b|INDEX\b|KEY\b|PARTITION\b)((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))\s+([\s\S]+)$/i);
          if (addColMatch) {
            const colName = cleanIdent(addColMatch[1]);
            const colRest = addColMatch[2].trim();
            const typeMatch = colRest.match(/^([a-zA-Z_][\w\s[\]]*(?:\([^)]+\))?)(?=\s+(?:NOT\s+NULL|NULL|DEFAULT|PRIMARY|UNIQUE|REFERENCES|CHECK|CONSTRAINT|GENERATED|COLLATE)\b|$)/i);
            const colType = (typeMatch ? typeMatch[1] : colRest.split(/\s+/)[0]).trim();
            const isNotNull = /\bNOT\s+NULL\b/i.test(colRest);
            const isGenerated = /\bGENERATED\s+(?:ALWAYS|BY\s+DEFAULT)\s+AS\b/i.test(colRest);
            const defaultMatch = colRest.match(/\bDEFAULT\s+(.+?)(?=\s+(?:NOT\s+NULL|NULL|PRIMARY|UNIQUE|REFERENCES|CHECK|CONSTRAINT|COLLATE)\b|$)/i);
            const hasDefault = Boolean(defaultMatch);
            const defaultExpr = defaultMatch ? defaultMatch[1].trim() : '';
            const hasVolatileDefault = hasDefault && VOLATILE_DEFAULT_RE.test(defaultExpr);
            const chkName = 'chk_' + sanitizeName(alter.table) + '_' + sanitizeName(colName) + '_not_null';

            reverseDownScaffolds.push('ALTER TABLE ' + alter.table + ' DROP COLUMN IF EXISTS ' + colName + ';');

            if (isNotNull && !hasDefault && !isGenerated) {
              lockHazards++;
              stmtHasWriteLock = true;
              issues.push('ADD COL NOT NULL');
              const patch = [
                '-- Step 1 (Expand): add nullable column without table rewrite',
                'ALTER TABLE ' + alter.table + ' ADD COLUMN ' + colName + ' ' + colType + ';',
                '-- Step 2: backfill rows in batches, then enforce NOT NULL safely',
                'ALTER TABLE ' + alter.table + ' ADD CONSTRAINT ' + chkName + ' CHECK (' + colName + ' IS NOT NULL) NOT VALID;',
                'ALTER TABLE ' + alter.table + ' VALIDATE CONSTRAINT ' + chkName + ';'
              ].join('\n');
              stmtFixPatch = stmtFixPatch || patch;
              findings.push(finding(
                'critical',
                'Blocking `ADD COLUMN ' + colName + ' NOT NULL` without `DEFAULT` on `' + alter.table + '` (line ' + line + ')',
                'Adding a `NOT NULL` column without a default fails on populated tables and acquires an `ACCESS EXCLUSIVE` lock. Use a 2-step nullable add + batched backfill + `NOT VALID` `CHECK` constraint.',
                migLabel,
                { ruleId: 'T148-006', startLine: line, uri, fixPatch: patch }
              ));
            } else if (hasVolatileDefault) {
              lockHazards++;
              stmtHasWriteLock = true;
              issues.push('VOLATILE DEFAULT');
              const patch = [
                '-- Step 1: add nullable column first (avoids full table rewrite from volatile DEFAULT ' + defaultExpr + ')',
                'ALTER TABLE ' + alter.table + ' ADD COLUMN ' + colName + ' ' + colType + ';',
                'ALTER TABLE ' + alter.table + ' ALTER COLUMN ' + colName + ' SET DEFAULT ' + defaultExpr + ';',
                '-- Step 2: backfill existing NULL rows in batches, then validate NOT NULL',
                'ALTER TABLE ' + alter.table + ' ADD CONSTRAINT ' + chkName + ' CHECK (' + colName + ' IS NOT NULL) NOT VALID;',
                'ALTER TABLE ' + alter.table + ' VALIDATE CONSTRAINT ' + chkName + ';'
              ].join('\n');
              stmtFixPatch = stmtFixPatch || patch;
              findings.push(finding(
                'high',
                'Volatile `DEFAULT ' + defaultExpr + '` on `ADD COLUMN ' + colName + '` triggers full table rewrite on `' + alter.table + '` (line ' + line + ')',
                'Volatile defaults (`now()`, `random()`, `gen_random_uuid()`, etc.) defeat PostgreSQL fast-default optimization (and rewrite tables on PG <11), holding an `ACCESS EXCLUSIVE` lock.',
                migLabel,
                { ruleId: 'T148-007', startLine: line, uri, fixPatch: patch }
              ));
            }

            // Inline REFERENCES without index
            if (/\bREFERENCES\b/i.test(colRest)) {
              const normCol = normIdent(colName);
              const isIndexed = Boolean(indexedByTable[alter.normTable] && indexedByTable[alter.normTable].has(normCol));
              if (!isIndexed) {
                stmtHasUnindexedFk = true;
                issues.push('UNINDEXED FK');
                const idxName = 'idx_' + sanitizeName(alter.table) + '_' + sanitizeName(colName);
                const patch = 'CREATE INDEX CONCURRENTLY ' + idxName + ' ON ' + alter.table + ' (' + colName + ');';
                stmtFixPatch = stmtFixPatch || patch;
                findings.push(finding(
                  'medium',
                  'Unindexed foreign key `' + alter.table + '(' + colName + ')` (line ' + line + ')',
                  'Adding a `REFERENCES` column without a supporting index causes sequential scans and lock contention during parent deletes.',
                  migLabel,
                  { ruleId: 'T148-005', startLine: line, uri, fixPatch: patch }
                ));
              }
            }
          }

          // 3b. ALTER COLUMN ... TYPE (or MySQL MODIFY/CHANGE COLUMN)
          const alterTypeMatch = cl.match(/^ALTER\s+(?:COLUMN\s+)?((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))\s+(?:SET\s+DATA\s+)?TYPE\s+([^\s,;]+(?:\s*\([^)]+\))?)/i)
            || cl.match(/^(?:MODIFY|CHANGE)\s+(?:COLUMN\s+)?((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))\s+(?:[a-zA-Z_][\w$]*\s+)?([^\s,;]+(?:\s*\([^)]+\))?)/i);
          if (alterTypeMatch) {
            const colName = cleanIdent(alterTypeMatch[1]);
            const newType = alterTypeMatch[2].trim();
            lockHazards++;
            stmtHasWriteLock = true;
            issues.push('TABLE REWRITE');
            const patch = [
              '-- Expand-contract shadow column instead of ACCESS EXCLUSIVE ALTER COLUMN TYPE:',
              'ALTER TABLE ' + alter.table + ' ADD COLUMN ' + colName + '_v2 ' + newType + ';',
              '-- Dual-write in app -> backfill in batches -> swap readers -> drop ' + colName + ' in release N+1.'
            ].join('\n');
            stmtFixPatch = stmtFixPatch || patch;
            findings.push(finding(
              'critical',
              '`ACCESS EXCLUSIVE` table rewrite: `ALTER COLUMN ' + colName + ' TYPE ' + newType + '` on `' + alter.table + '` (line ' + line + ')',
              'Changing column type rewrites the entire table heap and dependent indexes under an `ACCESS EXCLUSIVE` lock, stalling all reads and writes.',
              migLabel,
              { ruleId: 'T148-008', startLine: line, uri, fixPatch: patch }
            ));
          }

          // 3c. DROP COLUMN
          const dropColMatch = cl.match(/^DROP\s+(?:COLUMN\s+)?(?:IF\s+EXISTS\s+)?(?!CONSTRAINT\b|INDEX\b|PRIMARY\b|FOREIGN\b|KEY\b|CHECK\b|DEFAULT\b)((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))\b/i);
          if (dropColMatch) {
            const colName = cleanIdent(dropColMatch[1]);
            lockHazards++;
            stmtHasDestructive = true;
            issues.push('DESTRUCTIVE DDL');
            const patch = [
              '-- Expand-contract: stop selecting/writing ' + alter.table + '.' + colName + ' in release N,',
              '-- verify zero traffic & snapshot backup, then drop in release N+1:',
              '-- ALTER TABLE ' + alter.table + ' DROP COLUMN IF EXISTS ' + colName + ';'
            ].join('\n');
            stmtFixPatch = stmtFixPatch || patch;
            findings.push(finding(
              'high',
              'Destructive `DROP COLUMN ' + colName + '` on `' + alter.table + '` breaks N-1 rolling deploys (line ' + line + ')',
              'Dropping `' + colName + '` causes irreversible data loss and fails in-flight N-1 application queries during deployment.',
              migLabel,
              { ruleId: 'T148-004', startLine: line, uri, fixPatch: patch }
            ));
          }

          // 3d. ADD CONSTRAINT ... FOREIGN KEY without NOT VALID or without index
          const fkMatch = cl.match(/^ADD\s+(?:CONSTRAINT\s+((?:"[^"]+"|`[^`]+`|[a-zA-Z_][\w$]*))\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([\s\S]+)$/i);
          if (fkMatch) {
            const colsRaw = fkMatch[2].trim();
            const firstCol = cleanIdent(colsRaw.split(',')[0]);
            const normCol = normIdent(firstCol);
            const fkName = cleanIdent(fkMatch[1]) || ('fk_' + sanitizeName(alter.table) + '_' + sanitizeName(firstCol));
            const refRest = fkMatch[3].trim();
            const hasNotValid = /\bNOT\s+VALID\b/i.test(refRest);
            const cleanRef = refRest.replace(/\bNOT\s+VALID\b/ig, '').trim();

            reverseDownScaffolds.push('ALTER TABLE ' + alter.table + ' DROP CONSTRAINT IF EXISTS ' + fkName + ';');

            if (!hasNotValid) {
              lockHazards++;
              stmtHasWriteLock = true;
              issues.push('LOCKING FK');
              const patch = [
                'ALTER TABLE ' + alter.table + ' ADD CONSTRAINT ' + fkName + ' FOREIGN KEY (' + colsRaw + ') REFERENCES ' + cleanRef + ' NOT VALID;',
                'ALTER TABLE ' + alter.table + ' VALIDATE CONSTRAINT ' + fkName + ';'
              ].join('\n');
              stmtFixPatch = stmtFixPatch || patch;
              findings.push(finding(
                'high',
                '`ADD CONSTRAINT ' + fkName + ' FOREIGN KEY` without `NOT VALID` on `' + alter.table + '` (line ' + line + ')',
                'Validating a new foreign key inline holds a `SHARE ROW EXCLUSIVE` lock on both parent and child tables during the full table scan.',
                migLabel,
                { ruleId: 'T148-009', startLine: line, uri, fixPatch: patch }
              ));
            }

            const isIndexed = Boolean(indexedByTable[alter.normTable] && indexedByTable[alter.normTable].has(normCol));
            if (!isIndexed) {
              stmtHasUnindexedFk = true;
              issues.push('UNINDEXED FK');
              const idxName = 'idx_' + sanitizeName(alter.table) + '_' + sanitizeName(firstCol);
              const patch = 'CREATE INDEX CONCURRENTLY ' + idxName + ' ON ' + alter.table + ' (' + colsRaw + ');';
              stmtFixPatch = stmtFixPatch || patch;
              findings.push(finding(
                'medium',
                'Foreign key `' + fkName + '` on `' + alter.table + '(' + colsRaw + ')` lacks a supporting index (line ' + line + ')',
                'Parent-table `DELETE`/`UPDATE` operations perform sequential scans on `' + alter.table + '` without a matching index on `(' + colsRaw + ')`.',
                migLabel,
                { ruleId: 'T148-005', startLine: line, uri, fixPatch: patch }
              ));
            }
          }
        });
      }

      // Skip pure session SET / BEGIN / COMMIT lines from cluttering domain rows unless they are the only statements
      const isSessionCtrl = /^(?:SET\s+|BEGIN\b|COMMIT\b|START\s+TRANSACTION\b)/i.test(sql);
      if (!isSessionCtrl || upStmts.length <= 2) {
        const displayScale = targetTable
          ? (parsed.meta.rowHint ? parsed.meta.rowHint.toLocaleString() + ' rows' : 'DDL Line ' + line)
          : 'Line ' + line;
        const parityLabel = parsed.meta.hasDownSection ? 'Down Section OK' : 'NO DOWN SECTION';
        domainRows.push({
          migration: migLabel,
          scale: displayScale,
          parity: parityLabel,
          verdict: issues.join('; ') || 'Zero-Downtime Ready'
        });
        parsedRecords.push({
          migrationId: migLabel,
          tableName: targetTable,
          tableRows: stmtHasWriteLock ? Math.max(estRows, parsed.largeTableThreshold) : (parsed.meta.rowHint || 0),
          upSql: raw,
          downSql: downStmts.length ? downStmts.map(d => d.rawSql).join('\n') : '',
          preChecksum: 'DDL:L' + line,
          postRollbackChecksum: parsed.meta.hasDownSection ? 'DDL:L' + line : '',
          startLine: line,
          sourceFormat: 'sql',
          hasLockTimeout: parsed.meta.hasLockTimeout,
          hasWriteLock: stmtHasWriteLock,
          hasDestructive: stmtHasDestructive,
          hasUnindexedFk: stmtHasUnindexedFk,
          hasMissingDown: !parsed.meta.hasDownSection,
          fixPatch: stmtFixPatch,
          issues
        });
      }
    });

    // 4. Missing SET lock_timeout / statement_timeout guard before ALTER TABLE
    if (alterTableStmts.length > 0) {
      const firstAlterLine = alterTableStmts[0].stmt.startLine;
      const guardedBeforeAlter = parsed.meta.lockTimeoutLine !== null && parsed.meta.lockTimeoutLine < firstAlterLine;
      if (!guardedBeforeAlter) {
        lockHazards++;
        const patch = "SET lock_timeout = '2s';\nSET statement_timeout = '30s';";
        findings.push(finding(
          'medium',
          'Missing `SET lock_timeout` / `SET statement_timeout` guard before `ALTER TABLE` (line ' + firstAlterLine + ')',
          'Executing `ALTER TABLE` without `SET lock_timeout` queues behind active queries and blocks all subsequent table traffic behind its `ACCESS EXCLUSIVE` wait queue.',
          'L' + firstAlterLine + ' · LOCK GUARD',
          { ruleId: 'T148-010', startLine: firstAlterLine, uri, fixPatch: patch }
        ));
      }
    }

    // 5. Down-migration / rollback section detection
    if (upStmts.length > 0 && !parsed.meta.hasDownSection) {
      rollbackBreaks++;
      const downLine = parsed.meta.downMarkerLine || 1;
      const downBody = reverseDownScaffolds.length
        ? reverseDownScaffolds.slice().reverse().join('\n')
        : '-- Provide reversible rollback DDL matching the up migration';
      const patch = '-- migrate:down\n' + downBody;
      findings.push(finding(
        'high',
        parsed.meta.hasDownMarker
          ? 'Empty or irreversible `-- migrate:down` section in `' + uri + '` (line ' + downLine + ')'
          : 'Missing `-- migrate:down` rollback section in `' + uri + '`',
        'Every production SQL migration requires a tested down-migration section (`-- migrate:down` / `-- +goose Down`) to support emergency rollbacks.',
        uri + ':down',
        { ruleId: 'T148-002', startLine: downLine, uri, fixPatch: patch }
      ));
    }

    return finalize(
      'Audited ' + upStmts.length + ' SQL statement(s) in `' + uri + '`: ' + rollbackBreaks + ' rollback break(s), ' + lockHazards + ' lock/DDL hazard(s).',
      [
        { label: 'SQL statements', value: String(upStmts.length) },
        { label: 'Rollback breaks', value: String(rollbackBreaks), tone: rollbackBreaks ? 'bad' : 'good' },
        { label: 'Lock / DDL hazards', value: String(lockHazards), tone: lockHazards ? 'bad' : 'good' },
        { label: 'Exceptions', value: String(findings.length), tone: findings.length ? 'warn' : 'good' }
      ],
      findings,
      {
        sourceFormat: 'sql',
        sourceUri: uri,
        domainTitle: 'Raw SQL DDL Lock-Safety & Rollback Audit Matrix',
        domainColumns: [
          { key: 'migration', label: 'Statement / Line' },
          { key: 'scale', label: 'Location / Scale' },
          { key: 'parity', label: 'Rollback Section' },
          { key: 'verdict', label: 'Deploy Verdict' }
        ],
        domainRows,
        parsedRecords
      }
    );
  }

  /* =========================================================================
   * PRISMA schema.prisma RULE ENGINE
   * ========================================================================= */
  function isPrefixCovered(targetFields, indexFields) {
    if (!targetFields.length || indexFields.length < targetFields.length) return false;
    for (let i = 0; i < targetFields.length; i++) {
      if (indexFields[i] !== targetFields[i]) return false;
    }
    return true;
  }

  function evaluatePrismaSchema(parsed) {
    const uri = parsed.filename || 'schema.prisma';
    const models = parsed.models || [];
    if (!models.length) {
      fail('No Prisma `model` declarations found in ' + uri + '.');
    }

    const enumSet = new Set(parsed.enums || []);
    const findings = [];
    const domainRows = [];
    const parsedRecords = [];
    let unindexedRels = 0;
    let schemaHazards = 0;

    models.forEach(model => {
      const issues = [];
      const uniqueSingleFields = new Set(
        model.fields.filter(f => f.hasId || f.hasUnique).map(f => f.name)
      );
      const modelPatches = [];

      // 1. Check @relation(fields: [...]) for matching @@index([...])
      model.fields.forEach(field => {
        if (field.relationFields && field.relationFields.length) {
          const rf = field.relationFields;
          const coveredBySingle = rf.length === 1 && uniqueSingleFields.has(rf[0]);
          const coveredByBlock = model.blockIndexes.some(bi => isPrefixCovered(rf, bi.fields));
          if (!coveredBySingle && !coveredByBlock) {
            unindexedRels++;
            schemaHazards++;
            issues.push('MISSING @@INDEX');
            const patch = '// Inside model ' + model.name + ' {\n  @@index([' + rf.join(', ') + '])\n// }';
            modelPatches.push(patch);
            findings.push(finding(
              'medium',
              'Prisma model `' + model.name + '` relation `' + field.name + '` missing `@@index([' + rf.join(', ') + '])` (line ' + field.line + ')',
              'PostgreSQL does not automatically index foreign key columns declared via `@relation(fields: [' + rf.join(', ') + '])`. Add `@@index([' + rf.join(', ') + '])` to prevent sequential scans on joins and deletes.',
              'model ' + model.name + ':L' + field.line,
              { ruleId: 'T148-005', startLine: field.line, uri, fixPatch: patch }
            ));
          }
        }

        // 2. Non-nullable scalar/enum field without @default
        const isScalarOrEnum = PRISMA_SCALARS.has(field.baseType) || enumSet.has(field.baseType);
        if (
          isScalarOrEnum &&
          !field.isOptional &&
          !field.isList &&
          !field.hasId &&
          !field.hasUpdatedAt &&
          !field.hasDefault &&
          !model.fkScalarFields.has(field.name)
        ) {
          schemaHazards++;
          issues.push('NON-NULL NO DEFAULT');
          const patch = field.name + ' ' + field.baseType + '? // Step 1: add nullable (or @default(...)), backfill rows, then enforce required';
          modelPatches.push(patch);
          findings.push(finding(
            'high',
            'Non-nullable Prisma field `' + model.name + '.' + field.name + '` lacks `@default` (line ' + field.line + ')',
            'Adding a required `' + field.baseType + '` column without `@default(...)` generates `ADD COLUMN ... NOT NULL` which fails on populated tables during `prisma migrate deploy`.',
            'model ' + model.name + ':L' + field.line,
            { ruleId: 'T148-006', startLine: field.line, uri, fixPatch: patch }
          ));
        }

        // 3. Risky @db. column narrowing
        if (field.dbAttr && /^@db\.(?:VarChar|Char|SmallInt|TinyInt|Bit|Decimal|Numeric)\b/i.test(field.dbAttr)) {
          schemaHazards++;
          issues.push('DB NARROWING');
          const saferType = /VarChar|Char/i.test(field.dbAttr)
            ? field.name + ' String @db.Text // Avoid fixed-length VarChar/Char narrowing rewrites'
            : /SmallInt|TinyInt/i.test(field.dbAttr)
              ? field.name + ' Int // Avoid SmallInt/TinyInt overflow & ALTER COLUMN TYPE rewrite'
              : '// Use expand-contract shadow column before narrowing ' + model.name + '.' + field.name + ' (' + field.dbAttr + ')';
          modelPatches.push(saferType);
          findings.push(finding(
            'medium',
            'Risky `' + field.dbAttr + '` column narrowing on `' + model.name + '.' + field.name + '` (line ' + field.line + ')',
            'Fixed-width or narrowed `@db.` types risk runtime truncation and trigger `ACCESS EXCLUSIVE` `ALTER COLUMN TYPE` table rewrites when resized.',
            'model ' + model.name + ':L' + field.line,
            { ruleId: 'T148-011', startLine: field.line, uri, fixPatch: saferType }
          ));
        }
      });

      const uniqIssues = Array.from(new Set(issues));
      domainRows.push({
        migration: 'model ' + model.name,
        scale: model.fields.length + ' fields (L' + model.startLine + ')',
        parity: model.blockIndexes.length + ' @@index(es)',
        verdict: uniqIssues.join('; ') || 'Zero-Downtime Ready'
      });

      parsedRecords.push({
        migrationId: 'model ' + model.name,
        tableName: model.name,
        tableRows: uniqIssues.length ? parsed.largeTableThreshold : 0,
        upSql: 'model ' + model.name + ' { ' + model.fields.map(f => f.name + ': ' + f.baseType + (f.isOptional ? '?' : '')).join(', ') + ' }',
        downSql: model.blockIndexes.length ? model.blockIndexes.map(b => '@@' + b.kind + '([' + b.fields.join(', ') + '])').join(' · ') : 'No @@index declarations',
        preChecksum: 'PRISMA:L' + model.startLine,
        postRollbackChecksum: uniqIssues.length ? '' : 'PRISMA:L' + model.startLine,
        startLine: model.startLine,
        sourceFormat: 'prisma',
        hasWriteLock: uniqIssues.includes('NON-NULL NO DEFAULT'),
        hasDestructive: false,
        hasUnindexedFk: uniqIssues.includes('MISSING @@INDEX'),
        hasMissingDown: false,
        fixPatch: modelPatches[0] || '',
        issues: uniqIssues
      });
    });

    return finalize(
      'Audited ' + models.length + ' Prisma model(s) in `' + uri + '`: ' + unindexedRels + ' unindexed relation(s), ' + schemaHazards + ' schema hazard(s).',
      [
        { label: 'Prisma models', value: String(models.length) },
        { label: 'Unindexed FKs', value: String(unindexedRels), tone: unindexedRels ? 'warn' : 'good' },
        { label: 'Schema hazards', value: String(schemaHazards), tone: schemaHazards ? 'bad' : 'good' },
        { label: 'Exceptions', value: String(findings.length), tone: findings.length ? 'warn' : 'good' }
      ],
      findings,
      {
        sourceFormat: 'prisma',
        sourceUri: uri,
        domainTitle: 'Prisma schema.prisma Lock & Index Audit Matrix',
        domainColumns: [
          { key: 'migration', label: 'Prisma Model' },
          { key: 'scale', label: 'Fields / Line' },
          { key: 'parity', label: 'Declared Indexes' },
          { key: 'verdict', label: 'Deploy Verdict' }
        ],
        domainRows,
        parsedRecords
      }
    );
  }

  /* =========================================================================
   * ALEMBIC .py RULE ENGINE
   * ========================================================================= */
  function extractFirstQuotedArg(argsText) {
    const m = String(argsText || '').match(/['"]([^'"]+)['"]/);
    return m ? m[1] : '';
  }

  function extractNthQuotedArg(argsText, nIdx) {
    const matches = [];
    const re = /['"]([^'"]+)['"]/g;
    let m;
    while ((m = re.exec(String(argsText || ''))) !== null) {
      matches.push(m[1]);
    }
    return matches[nIdx] || '';
  }

  function evaluateAlembicMigration(parsed) {
    const uri = parsed.filename || 'alembic_migration.py';
    const upOps = (parsed.ops || []).filter(o => o.section === 'up');
    if (!upOps.length && !parsed.upgradeRange && !parsed.downgradeRange) {
      fail('No Alembic migration operations or upgrade/downgrade functions found in ' + uri + '.');
    }

    const findings = [];
    const domainRows = [];
    const parsedRecords = [];
    const reverseOps = [];
    let rollbackBreaks = 0;
    let lockHazards = 0;

    upOps.forEach(opCall => {
      const line = opCall.startLine;
      const args = opCall.argsText;
      const migLabel = 'L' + line + ' · op.' + opCall.method;
      const issues = [];
      let tableName = '';
      let hasWriteLock = false;
      let hasDestructive = false;
      let fixPatch = '';

      // 1. op.create_index without postgresql_concurrently=True
      if (opCall.method === 'create_index') {
        const idxName = extractNthQuotedArg(args, 0) || 'idx_name';
        tableName = extractNthQuotedArg(args, 1) || 'table';
        reverseOps.push("    with op.get_context().autocommit_block():\n        op.drop_index('" + idxName + "', table_name='" + tableName + "', postgresql_concurrently=True)");
        if (!/\bpostgresql_concurrently\s*=\s*True\b/.test(args)) {
          lockHazards++;
          hasWriteLock = true;
          issues.push('WRITE LOCK');
          const trimmedArgs = args.trim().replace(/,\s*$/, '');
          fixPatch = [
            'with op.get_context().autocommit_block():',
            '    op.create_index(' + trimmedArgs + ', postgresql_concurrently=True)'
          ].join('\n');
          findings.push(finding(
            'critical',
            'Blocking Alembic `op.create_index` without `postgresql_concurrently=True` (`' + idxName + '`, line ' + line + ')',
            'Default `op.create_index()` holds a PostgreSQL `SHARE` write lock on `' + tableName + '`. Run inside `autocommit_block()` with `postgresql_concurrently=True`.',
            migLabel,
            { ruleId: 'T148-001', startLine: line, uri, fixPatch }
          ));
        }
      }

      // 2. op.add_column(..., nullable=False) without server_default
      if (opCall.method === 'add_column') {
        tableName = extractNthQuotedArg(args, 0) || 'table';
        const colName = extractNthQuotedArg(args, 1) || 'column';
        reverseOps.push("    op.drop_column('" + tableName + "', '" + colName + "')");
        if (/\bnullable\s*=\s*False\b/.test(args) && !/\bserver_default\s*=/.test(args)) {
          lockHazards++;
          hasWriteLock = true;
          issues.push('ADD COL NOT NULL');
          const safeNullable = opCall.rawCall.replace(/\bnullable\s*=\s*False\b/, 'nullable=True');
          fixPatch = [
            '# Step 1 (Expand): add column nullable (or pass a non-volatile server_default=...)',
            safeNullable,
            '# Step 2: backfill existing rows in batches, then validate NOT NULL via NOT VALID CHECK constraint.'
          ].join('\n');
          findings.push(finding(
            'critical',
            'Blocking Alembic `op.add_column(..., nullable=False)` without `server_default` on `' + tableName + '.' + colName + '` (line ' + line + ')',
            'Adding `nullable=False` without `server_default` fails on non-empty tables (`default=` is Python client-side only).',
            migLabel,
            { ruleId: 'T148-006', startLine: line, uri, fixPatch }
          ));
        }
      }

      // 3. op.drop_column / op.drop_table
      if (opCall.method === 'drop_column' || opCall.method === 'drop_table') {
        tableName = extractFirstQuotedArg(args) || 'table';
        lockHazards++;
        hasDestructive = true;
        issues.push('DESTRUCTIVE DDL');
        fixPatch = '# Expand-contract: stop reading/writing `' + tableName + '` in release N, then run `op.' + opCall.method + '` in release N+1.';
        findings.push(finding(
          'high',
          'Destructive Alembic `op.' + opCall.method + '` on `' + tableName + '` violates expand-contract (line ' + line + ')',
          'Dropping columns or tables breaks N-1 rolling application instances and causes irreversible data loss.',
          migLabel,
          { ruleId: 'T148-004', startLine: line, uri, fixPatch }
        ));
      }

      // 4. op.alter_column changing type_
      if (opCall.method === 'alter_column' && /\btype_\s*=/.test(args)) {
        tableName = extractNthQuotedArg(args, 0) || 'table';
        const colName = extractNthQuotedArg(args, 1) || 'column';
        lockHazards++;
        hasWriteLock = true;
        issues.push('TABLE REWRITE');
        fixPatch = "# Expand-contract: add shadow column `" + colName + "_v2` via op.add_column(), dual-write, backfill, then swap instead of in-place `op.alter_column(..., type_=...)`.";
        findings.push(finding(
          'critical',
          '`ACCESS EXCLUSIVE` rewrite: Alembic `op.alter_column(..., type_=...)` on `' + tableName + '.' + colName + '` (line ' + line + ')',
          'In-place column type change rewrites the full table heap under an `ACCESS EXCLUSIVE` lock.',
          migLabel,
          { ruleId: 'T148-008', startLine: line, uri, fixPatch }
        ));
      }

      domainRows.push({
        migration: migLabel,
        scale: tableName ? (tableName + ' (L' + line + ')') : ('Line ' + line),
        parity: parsed.downgradeEmpty ? 'EMPTY DOWNGRADE' : 'Downgrade OK',
        verdict: issues.join('; ') || 'Zero-Downtime Ready'
      });

      parsedRecords.push({
        migrationId: migLabel,
        tableName,
        tableRows: hasWriteLock ? parsed.largeTableThreshold : 0,
        upSql: opCall.rawCall,
        downSql: parsed.downgradeEmpty ? '' : 'def downgrade() defined',
        preChecksum: 'PY:L' + line,
        postRollbackChecksum: parsed.downgradeEmpty ? '' : 'PY:L' + line,
        startLine: line,
        sourceFormat: 'alembic',
        hasWriteLock,
        hasDestructive,
        hasUnindexedFk: false,
        hasMissingDown: parsed.downgradeEmpty,
        fixPatch,
        issues
      });
    });

    // 5. Empty def downgrade(): pass
    if (parsed.downgradeEmpty) {
      rollbackBreaks++;
      const downLine = parsed.downgradeRange ? parsed.downgradeRange.startLine : parsed.lineCount;
      const fixPatch = [
        'def downgrade() -> None:',
        ...(reverseOps.length ? reverseOps.slice().reverse() : ['    # Implement inverse Alembic operations matching upgrade()'])
      ].join('\n');
      findings.push(finding(
        'critical',
        parsed.downgradeRange
          ? 'Empty Alembic `def downgrade(): pass` in `' + uri + '` (line ' + downLine + ')'
          : 'Missing Alembic `def downgrade()` function in `' + uri + '`',
        'An empty or `pass`-only `downgrade()` prevents automated rollback during production incidents.',
        uri + ':downgrade',
        { ruleId: 'T148-012', startLine: downLine, uri, fixPatch }
      ));
    }

    return finalize(
      'Audited ' + upOps.length + ' Alembic operation(s) in `' + uri + '`: ' + rollbackBreaks + ' rollback break(s), ' + lockHazards + ' lock/DDL hazard(s).',
      [
        { label: 'Alembic ops', value: String(upOps.length) },
        { label: 'Rollback breaks', value: String(rollbackBreaks), tone: rollbackBreaks ? 'bad' : 'good' },
        { label: 'Lock / DDL hazards', value: String(lockHazards), tone: lockHazards ? 'bad' : 'good' },
        { label: 'Exceptions', value: String(findings.length), tone: findings.length ? 'warn' : 'good' }
      ],
      findings,
      {
        sourceFormat: 'alembic',
        sourceUri: uri,
        domainTitle: 'Alembic Python Migration Lock & Rollback Audit Matrix',
        domainColumns: [
          { key: 'migration', label: 'Alembic Op' },
          { key: 'scale', label: 'Target / Line' },
          { key: 'parity', label: 'Downgrade Parity' },
          { key: 'verdict', label: 'Deploy Verdict' }
        ],
        domainRows,
        parsedRecords
      }
    );
  }

  /* =========================================================================
   * STRUCTURED JSON REGISTER ENGINE (BACKWARD COMPATIBLE + ENRICHED PATCHES)
   * ========================================================================= */
  function evaluateJsonRegister(payload, sourceUri) {
    const uri = sourceUri || 'migration-register.json';
    const unwrapped = (payload && typeof payload === 'object' && !Array.isArray(payload) && !payload.records && payload.input && typeof payload.input === 'object')
      ? payload.input
      : payload;
    const records = Array.isArray(unwrapped) ? unwrapped : (unwrapped && unwrapped.records);
    if (!Array.isArray(records) || !records.length) fail('Provide records[].');
    const rowLimit = Number((unwrapped && unwrapped.largeTableThreshold) != null ? unwrapped.largeTableThreshold : 100000);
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

      if (!down || /^--\s*(noop|irreversible)/i.test(down)) {
        rollbackBreaks++;
        issues.push('MISSING DOWN');
        const colAdd = up.match(/ALTER\s+TABLE\s+([a-zA-Z_][\w."]*)\s+ADD\s+(?:COLUMN\s+)?([a-zA-Z_][\w"]*)/i);
        const downPatch = colAdd
          ? 'ALTER TABLE ' + cleanIdent(colAdd[1]) + ' DROP COLUMN IF EXISTS ' + cleanIdent(colAdd[2]) + ';'
          : '-- Provide reversible downSql matching ' + id;
        findings.push(finding(
          'critical',
          'Missing rollback `downSql` in `' + id + '`',
          'Provide a tested down migration.',
          id,
          { ruleId: 'T148-002', startLine: 1, uri, fixPatch: downPatch }
        ));
      }

      if (r.preChecksum && r.postRollbackChecksum && r.preChecksum !== r.postRollbackChecksum) {
        rollbackBreaks++;
        issues.push('CHECKSUM DRIFT');
        findings.push(finding(
          'critical',
          'Up->Down data loss in `' + id + '` (`' + r.preChecksum + '` != `' + r.postRollbackChecksum + '`)',
          'Rollback failed to restore pre-migration row state.',
          id,
          {
            ruleId: 'T148-003',
            startLine: 1,
            uri,
            fixPatch: '-- Retain shadow column / snapshot backup during expand-contract rollout so rollback restores ' + r.preChecksum
          }
        ));
      }

      if (rows >= rowLimit && /CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(up) && !/CONCURRENTLY/i.test(up)) {
        lockHazards++;
        issues.push('WRITE LOCK');
        const concurrentPatch = buildConcurrentIndexPatch(up, false);
        findings.push(finding(
          'critical',
          'Blocking `CREATE INDEX` without `CONCURRENTLY` on ' + rows.toLocaleString() + '-row table (`' + id + '`)',
          'Use `CREATE INDEX CONCURRENTLY`.',
          id,
          { ruleId: 'T148-001', startLine: 1, uri, fixPatch: concurrentPatch }
        ));
      }

      if (/\b(DROP\s+COLUMN|DROP\s+TABLE|TRUNCATE)\b/i.test(up)) {
        lockHazards++;
        issues.push('DESTRUCTIVE DDL');
        findings.push(finding(
          'high',
          'Destructive DDL in `' + id + '` breaks N-1 rolling deploys',
          'Defer `DROP` to a post-deploy contract release.',
          id,
          {
            ruleId: 'T148-004',
            startLine: 1,
            uri,
            fixPatch: '-- Expand-contract: stop app references in release N, verify snapshot, then run DROP in release N+1.'
          }
        ));
      }

      if (/\bREFERENCES\b/i.test(up) && !/CREATE\s+(UNIQUE\s+)?INDEX/i.test(up)) {
        issues.push('Unindexed FK');
        const fkCol = up.match(/ALTER\s+TABLE\s+([a-zA-Z_][\w."]*)\s+ADD\s+(?:COLUMN\s+)?([a-zA-Z_][\w"]*)/i);
        const fkPatch = fkCol
          ? 'CREATE INDEX CONCURRENTLY idx_' + sanitizeName(fkCol[1]) + '_' + sanitizeName(fkCol[2]) + ' ON ' + cleanIdent(fkCol[1]) + ' (' + cleanIdent(fkCol[2]) + ');'
          : 'CREATE INDEX CONCURRENTLY idx_fk_column ON table_name (fk_column);';
        findings.push(finding(
          'medium',
          'Foreign key added without supporting index in `' + id + '`',
          'Index FKs to avoid sequential scans on parent deletes.',
          id,
          { ruleId: 'T148-005', startLine: 1, uri, fixPatch: fkPatch }
        ));
      }

      domainRows.push({
        migration: id,
        scale: rows.toLocaleString() + ' rows',
        parity: (r.preChecksum === r.postRollbackChecksum && down) ? 'Parity OK' : 'BROKEN',
        verdict: issues.join('; ') || 'Zero-Downtime Ready'
      });
    });

    return finalize(
      'Verified ' + records.length + ' migration(s): ' + rollbackBreaks + ' rollback break(s), ' + lockHazards + ' lock/DDL hazard(s).',
      [
        { label: 'Migrations', value: String(records.length) },
        { label: 'Rollback breaks', value: String(rollbackBreaks), tone: rollbackBreaks ? 'bad' : 'good' },
        { label: 'Lock / DDL hazards', value: String(lockHazards), tone: lockHazards ? 'bad' : 'good' },
        { label: 'Exceptions', value: String(findings.length), tone: findings.length ? 'warn' : 'good' }
      ],
      findings,
      {
        sourceFormat: 'json',
        sourceUri: uri,
        domainTitle: 'Migration Roundtrip Parity & Lock-Safety Matrix',
        domainColumns: [
          { key: 'migration', label: 'Migration ID' },
          { key: 'scale', label: 'Table Scale' },
          { key: 'parity', label: 'Up/Down Parity' },
          { key: 'verdict', label: 'Deploy Verdict' }
        ],
        domainRows
      }
    );
  }

  /* =========================================================================
   * UNIFIED ENTRYPOINT: run(input, options)
   * ========================================================================= */
  function runEngine(input, options) {
    if (input == null) fail('Provide migration rig register or raw .sql / schema.prisma / Alembic .py migration.');
    const opts = options || {};

    if (typeof input === 'string') {
      if (!input.trim()) fail('Empty input.');
      const parsed = parseExternalFormat(input, opts.filename);
      if (parsed.format === 'json') return evaluateJsonRegister(parsed.payload, parsed.filename);
      if (parsed.format === 'sql') return evaluateSqlMigration(parsed);
      if (parsed.format === 'prisma') return evaluatePrismaSchema(parsed);
      if (parsed.format === 'alembic') return evaluateAlembicMigration(parsed);
      fail('Unsupported migration format.');
    }

    if (typeof input === 'object') {
      if (input.format === 'sql' && Array.isArray(input.statements)) return evaluateSqlMigration(input);
      if (input.format === 'prisma' && Array.isArray(input.models)) return evaluatePrismaSchema(input);
      if (input.format === 'alembic' && Array.isArray(input.ops)) return evaluateAlembicMigration(input);
      if (input.format === 'json' && input.payload) return evaluateJsonRegister(input.payload, input.filename);
      return evaluateJsonRegister(input, opts.filename);
    }

    fail('Unsupported migration input type.');
  }

  /* =========================================================================
   * DIAGNOSTICS NORMALIZATION, analyzeArtifact(), SARIF 2.1.0 & PR MARKDOWN
   * ========================================================================= */
  function mapSeverityToDiagnostic(sev) {
    const s = String(sev || 'warning').toLowerCase();
    if (s === 'critical' || s === 'high' || s === 'error') return 'error';
    if (s === 'low' || s === 'info' || s === 'note') return 'note';
    return 'warning';
  }

  function findingsToDiagnostics(findings, fallbackUri) {
    return (findings || []).map((f, idx) => ({
      ruleId: f.ruleId || ('T148-' + String(idx + 1).padStart(3, '0')),
      title: f.title || 'Migration Rig finding',
      severity: mapSeverityToDiagnostic(f.severity),
      uri: f.uri || fallbackUri || 'migration-input',
      startLine: Number.isInteger(f.startLine) && f.startLine > 0 ? f.startLine : 1,
      message: f.detail ? (f.title + ' — ' + f.detail) : (f.title || 'Migration hazard detected.'),
      fixPatch: f.fixPatch || null
    }));
  }

  function decodeFileText(file) {
    if (typeof file.text === 'string') return file.text;
    const rawBytes = file.bytes;
    if (rawBytes == null) fail('File `' + (file.name || 'unnamed') + '` must provide `text` or `bytes`.');
    const u8 = rawBytes instanceof Uint8Array
      ? rawBytes
      : (ArrayBuffer.isView(rawBytes) ? new Uint8Array(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength) : new Uint8Array(rawBytes));
    if (typeof TextDecoder === 'function') {
      return new TextDecoder('utf-8').decode(u8);
    }
    let out = '';
    for (let i = 0; i < u8.length; i++) out += String.fromCharCode(u8[i]);
    return out;
  }

  async function analyzeArtifact(files, options) {
    const startMs = Date.now();
    const list = Array.isArray(files) ? files : (files ? [files] : []);
    if (!list.length) fail('Provide at least one artifact file to analyzeArtifact().');

    const allDiagnostics = [];
    const perFileResults = [];

    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (!f || typeof f !== 'object') fail('Invalid file entry at index ' + i + '.');
      const uri = String(f.name || ('artifact-' + (i + 1)));
      const text = decodeFileText(f);
      const legacy = runEngine(text, Object.assign({}, options || {}, { filename: uri }));
      perFileResults.push({ uri, legacy });
      const diags = findingsToDiagnostics(legacy.findings, uri);
      diags.forEach(d => allDiagnostics.push(d));
    }

    const errorCount = allDiagnostics.filter(d => d.severity === 'error').length;
    const warningCount = allDiagnostics.filter(d => d.severity === 'warning').length;
    const noteCount = allDiagnostics.length - errorCount - warningCount;
    const primaryLegacy = perFileResults[0].legacy;
    const anyBlocked = perFileResults.some(r => String(r.legacy?.case?.gate || '').toLowerCase() === 'blocked');
    const status = (errorCount > 0 || anyBlocked) ? 'fail' : 'pass';
    const durationMs = Math.max(0, Date.now() - startMs);

    return {
      summary: {
        status,
        errorCount,
        warningCount,
        noteCount,
        durationMs,
        text: perFileResults.length === 1
          ? primaryLegacy.summary
          : ('Analyzed ' + perFileResults.length + ' artifact(s): ' + errorCount + ' error(s), ' + warningCount + ' warning(s).')
      },
      diagnostics: allDiagnostics,
      visualModel: {
        format: primaryLegacy.sourceFormat || 'json',
        metrics: primaryLegacy.metrics || [],
        case: primaryLegacy.case || null,
        domainRows: primaryLegacy.domainRows || [],
        domainColumns: primaryLegacy.domainColumns || []
      },
      legacyResult: primaryLegacy
    };
  }

  function extractDiagnostics(result, sourceUri) {
    if (result && Array.isArray(result.diagnostics)) {
      return result.diagnostics.map((d, idx) => ({
        ruleId: d.ruleId || ('T148-' + String(idx + 1).padStart(3, '0')),
        title: d.title || d.ruleId || 'Migration Rig finding',
        severity: mapSeverityToDiagnostic(d.severity),
        uri: d.uri || sourceUri || 'migration-input',
        startLine: Number.isInteger(d.startLine) && d.startLine > 0 ? d.startLine : 1,
        message: d.message || d.title || 'Migration hazard detected.',
        fixPatch: d.fixPatch || null
      }));
    }
    if (result && Array.isArray(result.findings)) {
      return findingsToDiagnostics(result.findings, sourceUri || result.sourceUri || 'migration-input');
    }
    return [];
  }

  function toSarif(result, sourceUri) {
    const diagnostics = extractDiagnostics(result, sourceUri);
    const rulesMap = new Map();

    diagnostics.forEach(d => {
      if (!rulesMap.has(d.ruleId)) {
        rulesMap.set(d.ruleId, {
          id: d.ruleId,
          shortDescription: { text: d.title || d.ruleId },
          help: { text: d.fixPatch ? ('Suggested fix:\n' + d.fixPatch) : d.message }
        });
      } else if (d.fixPatch) {
        const existing = rulesMap.get(d.ruleId);
        if (!existing.help.text.includes(d.fixPatch)) {
          existing.help.text += '\n\nAlternative / additional fix (line ' + d.startLine + '):\n' + d.fixPatch;
        }
      }
    });

    return {
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      version: '2.1.0',
      runs: [
        {
          tool: {
            driver: {
              name: '@navigatorslab/' + TOOL_META.id.toLowerCase() + '-' + TOOL_META.slug,
              version: TOOL_META.version,
              informationUri: 'https://navigatorslab.com/#catalog',
              rules: Array.from(rulesMap.values())
            }
          },
          results: diagnostics.map(d => {
            const entry = {
              ruleId: d.ruleId,
              level: d.severity === 'error' ? 'error' : d.severity === 'warning' ? 'warning' : 'note',
              message: { text: d.message },
              locations: [
                {
                  physicalLocation: {
                    artifactLocation: { uri: d.uri || sourceUri || 'migration-input' },
                    region: {
                      startLine: Math.max(1, d.startLine || 1)
                    }
                  }
                }
              ]
            };
            if (d.fixPatch) {
              entry.properties = { fixPatch: d.fixPatch };
            }
            return entry;
          })
        }
      ]
    };
  }

  function toMarkdown(result, sourceUri) {
    const diagnostics = extractDiagnostics(result, sourceUri);
    const errorCount = diagnostics.filter(d => d.severity === 'error').length;
    const warningCount = diagnostics.filter(d => d.severity === 'warning').length;
    const rawStatus = (result && result.summary && typeof result.summary === 'object' && result.summary.status)
      ? result.summary.status
      : (errorCount > 0 || (result && result.case && result.case.gate === 'Blocked') ? 'fail' : 'pass');
    const statusLabel = String(rawStatus).toUpperCase();
    const gateLabel = (result && result.case && result.case.gate)
      || (result && result.legacyResult && result.legacyResult.case && result.legacyResult.case.gate)
      || (statusLabel === 'FAIL' ? 'Blocked' : 'Ready');

    const rows = diagnostics.slice(0, 40).map(d => {
      const safeMsg = String(d.message || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
      return '| `' + String(d.severity || 'note').toUpperCase() + '` | `' + d.ruleId + '` | `' + (d.uri || sourceUri || 'input') + ':' + (d.startLine || 1) + '` | ' + safeMsg + ' |';
    });

    const lines = [
      '### ' + TOOL_META.id + ' · ' + TOOL_META.title + ' (' + statusLabel + ' · Gate: ' + gateLabel + ')',
      '',
      '- **Errors:** `' + errorCount + '` · **Warnings:** `' + warningCount + '` · **Total Findings:** `' + diagnostics.length + '`',
      '',
      '| Severity | Rule | Location | Finding |',
      '| :--- | :--- | :--- | :--- |',
      ...(rows.length ? rows : ['| `PASS` | `-` | `-` | Zero migration lock or rollback issues detected. |'])
    ];

    const patchable = diagnostics.filter(d => d.fixPatch);
    if (patchable.length) {
      const fmt = (result && (result.sourceFormat || (result.visualModel && result.visualModel.format))) || 'sql';
      const lang = fmt === 'alembic' ? 'python' : fmt === 'prisma' ? 'prisma' : 'sql';
      lines.push('', '#### Suggested Lock-Safe Rewrite Patches');
      patchable.slice(0, 12).forEach(d => {
        lines.push('', '**`' + d.ruleId + '`** (`' + (d.uri || sourceUri || 'input') + ':' + (d.startLine || 1) + '`) — ' + d.title);
        lines.push('```' + lang);
        lines.push(String(d.fixPatch).trim());
        lines.push('```');
      });
    }

    return lines.join('\n');
  }

  return {
    SPEC,
    TOOL_META,
    run: runEngine,
    parseExternalFormat,
    analyzeArtifact,
    toSarif,
    toMarkdown,
    version: TOOL_META.version
  };
});
