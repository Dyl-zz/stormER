# Research Canvas frontend

Follow the root CLAUDE.md and README. The landing screen is a graph of modules.

- Use a dark, pannable canvas. Show small orange retrieval circles feeding larger
  green calculations. Reinforce outlines with text and icons. Keep arrows attached
  during drag, pan and zoom. Include keyboard controls and a layout reset.
- Use position and labels for grouping. Color communicates category. Status needs
  its own text. Keep amounts, units, period and provenance inspectable.
- Derive lines, input labels and formulas from the same bindings. Recompute when
  inputs change. Production execution status comes from the API. Poll while jobs
  are in flight and surface errors. Never invent success or freshness.
- Label local fixtures and session-only history clearly. Inspect the prototype at
  desktop and mobile sizes. Preserve the earlier upload page in public/trial.html.
- Keep domain-specific adapters separate from general graph behavior. Preserve
  structured citation tokens and the server-rendered text export.
- Build with Node 22 and npm run build. Regenerate API types for contract changes.
