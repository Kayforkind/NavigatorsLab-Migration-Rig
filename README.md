# 🏗️ Migration Rig

> Catch ACCESS EXCLUSIVE write locks, checksum drift & broken DB rollbacks offline

![License](https://img.shields.io/badge/license-MIT-blue) ![Privacy](https://img.shields.io/badge/privacy-no%20uploads-black) ![Offline](https://img.shields.io/badge/offline-first-8b5cf6) ![Audited](https://img.shields.io/badge/audited-96%2F100-10b981) ![PRs](https://img.shields.io/badge/PRs-welcome-green) ![CI](https://img.shields.io/github/actions/workflow/status/Kayforkind/NavigatorsLab-Migration-Rig/ci.yml?label=CI)

<h4 align="center">
  &#9654; <a href="https://navigatorslab.com/Migration-Rig"><strong>Open on navigatorslab.com/Migration-Rig</strong></a> &mdash; free, MIT open source, zero sign-up, nothing uploaded<br>
  <a href="https://navigatorslab.com/#catalogmigrationrig.html">Direct Tool URL</a> &middot; <a href="https://kayforkind.github.io/NavigatorsLab-Migration-Rig/demo.html">Run on GitHub Pages</a> &middot; <a href="./demo.mp4">🎬 Watch Walkthrough Video (demo.mp4)</a>
</h4>

![Migration Rig Hero Preview](poster.jpg)

**Problem solved:** Migrations tested only forward on empty local DBs trigger ACCESS EXCLUSIVE outages on 10M-row prod tables or corrupt data during emergency rollbacks.

**Why existing tools miss it:** ORM migration runners execute `up` without testing `up -> down -> up` data preservation or PostgreSQL lock hazards.

---

## 🎬 Live Walkthrough Video

- **1280×720 Walkthrough Video:** [`demo.mp4`](./demo.mp4) (also hosted at [`https://navigatorslab.com/#catalogvideos/migrationrig.mp4`](https://navigatorslab.com/#catalogvideos/migrationrig.mp4))
- **Visual Identity:** Structural Engineering Blueprint & Hazard Telemetry (Drafting Steel & Safety Orange)

![Migration Rig Live Diagnostic Interface](shot.png)

---

## 📖 Complete Step-by-Step User Guide

### Step 1: Load Database Migration Register (JSON)
- **UI Control:** Band 01 Input (#fields) & Register Telemetry
- **How to do it:** Paste or import migration audit records (`migrationId`, `tableRows`, `upSql`, `downSql`, `preChecksum`, `postRollbackChecksum`), or pick a scenario in `#preset-bar`.
- **Expected result:** Live Register Telemetry displays queued migrations, lock threshold, and peak table scale.

### Step 2: Run Migration Rig & Review Inspection Plates
- **UI Control:** Run Migration Rig (#run / Ctrl+Enter) & Blast-Radius Plates
- **How to do it:** Inspect each migration plate: log-scale **Table Lock Blast-Radius** bars against the 100K limit, visual **UP ⇄ DOWN SHA-256 Parity Bridges**, and contextual `FIX:` expand-contract hints.
- **Expected result:** Blocking index locks, irreversible drops, and broken rollbacks are caught before production.

### Step 3: Focus Findings by Plate or Severity
- **UI Control:** Focus Findings Button & Severity Filter Chips
- **How to do it:** Click **Focus Findings** on any plate or filter by `CRITICAL` / `HIGH` / `MEDIUM` to inspect exact DDL failure details.
- **Expected result:** Clear pre-deploy remediation checklist for DBAs and backend engineers.

### Step 4: Export Pre-Deploy Migration Receipt
- **UI Control:** Export JSON (#result [data-export-json])
- **How to do it:** Click **Export JSON** to download `t148-receipt.json` for your change-management ticket or pull request.
- **Expected result:** Signed deterministic migration safety proof stored locally.


---

## 🎛️ UI Controls, Shortcuts & Standard Parameters

| Control / Shortcut | Selector / Hook | What It Does |
| --- | --- | --- |
| **Scenario Presets** | `#preset-bar [data-preset]` | One-click seeded fault scenario vs clean `Ready` baseline scenario. |
| **Local File Import** | `.file-drop input[type="file"]` | Loads local JSON/XML/text evidence directly in browser memory via `FileReader`. |
| **Input Editor** | `#fields` | Paste or edit trace/schema/register payloads with live validation. |
| **Load Sample** | `#load-sample` | Restores the canonical seeded verification sample (`sample.json`). |
| **Run Analysis** | `#run` or `Ctrl+Enter` | Executes the deterministic `Tool.run(input)` engine locally. |
| **Interactive Domain Panel** | `#result [data-domain-panel="T148"]` | Bespoke visual breakdown (waterfall / tree diff / swimlanes / blast-radius / wire bridge / radar). |
| **Severity Filters** | `#result .sev-filter-bar` | Filter findings by `ALL`, `CRITICAL`, `HIGH`, `MEDIUM`, or `LOW`. |
| **Export Signed JSON Receipt** | `#result [data-export-json]` | Downloads `t148-receipt.json` with schema `500-standalone-v3-receipt`. |
| **Clear** | `#clear` | Clears all input fields and resets validation state. |

---

## 🧪 Concrete Example: Input → Engine → Verified Output

| Stage | Summary | Details |
| --- | --- | --- |
| **1. Raw Input** | **migration-audit-register.json (3 migrations, 100k lock threshold)** | Non-concurrent `CREATE INDEX` on 2.4M-row `invoices` table; `DROP COLUMN` with rollback checksum drift (`sha256:99b2 != sha256:00ff`); missing `downSql` + unindexed FK. |
| **2. On-Device Engine** | **Deterministic Zero-Dependency Core (`logic.js`)** | Deterministic DDL & roundtrip verifier audits lock hazard scale, up/down SHA-256 checksum parity, destructive DDL operations, and unindexed foreign keys. |
| **3. Verified Output** | **Log-Scale Lock Blast-Radius Plates + SHA-256 Parity Bridges + Receipt** | Case Gate: Blocked · 2 Rollback Breaks · 2 Lock/DDL Hazards · Expand-Contract remediation pills per migration. |

```text
GATE: BLOCKED | idx_invoices (2.4M rows): WRITE LOCK -> Use CONCURRENTLY | split_names: CHECKSUM DRIFT sha256:99b2 != 00ff
```

<details>
<summary>View canonical sample payload (<code>sample.json</code>)</summary>

```json
{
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
```

</details>

---

## 💡 Pro Tips & CI Workflows

- 💡 Tune `largeTableThreshold` (default `100000`) to match your production table latency SLA.
- 💡 Compare the **Zero-Downtime Reversible Migrations (Ready)** preset to see clean `CONCURRENTLY` + verified parity plates.
- 💡 Use `logic.js` in pre-merge CI scripts to gate SQL migration folders without connecting to production databases.

---

## 🚀 Local Self-Hosting & Zero-Dependency Node API

No build step, no `npm install`, and zero runtime dependencies required:

```bash
git clone https://github.com/Kayforkind/NavigatorsLab-Migration-Rig.git
cd NavigatorsLab-Migration-Rig

# Run the deterministic unit test suite
npm test

# Launch local standalone server (http://127.0.0.1:5000)
npm start
```

Use the exact same deterministic engine programmatically in Node CI scripts:

```js
const { SPEC, run } = require('./logic.js');
const sample = require('./sample.json');

const report = run(sample.input);
console.log(report.case.gate, report.metrics);
// Exit non-zero in CI if Blocked:
if (report.case.gate === 'Blocked') process.exit(1);
```

---

## 🔒 Private by Design & Security Guarantees

- **100% On-Device:** All processing happens in your browser tab or local Node process. Nothing is uploaded, logged, or sent over the network.
- **Strict Content Security Policy (CSP):** Zero inline scripts, zero external CDNs, zero trackers, zero cookies.
- **Cleanroom E2E Verified:** Tested in headless Chromium for zero console errors, zero external network requests, desktop & mobile responsive layouts, and safe HTTP headers.
- **MIT Open Source:** Inspect every line in [`logic.js`](./logic.js) and [`assets/app.js`](./assets/app.js). See [`LICENSE`](./LICENSE), [`NOTICE`](./NOTICE), [`CONTRIBUTING.md`](./CONTRIBUTING.md), and [`SECURITY.md`](./SECURITY.md).

---

## 🗂️ NavigatorsLab Open-Source Dev & QA Wave 1 Suite

| Tool | What It Solves | Live App | GitHub |
| --- | --- | --- | --- |
| 🛰️ **Playwright Trace Forensics** | Pinpoint pre-hydration dead clicks, brittle selectors & 5xx trace waterfalls locally | [Open](https://navigatorslab.com/Playwright-Trace-Forensics) | [Repo](https://github.com/Kayforkind/NavigatorsLab-Playwright-Trace-Forensics) |
| ♿ **A11y Tree Diff** | Catch stripped accessible names, role demotions & keyboard lockouts before deploy | [Open](https://navigatorslab.com/A11y-Tree-Diff) | [Repo](https://github.com/Kayforkind/NavigatorsLab-A11y-Tree-Diff) |
| 🔐 **Webhook Idempotency** | Block double-billing retries, 300s timestamp skew breaches & stale event overwrites | [Open](https://navigatorslab.com/Webhook-Idempotency) | [Repo](https://github.com/Kayforkind/NavigatorsLab-Webhook-Idempotency) |
| 🏗️ **Migration Rig** | Catch ACCESS EXCLUSIVE write locks, checksum drift & broken DB rollbacks offline | [Open](https://navigatorslab.com/Migration-Rig) | [Repo](https://github.com/Kayforkind/NavigatorsLab-Migration-Rig) |
| 📐 **Contract Harness** | Brokerless consumer-vs-provider JSON contract verifier for breaking renames & enums | [Open](https://navigatorslab.com/Contract-Harness) | [Repo](https://github.com/Kayforkind/NavigatorsLab-Contract-Harness) |
| 📡 **Flake Radar** | Expose retry-masked CI flakes, compute transition entropy & enforce quarantine SLAs | [Open](https://navigatorslab.com/Flake-Radar) | [Repo](https://github.com/Kayforkind/NavigatorsLab-Flake-Radar) |
| 📖 **Migration Rig Guide** | Full 4-step workflow guide, specs & conceptual architecture | [Guide](https://navigatorslab.com/apps/migration-rig/) | [Repo](https://github.com/Kayforkind/NavigatorsLab-Migration-Rig) |
| 🧭 **All 29 NavigatorsLab Tools** | Explore all Dev & QA sandboxes, privacy utilities & studios | [Catalog](https://navigatorslab.com/#catalog) | [Repo](https://github.com/Kayforkind/NavigatorsLab-Tools) |

## What's New in v3.5.0

- Native `.sql` DDL, `schema.prisma`, and Alembic `.py` statement lexer with exact line numbers, lock-safe `CONCURRENTLY` rewrite patches, OASIS SARIF `2.1.0` export, and PR Markdown summary.
- Compatible with local zero-dependency CLI (`--sarif`, `--md`) and MCP stdio server.
