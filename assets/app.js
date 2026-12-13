(function () {
  'use strict';

  const Tool = window.Tool;
  const spec = Tool.SPEC;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const presetBar = document.getElementById('preset-bar');
  const fields = document.getElementById('fields');
  const output = document.getElementById('result');
  const status = document.getElementById('status');
  const runBtn = document.getElementById('run');
  const sampleBtn = document.getElementById('load-sample');
  const clearBtn = document.getElementById('clear');

  const syntaxPill = document.getElementById('syntax-pill');
  const liveRecordCount = document.getElementById('live-record-count');
  const liveThreshold = document.getElementById('live-threshold');
  const livePeakRows = document.getElementById('live-peak-rows');

  let lastResult = null;
  let lastInput = null;
  let activeSeverity = 'all';
  let activePlateFilter = 'all';
  let activePresetId = (spec.presets && spec.presets[0] && spec.presets[0].id) || null;
  let activeSourceFilename = null;
  let focusedMigrationId = null;

  function el(tag, cls, txt) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (txt != null) node.textContent = txt;
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => node.setAttribute(k, String(attrs[k])));
    }
    return node;
  }

  function appendFormattedText(parent, text) {
    const str = String(text == null ? '' : text);
    const parts = str.split(/`([^`]+)`/);
    parts.forEach((part, idx) => {
      if (!part) return;
      if (idx % 2 === 1) {
        parent.appendChild(el('code', '', part));
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    });
  }

  function formatCompactCount(n) {
    const val = Number(n);
    if (!Number.isFinite(val)) return '0';
    if (val >= 1000000) {
      const m = val / 1000000;
      return (Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1)) + 'M';
    }
    if (val >= 1000) {
      const k = val / 1000;
      return (Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)) + 'K';
    }
    return String(Math.round(val));
  }

  function extractTargetTable(upSql) {
    const sql = String(upSql || '');
    const patterns = [
      /\bON\s+(?:ONLY\s+)?([a-zA-Z_][\w."]*)/i,
      /\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?([a-zA-Z_][\w."]*)/i,
      /\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([a-zA-Z_][\w."]*)/i,
      /\bTRUNCATE\s+(?:TABLE\s+)?(?:ONLY\s+)?([a-zA-Z_][\w."]*)/i
    ];
    for (let i = 0; i < patterns.length; i++) {
      const m = sql.match(patterns[i]);
      if (m && m[1]) return m[1].replace(/["`]/g, '');
    }
    return '';
  }

  function safeParseRegister(rawInput) {
    const str = typeof rawInput === 'string' ? rawInput : '';
    if (typeof rawInput === 'string' && !str.trim()) {
      return { valid: false, empty: true, format: 'empty', records: [], rowLimit: 100000, itemCount: 0, lineCount: 0 };
    }
    try {
      if (typeof Tool.parseExternalFormat === 'function') {
        const parsed = Tool.parseExternalFormat(rawInput, activeSourceFilename || undefined);
        if (parsed.format === 'json') {
          const payload = parsed.payload;
          const records = Array.isArray(payload)
            ? payload
            : (Array.isArray(payload && payload.records) ? payload.records : []);
          const thresholdRaw = payload && payload.largeTableThreshold != null ? Number(payload.largeTableThreshold) : 100000;
          const rowLimit = Number.isFinite(thresholdRaw) && thresholdRaw >= 1 ? thresholdRaw : 100000;
          return {
            valid: records.length > 0,
            empty: false,
            format: 'json',
            records,
            rowLimit,
            itemCount: records.length,
            lineCount: str ? str.split('\n').length : 0,
            parsed
          };
        }
        if (parsed.format === 'sql') {
          const itemCount = (parsed.upStatements || []).length;
          return {
            valid: itemCount > 0 || (parsed.downStatements || []).length > 0,
            empty: false,
            format: 'sql',
            records: [],
            rowLimit: parsed.largeTableThreshold || 100000,
            itemCount,
            lineCount: parsed.lineCount || 0,
            parsed
          };
        }
        if (parsed.format === 'prisma') {
          const itemCount = (parsed.models || []).length;
          return {
            valid: itemCount > 0,
            empty: false,
            format: 'prisma',
            records: [],
            rowLimit: parsed.largeTableThreshold || 100000,
            itemCount,
            lineCount: parsed.lineCount || 0,
            parsed
          };
        }
        if (parsed.format === 'alembic') {
          const itemCount = (parsed.ops || []).length;
          return {
            valid: itemCount > 0 || Boolean(parsed.upgradeRange || parsed.downgradeRange),
            empty: false,
            format: 'alembic',
            records: [],
            rowLimit: parsed.largeTableThreshold || 100000,
            itemCount,
            lineCount: parsed.lineCount || 0,
            parsed
          };
        }
      }
      const parsed = typeof rawInput === 'string'
        ? (rawInput.trim() ? JSON.parse(rawInput) : null)
        : rawInput;
      if (!parsed) return { valid: false, empty: true, format: 'empty', records: [], rowLimit: 100000, itemCount: 0, lineCount: 0 };
      const records = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed.records) ? parsed.records : []);
      const thresholdRaw = parsed && parsed.largeTableThreshold != null ? Number(parsed.largeTableThreshold) : 100000;
      const rowLimit = Number.isFinite(thresholdRaw) && thresholdRaw >= 1 ? thresholdRaw : 100000;
      return { valid: true, empty: false, format: 'json', records, rowLimit, itemCount: records.length, lineCount: str.split('\n').length };
    } catch (err) {
      return { valid: false, empty: false, format: 'invalid', records: [], rowLimit: 100000, itemCount: 0, lineCount: 0 };
    }
  }

  function updateLiveTelemetry() {
    const raw = collectInput();
    const info = safeParseRegister(raw);
    const pillLabels = {
      json: 'JSON VALID',
      sql: 'RAW SQL VALID',
      prisma: 'PRISMA VALID',
      alembic: 'ALEMBIC VALID'
    };
    if (syntaxPill) {
      if (info.empty) {
        syntaxPill.textContent = 'EMPTY INPUT';
        syntaxPill.dataset.state = 'empty';
      } else if (info.valid) {
        syntaxPill.textContent = pillLabels[info.format] || 'INPUT VALID';
        syntaxPill.dataset.state = 'valid';
      } else {
        syntaxPill.textContent = 'SYNTAX ERROR';
        syntaxPill.dataset.state = 'invalid';
      }
    }
    if (liveRecordCount) {
      if (!info.valid) liveRecordCount.textContent = '—';
      else if (info.format === 'sql') liveRecordCount.textContent = info.itemCount + ' stmt(s)';
      else if (info.format === 'prisma') liveRecordCount.textContent = info.itemCount + ' model(s)';
      else if (info.format === 'alembic') liveRecordCount.textContent = info.itemCount + ' op(s)';
      else liveRecordCount.textContent = String(info.records.length);
    }
    if (liveThreshold) {
      if (!info.valid) liveThreshold.textContent = '—';
      else if (info.format === 'sql' && info.parsed && info.parsed.meta) {
        liveThreshold.textContent = info.parsed.meta.hasLockTimeout ? 'LOCK GUARD ON' : 'NO LOCK GUARD';
      } else if (info.format === 'prisma' || info.format === 'alembic') {
        liveThreshold.textContent = 'STATIC AST';
      } else {
        liveThreshold.textContent = info.rowLimit.toLocaleString() + ' rows';
      }
    }
    if (livePeakRows) {
      if (info.valid && info.format === 'json' && info.records.length) {
        const peak = info.records.reduce((mx, r) => {
          const n = Number(r && r.tableRows);
          return Number.isFinite(n) && n > mx ? n : mx;
        }, 0);
        livePeakRows.textContent = peak.toLocaleString() + ' rows';
      } else if (info.valid && info.format !== 'json') {
        livePeakRows.textContent = info.lineCount + ' lines · ' + info.format.toUpperCase();
      } else {
        livePeakRows.textContent = '—';
      }
    }
  }

  function syncPresetChips() {
    presetBar.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-preset') === activePresetId);
    });
  }

  function setStatus(msg, tone) {
    status.textContent = msg;
    status.dataset.tone = tone || 'neutral';
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function copyTextToClipboard(text, onSuccess, onError) {
    const str = String(text == null ? '' : text);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(str).then(onSuccess).catch(() => {
        fallbackCopy(str, onSuccess, onError);
      });
      return;
    }
    fallbackCopy(str, onSuccess, onError);
  }

  function fallbackCopy(str, onSuccess, onError) {
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.className = 'sr-copy-buffer';
      ta.setAttribute('readonly', '');
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) onSuccess();
      else if (onError) onError(new Error('Clipboard copy blocked by browser.'));
    } catch (err) {
      if (onError) onError(err);
    }
  }

  function handleLocalFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      try {
        if (typeof Tool.parseExternalFormat === 'function') {
          Tool.parseExternalFormat(raw, file.name);
        }
        activePresetId = null;
        activeSourceFilename = file.name;
        syncPresetChips();
        applyInputData(raw);
        setStatus('Imported local artifact: ' + file.name, 'good');
        execute();
      } catch (err) {
        setStatus('Import error (' + file.name + '): ' + err.message, 'bad');
      }
    };
    reader.readAsText(file);
  }

  function renderPresets() {
    presetBar.replaceChildren();
    presetBar.appendChild(el('span', 'toolbar-label', 'Scenarios:'));

    (spec.presets || []).forEach((p, idx) => {
      const presetKey = p.id || String(idx);
      const b = el('button', 'chip-btn' + (activePresetId === presetKey ? ' active' : ''), p.label);
      b.type = 'button';
      b.setAttribute('data-preset', presetKey);
      b.addEventListener('click', () => {
        activePresetId = presetKey;
        activeSourceFilename = p.filename || null;
        syncPresetChips();
        applyInputData(p.input);
        setStatus('Loaded scenario preset: ' + p.label, 'neutral');
        execute();
      });
      presetBar.appendChild(b);
    });

    if (typeof Tool.parseExternalFormat === 'function' || spec.mode === 'audit' || spec.mode === 'text') {
      const dropLabel = el('label', 'file-drop');
      dropLabel.appendChild(el('span', '', 'Import .sql / .prisma / .py / .json'));
      const fileIn = document.createElement('input');
      fileIn.type = 'file';
      fileIn.accept = '.sql,.prisma,.py,.json,.txt,application/json,text/plain';
      fileIn.addEventListener('change', (ev) => {
        const f = ev.target.files && ev.target.files[0];
        handleLocalFile(f);
        fileIn.value = '';
      });
      dropLabel.addEventListener('dragover', (ev) => {
        ev.preventDefault();
        dropLabel.classList.add('drag-over');
      });
      dropLabel.addEventListener('dragleave', () => {
        dropLabel.classList.remove('drag-over');
      });
      dropLabel.addEventListener('drop', (ev) => {
        ev.preventDefault();
        dropLabel.classList.remove('drag-over');
        const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
        handleLocalFile(f);
      });
      dropLabel.appendChild(fileIn);
      presetBar.appendChild(dropLabel);
    }
  }

  function applyInputData(data) {
    fields.replaceChildren();
    const wrap = el('div', 'field field-wide');
    const lbl = el('label', 'field-label', spec.schemaLabel);
    lbl.htmlFor = 'field-input';
    const area = document.createElement('textarea');
    area.id = 'field-input';
    area.dataset.key = 'input';
    area.rows = 11;
    area.spellcheck = false;
    area.placeholder = 'Paste JSON register, raw PostgreSQL/MySQL .sql DDL, Prisma schema.prisma, or Alembic .py migration — or drag & drop a file here...';
    area.value = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    area.addEventListener('input', () => {
      activePresetId = null;
      activeSourceFilename = null;
      syncPresetChips();
      updateLiveTelemetry();
    });
    area.addEventListener('dragover', (ev) => {
      ev.preventDefault();
      area.classList.add('drag-over');
    });
    area.addEventListener('dragleave', () => {
      area.classList.remove('drag-over');
    });
    area.addEventListener('drop', (ev) => {
      const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (f) {
        ev.preventDefault();
        area.classList.remove('drag-over');
        handleLocalFile(f);
      }
    });
    wrap.append(lbl, area);
    fields.appendChild(wrap);
    updateLiveTelemetry();
  }

  function collectInput() {
    const area = fields.querySelector('[data-key="input"]');
    return area ? area.value : '';
  }

  function inspectMigrationRecord(rec, domainRow, rowLimit, findingsList) {
    const id = String((rec && rec.migrationId) || (domainRow && domainRow.migration) || 'unnamed').trim();
    const rows = Number(rec && rec.tableRows != null ? rec.tableRows : 0);
    const safeRows = Number.isFinite(rows) && rows >= 0 ? rows : 0;
    const up = String((rec && rec.upSql) || '').trim();
    const down = String((rec && rec.downSql) || '').trim();
    const pre = rec && rec.preChecksum != null ? String(rec.preChecksum).trim() : '';
    const post = rec && rec.postRollbackChecksum != null ? String(rec.postRollbackChecksum).trim() : '';
    const sourceFormat = (rec && rec.sourceFormat) || 'json';
    const isExternal = sourceFormat !== 'json';
    const startLine = rec && Number.isInteger(rec.startLine) ? rec.startLine : null;
    const issuesList = Array.isArray(rec && rec.issues) ? rec.issues : [];

    const hasMissingDown = isExternal
      ? Boolean(rec.hasMissingDown)
      : (!down || /^--\s*(noop|irreversible)/i.test(down));
    const hasDrift = !isExternal && Boolean(pre && post && pre !== post);
    const hasIncompleteChecksum = !isExternal && Boolean((pre && !post) || (!pre && post));
    const hasWriteLock = isExternal
      ? Boolean(rec.hasWriteLock)
      : (safeRows >= rowLimit && /CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(up) && !/CONCURRENTLY/i.test(up));
    const isConcurrentLarge = safeRows >= rowLimit && /CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(up) && /CONCURRENTLY/i.test(up);
    const hasDestructive = isExternal
      ? Boolean(rec.hasDestructive)
      : /\b(DROP\s+COLUMN|DROP\s+TABLE|TRUNCATE)\b/i.test(up);
    const hasUnindexedFk = isExternal
      ? Boolean(rec.hasUnindexedFk)
      : (/\bREFERENCES\b/i.test(up) && !/CREATE\s+(UNIQUE\s+)?INDEX/i.test(up));

    const parityOk = isExternal
      ? !hasMissingDown && (sourceFormat !== 'prisma' || !issuesList.length)
      : Boolean(!hasMissingDown && !hasDrift && pre === post);

    const relatedFindings = (findingsList || []).filter((f) => {
      if (f.meta === id) return true;
      if (isExternal && startLine && f.startLine === startLine && f.meta && f.meta.indexOf(id.split(' ')[0]) === 0) return true;
      return false;
    });

    let severityLevel = 'ready';
    if (relatedFindings.some((f) => f.severity === 'critical') || hasWriteLock || hasDrift || hasMissingDown) severityLevel = 'critical';
    else if (relatedFindings.some((f) => f.severity === 'high') || hasDestructive) severityLevel = 'high';
    else if (relatedFindings.some((f) => f.severity === 'medium') || hasUnindexedFk || issuesList.length) severityLevel = 'medium';

    const remediations = [];
    if (isExternal && relatedFindings.length) {
      relatedFindings.forEach((rf) => {
        if (rf.ruleId) remediations.push(rf.ruleId + ' · Line ' + (rf.startLine || 1) + ': ' + rf.title.replace(/`/g, '').slice(0, 72));
      });
    } else {
      if (hasWriteLock) {
        remediations.push('Use CREATE INDEX CONCURRENTLY');
      }
      if (hasDestructive) {
        remediations.push('Split into additive expand + backfill + contract deploy');
      }
      if (hasDrift && !hasDestructive) {
        remediations.push('Restore pre-migration snapshot before emergency rollback');
      } else if (hasDrift && hasDestructive) {
        remediations.push('Retain shadow column during N-1 deploy to prevent rollback drift');
      }
      if (hasMissingDown && hasUnindexedFk) {
        remediations.push('Add paired downSql + FK index');
      } else {
        if (hasMissingDown) remediations.push('Add tested reversible downSql');
        if (hasUnindexedFk) remediations.push('Add supporting index on FK column');
      }
    }
    if (!remediations.length) {
      remediations.push('Expand-Contract compliant · Safe for zero-downtime rollout');
    }

    return {
      id,
      tableName: (rec && rec.tableName) || extractTargetTable(up),
      rows: safeRows,
      up,
      down,
      pre,
      post,
      sourceFormat,
      startLine,
      issuesList,
      fixPatch: (rec && rec.fixPatch) || (relatedFindings[0] && relatedFindings[0].fixPatch) || '',
      hasMissingDown,
      hasDrift,
      hasIncompleteChecksum,
      hasWriteLock,
      isConcurrentLarge,
      hasDestructive,
      hasUnindexedFk,
      parityOk,
      severityLevel,
      remediations,
      relatedFindings
    };
  }

  function buildBridgeSvg(state) {
    const svg = svgEl('svg', { viewBox: '0 0 72 26', width: '72', height: '26', class: 'bridge-svg', 'aria-hidden': 'true' });

    if (state === 'welded') {
      svg.appendChild(svgEl('line', { x1: '2', y1: '13', x2: '70', y2: '13', stroke: '#0d9488', 'stroke-width': '2.5' }));
      svg.appendChild(svgEl('polyline', { points: '8,13 16,6 24,13 48,13 56,6 64,13', fill: 'none', stroke: '#0f766e', 'stroke-width': '1.5' }));
      svg.appendChild(svgEl('circle', { cx: '36', cy: '13', r: '8.5', fill: '#0d9488', stroke: '#121720', 'stroke-width': '1.4' }));
      svg.appendChild(svgEl('polyline', { points: '32,13.2 35,16.2 40.5,10.2', fill: 'none', stroke: '#ffffff', 'stroke-width': '2', 'stroke-linecap': 'square' }));
    } else if (state === 'fractured') {
      svg.appendChild(svgEl('line', { x1: '2', y1: '13', x2: '26', y2: '13', stroke: '#dc2626', 'stroke-width': '2.5' }));
      svg.appendChild(svgEl('line', { x1: '46', y1: '13', x2: '70', y2: '13', stroke: '#dc2626', 'stroke-width': '2.5' }));
      svg.appendChild(svgEl('polyline', { points: '25,8 29,13 24,18', fill: 'none', stroke: '#dc2626', 'stroke-width': '1.6' }));
      svg.appendChild(svgEl('polyline', { points: '47,8 43,13 48,18', fill: 'none', stroke: '#dc2626', 'stroke-width': '1.6' }));
      svg.appendChild(svgEl('circle', { cx: '36', cy: '13', r: '8.5', fill: '#dc2626', stroke: '#121720', 'stroke-width': '1.4' }));
      svg.appendChild(svgEl('path', { d: 'M32.5 9.5L39.5 16.5M39.5 9.5L32.5 16.5', stroke: '#ffffff', 'stroke-width': '2', 'stroke-linecap': 'square' }));
    } else {
      svg.appendChild(svgEl('line', { x1: '2', y1: '13', x2: '26', y2: '13', stroke: '#ea580c', 'stroke-width': '2.2' }));
      svg.appendChild(svgEl('line', { x1: '46', y1: '13', x2: '70', y2: '13', stroke: '#ea580c', 'stroke-width': '2', 'stroke-dasharray': '4 3' }));
      svg.appendChild(svgEl('circle', { cx: '36', cy: '13', r: '8.5', fill: '#ea580c', stroke: '#121720', 'stroke-width': '1.4' }));
      svg.appendChild(svgEl('line', { x1: '31.5', y1: '17.5', x2: '40.5', y2: '8.5', stroke: '#ffffff', 'stroke-width': '2' }));
    }
    return svg;
  }

  function buildMigrationPlate(item, index, rowLimit, logMin, logMax) {
    const plate = el('article', 'mig-plate plate-' + item.severityLevel + (focusedMigrationId === item.id ? ' is-focused' : ''));
    plate.setAttribute('data-migration-id', item.id);

    if (item.hasWriteLock || item.hasDrift || item.hasMissingDown) {
      plate.appendChild(el('div', 'plate-hazard-ribbon'));
    }

    // Header
    const head = el('div', 'mig-plate-head');
    const idBlock = el('div', 'mig-id-block');
    idBlock.appendChild(el('span', 'plate-num', 'PLATE ' + String(index + 1).padStart(2, '0')));
    idBlock.appendChild(el('span', 'mig-id', item.id));
    if (item.tableName) {
      idBlock.appendChild(el('span', 'table-tag', 'TBL: ' + item.tableName));
    }
    if (item.startLine && item.sourceFormat && item.sourceFormat !== 'json') {
      idBlock.appendChild(el('span', 'line-tag', 'LINE ' + item.startLine));
    }

    const badges = el('div', 'mig-badges');
    if (item.issuesList && item.issuesList.length) {
      item.issuesList.forEach((tag) => {
        const isCrit = /WRITE LOCK|NOT NULL|TABLE REWRITE|EMPTY DOWNGRADE/i.test(tag);
        const isHigh = /DESTRUCTIVE|VOLATILE|LOCKING FK|NON-NULL/i.test(tag);
        const cls = isCrit ? 'pill-critical' : (isHigh ? 'pill-lock' : 'pill-warn');
        badges.appendChild(el('span', 'hazard-pill ' + cls, tag));
      });
    } else {
      if (item.hasWriteLock) badges.appendChild(el('span', 'hazard-pill pill-lock', 'ACCESS EXCLUSIVE WRITE LOCK'));
      if (item.hasDrift) badges.appendChild(el('span', 'hazard-pill pill-critical', 'CHECKSUM DRIFT'));
      if (item.hasMissingDown) badges.appendChild(el('span', 'hazard-pill pill-critical', 'MISSING DOWN SQL'));
      if (item.hasDestructive) badges.appendChild(el('span', 'hazard-pill pill-lock', 'DESTRUCTIVE DDL'));
      if (item.hasUnindexedFk) badges.appendChild(el('span', 'hazard-pill pill-warn', 'UNINDEXED FK'));
    }
    if (item.severityLevel === 'ready') {
      badges.appendChild(el('span', 'hazard-pill pill-ready', 'ZERO-DOWNTIME READY'));
    }

    head.append(idBlock, badges);
    plate.appendChild(head);

    // 2-Column Telemetry Core
    const core = el('div', 'plate-core');

    // Left Cell: Log-Scale Row Blast-Radius Bar
    const blastCell = el('div', 'plate-cell plate-cell-blast');
    const blastTop = el('div', 'cell-kicker-row');
    blastTop.appendChild(el('span', 'cell-kicker', 'TABLE LOCK BLAST-RADIUS (LOG SCALE)'));

    const rowStatGroup = el('div', 'row-stat-group');
    rowStatGroup.appendChild(el('span', 'row-count-readout', item.rows.toLocaleString() + ' rows'));
    const ratio = rowLimit > 0 ? item.rows / rowLimit : 0;
    const ratioText = ratio >= 1 ? ratio.toFixed(1) + '× limit' : (ratio * 100).toFixed(0) + '% of limit';
    const ratioCls = item.rows >= rowLimit
      ? (item.hasWriteLock ? 'ratio-tag over-limit' : 'ratio-tag over-limit-safe')
      : 'ratio-tag';
    rowStatGroup.appendChild(el('span', ratioCls, ratioText));
    blastTop.appendChild(rowStatGroup);
    blastCell.appendChild(blastTop);

    const toPct = (val) => {
      if (val <= 0) return 3;
      const lv = Math.log10(Math.max(100, val));
      return Math.max(4, Math.min(100, ((lv - logMin) / (logMax - logMin)) * 100));
    };
    const fillPct = toPct(item.rows);
    const thresholdPct = toPct(rowLimit);

    const meter = el('div', 'blast-meter');
    const track = el('div', 'blast-track');
    track.setAttribute('role', 'img');
    track.setAttribute(
      'aria-label',
      item.rows.toLocaleString() + ' rows against ' + rowLimit.toLocaleString() + '-row lock safety threshold'
    );

    const dangerZone = el('div', 'blast-danger-zone');
    dangerZone.style.left = thresholdPct.toFixed(2) + '%';
    track.appendChild(dangerZone);

    let fillClass = 'fill-low';
    let innerLabel = 'SUB-THRESHOLD';
    if (item.hasWriteLock) {
      fillClass = 'fill-write-lock';
      innerLabel = 'ACCESS EXCLUSIVE';
    } else if (item.hasDestructive) {
      fillClass = 'fill-destructive';
      innerLabel = 'DESTRUCTIVE DDL';
    } else if (item.isConcurrentLarge || item.rows >= rowLimit) {
      fillClass = 'fill-concurrent';
      innerLabel = 'CONCURRENT SAFE';
    }

    const fill = el('div', 'blast-fill ' + fillClass);
    fill.style.width = fillPct.toFixed(2) + '%';
    if (fillPct >= 44) {
      fill.appendChild(el('span', 'blast-fill-label', innerLabel));
    }
    track.appendChild(fill);

    const pin = el('div', 'blast-threshold-pin');
    pin.style.left = thresholdPct.toFixed(2) + '%';
    pin.title = 'Large-table lock threshold: ' + rowLimit.toLocaleString() + ' rows';
    track.appendChild(pin);

    meter.appendChild(track);

    // Log-scale ruler ticks
    const ruler = el('div', 'blast-ruler');
    for (let exp = logMin; exp <= logMax; exp++) {
      const tickVal = Math.pow(10, exp);
      const isThresholdExp = Math.abs(Math.log10(rowLimit) - exp) < 0.2;
      const tickLabel = formatCompactCount(tickVal) + (isThresholdExp ? ' LIMIT' : '');
      ruler.appendChild(el('span', isThresholdExp ? 'tick-threshold' : '', tickLabel));
    }
    meter.appendChild(ruler);

    const lockNote = el(
      'div',
      'blast-lock-note ' + (item.hasWriteLock ? 'is-danger' : (item.hasDestructive ? 'is-warn' : 'is-safe'))
    );
    if (item.hasWriteLock && item.sourceFormat && item.sourceFormat !== 'json') {
      const hazardDesc = (item.issuesList && item.issuesList.length)
        ? item.issuesList.join(' / ') + ' acquires a blocking table lock during production rollout.'
        : 'Blocking DDL lock hazard detected at line ' + (item.startLine || 1) + '.';
      lockNote.append(
        el('strong', '', 'BLOCKED:'),
        document.createTextNode(' ' + hazardDesc)
      );
    } else if (item.hasWriteLock) {
      lockNote.append(
        el('strong', '', 'BLOCKED:'),
        document.createTextNode(' Non-concurrent CREATE INDEX stalls reads & writes across ' + item.rows.toLocaleString() + ' rows.')
      );
    } else if (item.isConcurrentLarge) {
      lockNote.append(
        el('strong', '', 'LOCK-FREE:'),
        document.createTextNode(' CONCURRENTLY allows live traffic across ' + item.rows.toLocaleString() + ' rows without write-lock stalls.')
      );
    } else if (item.hasDestructive) {
      lockNote.append(
        el('strong', '', 'ROLLOUT RISK:'),
        document.createTextNode(' Destructive DDL breaks in-flight N-1 application instances during deploy.')
      );
    } else {
      lockNote.append(
        el('strong', '', 'LOW FOOTPRINT:'),
        document.createTextNode(' Table scale is below the ' + rowLimit.toLocaleString() + '-row lock threshold.')
      );
    }

    meter.appendChild(lockNote);
    blastCell.appendChild(meter);

    // Right Cell: UP <-> DOWN SHA-256 Parity Bridge
    const parityCell = el('div', 'plate-cell plate-cell-parity');
    const parityTop = el('div', 'cell-kicker-row');
    parityTop.appendChild(el('span', 'cell-kicker', 'UP ⇄ DOWN SHA-256 PARITY BRIDGE'));
    parityTop.appendChild(
      el('span', 'mono-dim', item.parityOk ? 'ROUNDTRIP INTACT' : (item.hasDrift ? 'DATA LOSS ON ROLLBACK' : 'ROLLBACK UNDEFINED'))
    );
    parityCell.appendChild(parityTop);

    const bridgeState = item.hasDrift
      ? 'fractured'
      : ((item.hasMissingDown || item.hasIncompleteChecksum) ? 'missing' : 'welded');
    const schematic = el('div', 'parity-schematic');

    // Left SHA Node (BEFORE)
    const beforeNode = el('div', 'sha-node ' + (bridgeState === 'welded' ? 'node-ok' : ''));
    beforeNode.appendChild(el('span', 'sha-node-label', 'BEFORE · PRE'));
    beforeNode.appendChild(el('span', 'sha-hash', item.pre || 'NO CHECKSUM'));

    // Center Bridge Span
    const span = el('div', 'bridge-span');
    span.appendChild(buildBridgeSvg(bridgeState));
    if (bridgeState === 'welded') {
      span.appendChild(el('span', 'bridge-status is-welded', 'PARITY VERIFIED'));
    } else if (bridgeState === 'fractured') {
      span.appendChild(el('span', 'bridge-status is-fractured', '✕ DRIFT DETECTED'));
    } else if (item.hasMissingDown) {
      span.appendChild(el('span', 'bridge-status is-missing', '⊘ DOWN MISSING'));
    } else {
      span.appendChild(el('span', 'bridge-status is-missing', '⊘ CHECKSUM UNPAIRED'));
    }

    // Right SHA Node (AFTER ROLLBACK)
    const afterNode = el('div', 'sha-node ' + (bridgeState === 'welded' ? 'node-ok' : 'node-bad'));
    afterNode.appendChild(el('span', 'sha-node-label', 'AFTER ROLLBACK'));
    if (item.hasMissingDown) {
      afterNode.appendChild(el('span', 'sha-hash', item.post || 'UNVERIFIED'));
      afterNode.appendChild(el('span', 'sha-subtag', 'MISSING DOWN SQL'));
    } else {
      afterNode.appendChild(el('span', 'sha-hash', item.post || 'NO CHECKSUM'));
      if (item.hasDrift) {
        afterNode.appendChild(el('span', 'sha-subtag', 'MISMATCH ≠ PRE'));
      }
    }

    schematic.append(beforeNode, span, afterNode);
    parityCell.appendChild(schematic);

    core.append(blastCell, parityCell);
    plate.appendChild(core);

    // Plate Footer: SQL Preview + Expand-Contract Remediation Pills
    const footer = el('div', 'plate-footer');

    const sqlStrip = el('div', 'sql-strip');
    const upLine = el('div', 'sql-line');
    upLine.append(
      el('span', 'sql-dir', item.sourceFormat && item.sourceFormat !== 'json' ? item.sourceFormat.toUpperCase() : 'UP'),
      el('code', 'sql-code', item.up || '—')
    );

    if (item.fixPatch && item.sourceFormat && item.sourceFormat !== 'json') {
      const patchLine = el('div', 'sql-line is-patch-sql');
      patchLine.append(
        el('span', 'sql-dir dir-patch', 'PATCH'),
        el('code', 'sql-code', item.fixPatch)
      );
      sqlStrip.append(upLine, patchLine);
    } else {
      const downLine = el('div', 'sql-line' + (item.hasMissingDown ? ' is-missing-sql' : ''));
      downLine.append(
        el('span', 'sql-dir ' + (item.hasMissingDown ? 'dir-missing' : 'dir-down'), 'DOWN'),
        el('code', 'sql-code', item.down || 'EMPTY — NO ROLLBACK SQL PROVIDED')
      );
      sqlStrip.append(upLine, downLine);
    }
    footer.appendChild(sqlStrip);

    const remBar = el('div', 'remediation-bar');
    const pillsWrap = el('div', 'remediation-pills');
    item.remediations.forEach((txt) => {
      const isReady = item.severityLevel === 'ready';
      const prefix = isReady ? '✓ ' : 'FIX: ';
      pillsWrap.appendChild(el('span', 'remedy-pill' + (isReady ? ' remedy-ready' : ''), prefix + txt));
    });
    remBar.appendChild(pillsWrap);

    if (item.relatedFindings.length) {
      const isFocused = focusedMigrationId === item.id;
      const focusBtn = el(
        'button',
        'focus-findings-btn' + (isFocused ? ' active' : ''),
        isFocused ? 'Clear Focus' : 'Focus Findings (' + item.relatedFindings.length + ')'
      );
      focusBtn.type = 'button';
      focusBtn.addEventListener('click', () => {
        focusedMigrationId = focusedMigrationId === item.id ? null : item.id;
        renderResult(lastResult, lastInput);
        if (focusedMigrationId) {
          const firstMatch = output.querySelector('.finding.is-highlighted');
          if (firstMatch && typeof firstMatch.scrollIntoView === 'function') {
            firstMatch.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      });
      remBar.appendChild(focusBtn);
    }

    footer.appendChild(remBar);
    plate.appendChild(footer);

    return plate;
  }

  function renderDomainPanel(result, input) {
    const panel = el('section', 'domain-panel');
    panel.setAttribute('data-domain-panel', spec.id);

    const parsed = safeParseRegister(input);
    const rowLimit = parsed.rowLimit;
    const domainRows = result.domainRows || [];
    const records = (Array.isArray(result.parsedRecords) && result.parsedRecords.length)
      ? result.parsedRecords
      : (parsed.records || []);

    const inspected = records.length
      ? records.map((rec, idx) => inspectMigrationRecord(rec, domainRows[idx], rowLimit, result.findings))
      : domainRows.map((dr) => inspectMigrationRecord({ migrationId: dr.migration, tableRows: 0 }, dr, rowLimit, result.findings));

    const hazardCount = inspected.filter((it) => it.severityLevel !== 'ready').length;
    const brokenParityCount = inspected.filter((it) => !it.parityOk).length;

    // Panel Header + Interactive Plate Filter Controls
    const topBar = el('div', 'domain-panel-top');
    const headCopy = el('div');
    headCopy.appendChild(el('h3', '', result.domainTitle || 'Migration Roundtrip Parity & Lock-Safety Matrix'));
    headCopy.appendChild(
      el(
        'p',
        'domain-subtitle',
        'Log-scale table blast-radius gauges, UP ⇄ DOWN SHA-256 parity bridges, and expand-contract remediation directives.'
      )
    );

    const controls = el('div', 'plate-controls');
    controls.appendChild(el('span', 'threshold-chip', 'LIMIT: ' + rowLimit.toLocaleString() + ' ROWS'));

    const plateFilters = [
      { key: 'all', label: 'All Plates (' + inspected.length + ')' },
      { key: 'hazards', label: 'Hazards (' + hazardCount + ')' },
      { key: 'parity', label: 'Parity Broken (' + brokenParityCount + ')' }
    ];
    plateFilters.forEach((pf) => {
      const btn = el('button', 'plate-filter-btn' + (activePlateFilter === pf.key ? ' active' : ''), pf.label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        activePlateFilter = pf.key;
        renderResult(lastResult, lastInput);
      });
      controls.appendChild(btn);
    });

    topBar.append(headCopy, controls);
    panel.appendChild(topBar);

    // Compute dynamic log-scale range across all migrations
    const maxRows = inspected.reduce((mx, it) => Math.max(mx, it.rows), 0);
    const logMin = 2;
    const logMax = Math.max(7, Math.ceil(Math.log10(Math.max(maxRows, rowLimit * 10, 10000000))));

    // Inspection Plates Deck
    const deck = el('div', 'plates-deck');
    const visiblePlates = inspected.filter((it) => {
      if (activePlateFilter === 'hazards') return it.severityLevel !== 'ready';
      if (activePlateFilter === 'parity') return !it.parityOk;
      return true;
    });

    if (!visiblePlates.length) {
      const emptyPlate = el('div', 'finding-empty');
      emptyPlate.append(
        el('strong', '', 'No inspection plates match this filter.'),
        el('p', '', 'Switch to All Plates to review every evaluated migration.')
      );
      deck.appendChild(emptyPlate);
    } else {
      visiblePlates.forEach((item) => {
        const origIdx = inspected.indexOf(item);
        deck.appendChild(buildMigrationPlate(item, origIdx, rowLimit, logMin, logMax));
      });
    }
    panel.appendChild(deck);

    // Structured Engineering Audit Matrix
    const cols = result.domainColumns || [];
    if (cols.length && domainRows.length) {
      const matrixBlock = el('div', 'matrix-block');
      const matrixHead = el('div', 'matrix-head');
      matrixHead.append(
        el('span', '', 'STRUCTURED ENGINEERING AUDIT MATRIX'),
        el('span', 'mono-dim', domainRows.length + ' RECORD(S) VERIFIED')
      );
      matrixBlock.appendChild(matrixHead);

      const scrollWrap = el('div', 'table-scroll');
      const tbl = el('table', 'domain-table');
      const thead = document.createElement('thead');
      const hr = document.createElement('tr');
      cols.forEach((c) => hr.appendChild(el('th', '', c.label)));
      thead.appendChild(hr);
      tbl.appendChild(thead);

      const tbody = document.createElement('tbody');
      domainRows.forEach((r) => {
        const tr = document.createElement('tr');
        cols.forEach((c) => {
          const td = document.createElement('td');
          const rawVal = r[c.key];
          const textVal = rawVal == null ? '—' : String(rawVal);

          if (c.key === 'migration') {
            td.className = 'cell-mono';
            td.textContent = textVal;
          } else if (c.key === 'scale') {
            td.className = 'cell-mono';
            td.textContent = textVal;
          } else if (c.key === 'parity') {
            const isOkParity = /Parity OK|Down Section OK|Downgrade OK|^[1-9]\d*\s+@@index/i.test(textVal);
            const tagCls = isOkParity ? 'matrix-tag matrix-tag-ok' : 'matrix-tag matrix-tag-bad';
            td.appendChild(el('span', tagCls, textVal));
          } else if (c.key === 'verdict') {
            const isClean = textVal === 'Zero-Downtime Ready';
            const hasCrit = /WRITE LOCK|CHECKSUM DRIFT|MISSING DOWN|NOT NULL|TABLE REWRITE|EMPTY DOWNGRADE/i.test(textVal);
            const tagCls = isClean
              ? 'matrix-tag matrix-tag-ok'
              : (hasCrit ? 'matrix-tag matrix-tag-bad' : 'matrix-tag matrix-tag-warn');
            td.appendChild(el('span', tagCls, textVal));
          } else {
            td.textContent = textVal;
          }
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      scrollWrap.appendChild(tbl);
      matrixBlock.appendChild(scrollWrap);
      panel.appendChild(matrixBlock);
    }

    return panel;
  }

  function renderResult(result, input) {
    lastResult = result;
    lastInput = input;
    output.replaceChildren();

    const gate = (result.case && result.case.gate) || 'Review';
    const gateClass = gate === 'Blocked' ? 'gate-blocked' : (gate === 'Ready' ? 'gate-ready' : 'gate-review');

    // Result Header
    const head = el('div', 'result-head');
    const left = el('div');
    left.appendChild(el('p', 'eyebrow', 'CASE ' + result.case.id + ' · DETERMINISTIC AUDIT RECEIPT'));

    const titleRow = el('div', 'result-title-row');
    titleRow.appendChild(el('h3', '', 'Migration Rig Verdict'));
    titleRow.appendChild(el('span', 'gate-stamp ' + gateClass, gate));
    left.appendChild(titleRow);
    head.appendChild(left);

    const btnWrap = el('div', 'actions');
    const jsonBtn = el('button', 'button button-quiet', 'Export JSON Receipt ↓');
    jsonBtn.type = 'button';
    jsonBtn.setAttribute('data-export-json', '1');
    jsonBtn.addEventListener('click', () => {
      downloadBlob(
        spec.id.toLowerCase() + '-receipt.json',
        JSON.stringify(
          {
            format: '500-standalone-v3-receipt',
            generatedAt: new Date().toISOString(),
            app: { id: spec.id, name: spec.name, mode: spec.mode, auditedScore: spec.score },
            input: lastInput,
            result: lastResult
          },
          null,
          2
        ),
        'application/json'
      );
      setStatus('Exported local JSON audit receipt (' + spec.id.toLowerCase() + '-receipt.json).', 'good');
    });
    btnWrap.appendChild(jsonBtn);

    if (typeof Tool.toSarif === 'function') {
      const sarifBtn = el('button', 'button button-quiet', 'Export SARIF 2.1.0 ↓');
      sarifBtn.type = 'button';
      sarifBtn.setAttribute('data-export-sarif', '1');
      sarifBtn.addEventListener('click', () => {
        const uri = activeSourceFilename || (lastResult && lastResult.sourceUri) || 'migration-input';
        const sarifObj = Tool.toSarif(lastResult, uri);
        downloadBlob(
          spec.id.toLowerCase() + '-migration-rig.sarif.json',
          JSON.stringify(sarifObj, null, 2),
          'application/sarif+json'
        );
        setStatus('Exported OASIS SARIF 2.1.0 report (' + spec.id.toLowerCase() + '-migration-rig.sarif.json).', 'good');
      });
      btnWrap.appendChild(sarifBtn);
    }

    if (typeof Tool.toMarkdown === 'function') {
      const mdBtn = el('button', 'button button-quiet', 'Copy PR Markdown');
      mdBtn.type = 'button';
      mdBtn.setAttribute('data-copy-markdown', '1');
      mdBtn.addEventListener('click', () => {
        const uri = activeSourceFilename || (lastResult && lastResult.sourceUri) || 'migration-input';
        const mdText = Tool.toMarkdown(lastResult, uri);
        copyTextToClipboard(
          mdText,
          () => {
            mdBtn.textContent = 'Copied PR Markdown ✓';
            setStatus('Copied PR Markdown summary + rewrite patches to clipboard.', 'good');
            setTimeout(() => { mdBtn.textContent = 'Copy PR Markdown'; }, 2000);
          },
          () => {
            downloadBlob(spec.id.toLowerCase() + '-pr-summary.md', mdText, 'text/markdown;charset=utf-8');
            setStatus('Clipboard unavailable — downloaded PR Markdown (' + spec.id.toLowerCase() + '-pr-summary.md).', 'good');
          }
        );
      });
      btnWrap.appendChild(mdBtn);
    }

    if (result.artifact) {
      const artBtn = el('button', 'button button-quiet', 'Download Patch ↓');
      artBtn.type = 'button';
      artBtn.setAttribute('data-export-artifact', '1');
      artBtn.addEventListener('click', () => {
        const ext = result.artifactExt || '.sql';
        downloadBlob(spec.id.toLowerCase() + '-lock-safe-patch' + ext, result.artifact, 'text/plain;charset=utf-8');
        setStatus('Downloaded lock-safe patch artifact (' + ext + ').', 'good');
      });
      btnWrap.appendChild(artBtn);
    }

    head.appendChild(btnWrap);
    output.appendChild(head);

    output.appendChild(el('p', 'summary', result.summary));

    // Telemetry Metrics Strip
    const mGrid = el('div', 'metrics');
    (result.metrics || []).forEach((m) => {
      const toneClass = m.tone ? ' tone-' + m.tone : '';
      const card = el('div', 'metric' + toneClass);
      card.append(
        el('span', 'metric-label', m.label),
        el('strong', 'metric-value' + (m.tone ? ' ' + m.tone : ''), String(m.value))
      );
      mGrid.appendChild(card);
    });
    output.appendChild(mGrid);

    // Bespoke Domain Panel (Blast-Radius Plates + Audit Matrix)
    output.appendChild(renderDomainPanel(result, input));

    // Severity Filter Bar
    const filterBar = el('div', 'sev-filter-bar');
    filterBar.appendChild(el('span', 'findings-section-label', 'Findings Severity:'));
    ['all', 'critical', 'high', 'medium', 'low'].forEach((sev) => {
      const cnt = sev === 'all'
        ? (result.findings || []).length
        : (result.findings || []).filter((f) => f.severity === sev).length;
      const b = el('button', 'chip-btn' + (activeSeverity === sev ? ' active' : ''), sev.toUpperCase() + ' (' + cnt + ')');
      b.type = 'button';
      b.addEventListener('click', () => {
        activeSeverity = sev;
        renderResult(lastResult, lastInput);
      });
      filterBar.appendChild(b);
    });

    if (focusedMigrationId) {
      const clearFocusBtn = el('button', 'active-plate-chip', 'Focused: ' + focusedMigrationId + ' ✕');
      clearFocusBtn.type = 'button';
      clearFocusBtn.addEventListener('click', () => {
        focusedMigrationId = null;
        renderResult(lastResult, lastInput);
      });
      filterBar.appendChild(clearFocusBtn);
    }
    output.appendChild(filterBar);

    // Findings List
    const wrap = el('div', 'findings');
    const baseFindings = activeSeverity === 'all'
      ? (result.findings || [])
      : (result.findings || []).filter((f) => f.severity === activeSeverity);

    if (!baseFindings.length) {
      const empty = el('div', 'finding-empty');
      empty.append(
        el('strong', '', 'Zero findings in this severity view.'),
        el('p', '', 'All evaluated roundtrip parity, lock-safety, and DDL checks passed cleanly.')
      );
      wrap.appendChild(empty);
    } else {
      baseFindings.forEach((item) => {
        const isHighlighted = Boolean(focusedMigrationId && item.meta === focusedMigrationId);
        const card = el('article', 'finding finding-' + item.severity + (isHighlighted ? ' is-highlighted' : ''));
        const fh = el('div', 'finding-head');
        fh.appendChild(el('span', 'severity severity-' + item.severity, item.severity));
        const h4 = el('h4');
        appendFormattedText(h4, item.title);
        fh.appendChild(h4);
        card.appendChild(fh);

        const p = el('p');
        appendFormattedText(p, item.detail);
        card.appendChild(p);

        const metaRow = el('div', 'finding-meta-row');
        if (item.ruleId) {
          metaRow.appendChild(el('span', 'finding-rule-tag', item.ruleId));
        }
        if (item.startLine && item.startLine > 0) {
          metaRow.appendChild(el('span', 'finding-line-tag', 'LINE ' + item.startLine));
        }
        if (item.meta) {
          metaRow.appendChild(el('small', '', 'TARGET: ' + item.meta));
        }
        if (metaRow.childNodes.length) {
          card.appendChild(metaRow);
        }

        if (item.fixPatch) {
          const patchBox = el('div', 'finding-patch');
          const patchHead = el('div', 'finding-patch-head');
          patchHead.appendChild(el('span', 'finding-patch-label', 'SUGGESTED LOCK-SAFE REWRITE PATCH'));
          const copyPatchBtn = el('button', 'copy-patch-btn', 'Copy Patch');
          copyPatchBtn.type = 'button';
          copyPatchBtn.addEventListener('click', () => {
            copyTextToClipboard(
              item.fixPatch,
              () => {
                copyPatchBtn.textContent = 'Copied ✓';
                setStatus('Copied lock-safe rewrite patch (' + (item.ruleId || 'T148') + ').', 'good');
                setTimeout(() => { copyPatchBtn.textContent = 'Copy Patch'; }, 1800);
              },
              () => {
                setStatus('Clipboard write blocked by browser.', 'warn');
              }
            );
          });
          patchHead.appendChild(copyPatchBtn);
          const pre = el('pre', 'finding-patch-code');
          pre.appendChild(el('code', '', item.fixPatch));
          patchBox.append(patchHead, pre);
          card.appendChild(patchBox);
        }
        wrap.appendChild(card);
      });
    }
    output.appendChild(wrap);

    if (result.artifact) {
      const artSec = el('section', 'artifact');
      artSec.append(el('p', 'eyebrow', 'Generated Artifact'), el('pre', '', result.artifact));
      output.appendChild(artSec);
    }

    const statusTone = gate === 'Ready' ? 'good' : (gate === 'Blocked' ? 'bad' : 'warn');
    setStatus((result.findings || []).length + ' finding(s) detected · Case gate: ' + gate, statusTone);
  }

  function renderEmptyState(title, copy) {
    output.replaceChildren();
    const empty = el('div', 'empty-result');
    empty.append(
      el('span', 'empty-mark', '⊞'),
      el('h3', '', title),
      el('p', '', copy)
    );
    output.appendChild(empty);
  }

  function execute() {
    try {
      const input = collectInput();
      const opts = activeSourceFilename ? { filename: activeSourceFilename } : undefined;
      const result = Tool.run(input, opts);
      activeSeverity = 'all';
      activePlateFilter = 'all';
      focusedMigrationId = null;
      renderResult(result, input);
    } catch (err) {
      output.replaceChildren();
      const box = el('div', 'error-box');
      box.append(
        el('strong', '', 'Input validation blocked execution'),
        el('p', '', (err && err.message) || 'Invalid migration register or DDL input.')
      );
      output.appendChild(box);
      setStatus('Validation error: ' + ((err && err.message) || 'check input'), 'bad');
    }
  }

  sampleBtn.addEventListener('click', () => {
    activePresetId = (spec.presets && spec.presets[0] && spec.presets[0].id) || null;
    activeSourceFilename = null;
    syncPresetChips();
    applyInputData(spec.sample);
    setStatus('Seeded sample loaded.', 'neutral');
    execute();
  });

  clearBtn.addEventListener('click', () => {
    activePresetId = null;
    activeSourceFilename = null;
    focusedMigrationId = null;
    syncPresetChips();
    fields.querySelectorAll('[data-key]').forEach((c) => {
      if (c.type === 'checkbox') c.checked = false;
      else c.value = '';
    });
    updateLiveTelemetry();
    renderEmptyState('Register cleared.', 'Paste a migration JSON register, raw .sql DDL, schema.prisma, or Alembic .py — or drop a local file.');
    setStatus('Cleared input fields.', 'neutral');
  });

  runBtn.addEventListener('click', execute);
  fields.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      execute();
    }
  });

  renderPresets();
  applyInputData(spec.sample);
  execute();
})();
