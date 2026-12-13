# Security Policy — Migration Rig

## Local-First Security Architecture

- **Zero Server Uploads:** All traces, schemas, and snapshots are parsed strictly inside local browser memory (or locally via Node).
- **Strict Content Security Policy (CSP):**
  - `default-src 'self'` (or `default-src 'none'` on `navigatorslab.com`)
  - `script-src 'self'` (zero inline script execution, zero `eval`)
  - `connect-src 'self'` / zero external egress
  - `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`
- **XSS Hardening:** All DOM updates use `document.createElement`, `document.createElementNS`, and `textContent`—never raw HTML interpolation of user input.
- **Safe Local Server:** `server.cjs` binds exclusively to `127.0.0.1`, enforces `GET`/`HEAD` only (405 on others), blocks path traversal (403) and null bytes (400), and sets `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY`.

## Reporting a Vulnerability

If you discover a security issue (e.g., XSS, prototype pollution, ReDoS, or CSP bypass), please open a private security advisory on GitHub or report via [https://navigatorslab.com/contact](https://navigatorslab.com/contact) with minimal reproduction steps.
