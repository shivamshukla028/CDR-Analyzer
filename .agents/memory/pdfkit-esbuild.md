---
name: PDFKit esbuild externals
description: pdfkit cannot be bundled by esbuild — it reads Helvetica .afm font files relative to its own __dirname which breaks when bundled into dist/
---

**Rule:** Always add `"pdfkit"` and `"fontkit"` to the `external` array in `artifacts/api-server/build.mjs`.

**Why:** pdfkit loads standard fonts (Helvetica, Times-Roman, etc.) from `pdfkit/lib/data/*.afm` using `fs.readFileSync` relative to its own `__dirname`. When esbuild bundles pdfkit, `__dirname` points to `dist/` not `node_modules/pdfkit/lib/`, so the font files are not found at runtime → `ENOENT: no such file or directory, open '.../dist/data/Helvetica.afm'`.

**How to apply:** Any time pdfkit is added as an API server dependency, add it to the externals list in build.mjs before the first build attempt.

Also: `@swc/helpers` must be installed as a dep of api-server (pdfkit → fontkit → @swc/helpers), since `@swc/*` is already external in the esbuild config and must be available in node_modules at runtime.
