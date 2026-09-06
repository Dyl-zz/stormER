# Research Canvas web

The backend `CLAUDE.md`, `CODEMAP.md`, and `.claude/rules/` remain authoritative.
This file governs the frontend and mirrors the backend's spine/vertical boundary.

1. Server state is the only state of record. Never optimistically update execution state.
2. Hue means branch. Never use branch colour for status, severity, or trust.
3. Red is reserved for failed executions and unrecoverable raw data.
4. Fixed copy lives in `src/copy/states.ts` and is snapshot-tested.
5. Type-specific UI lives in `src/nodetypes/`; the rest of the client is spine-blind.
6. Chips are structured decorations over markdown, never parsed from prose.
7. Export preview is the bytes returned by the export endpoint.
8. Render API error envelopes through one shared error surface.
9. Poll the document every two seconds while any node is in flight.
10. Ship one dark theme; keep tokens ready for a future theme without building it.

The frontend spine may say document, branch, node, execution, chip, template, and
framework. It must not mention company, filing, CIK, or EDGAR outside `src/nodetypes/`.
