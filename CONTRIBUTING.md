# Contributing to NavigatorsLab-Migration-Rig

Thank you for helping improve **Migration Rig**!

## Core Principles

1. **100% Local & Zero Uploads:** Every workflow must execute strictly in-browser or locally in Node with zero external network calls, analytics, or telemetry.
2. **Zero Runtime Dependencies:** `logic.js`, `assets/app.js`, and `server.cjs` use only standard Web APIs and Node built-ins—no `node_modules` at runtime.
3. **Strict Content Security Policy:** No inline `<script>` blocks, no external CDN fonts/scripts/stylesheets, and no `innerHTML` with untrusted user input.
4. **Deterministic Engine:** Same input must always produce the exact same findings, metrics, and case gate.

## Local Development

```bash
# Run the unit test suite
npm test

# Syntax-check engine and UI scripts
node --check logic.js
node --check assets/app.js

# Start the local zero-dependency server
npm start
```

## Submitting a Pull Request

1. Fork the repository and create a topic branch.
2. Add or update deterministic test cases in `test.cjs`.
3. Ensure `npm test` passes with zero warnings or external requests.
4. Open a concise PR describing the bug fix, parser improvement, or new preset scenario.
