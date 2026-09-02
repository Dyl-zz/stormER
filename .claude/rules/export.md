---
paths:
  - "app/spine/export.py"
  - "tests/golden/**"
---

# Export / Present — IN the MVP

Analysts must be able to present finished research outside the tool. The MVP export
is a **plain `.txt` file**: thesis, then every branch and its findings, with
provenance. Text is deliberate — portable, diffable, and it forces content and
provenance to be right before any PDF/docx styling (post-MVP; do not start it).

- **Spine code:** th e renderer mentions documents/branches/nodes/executions, never
  companies or filings. Equity flavor enters only via `generated_text`.
- **Pure function** over existing rows: same document state in, byte-identical file
  out. No export table, no stored derived state. Served via
  `GET /documents/{id}/export?format=txt`; blob-storage copies are cache only.
- **Execution selection:** latest `milestone` per node; else latest succeeded
  `draft`, flagged inline; else `(no findings yet)`. Failed-only nodes are never
  silently dropped — the analyst must see the hole in their research.
- **Chips render as `[n]`**, resolved in REFERENCES (node + execution + run date).
  Never render a chip from prose — that's what the structured rows are for.
- Any intentional format change updates `tests/golden/export_basic.txt` in the same
  commit.

## Canonical layout (lock the renderer to this)

```
================================================================
RESEARCH REPORT: <document title>
Exported: <ISO-8601 UTC>    Analyst: <owner display name>
================================================================

THESIS
----------------------------------------------------------------
<center node markdown, chips rendered as [1], [2], ...>

================================================================
EVIDENCE BRANCHES
================================================================

BRANCH: <branch name>
----------------------------------------------------------------
  NODE: <node title>  [<node type>]
  Trust: <citable research | static snapshot | draft research>
  Execution: <execution id> | run <date> | <milestone|draft>
  Inputs: <input_keys, rendered per-type by a small formatter
           the runner provides — the ONE place a runner touches
           export, via interface, not import>
  Finding:
    <generated_text, indented>

  NODE: ...

BRANCH: ...

================================================================
REFERENCES
----------------------------------------------------------------
[1] <node title> — execution <id>, run <date>
...
================================================================
```

The "Trust" line is the trust model made visible in the deliverable (EDGAR = citable
research, Upload/RAG = static snapshot, web-search = draft research). Do not omit it.
