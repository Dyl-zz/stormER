---
paths:
  - "app/spine/templates.py"
  - "app/spine/frameworks.py"
  - "app/spine/copy.py"
---

# Templates, frameworks, and node-copy — three different operations

Do not conflate these. They are separate code paths.

- **Save-as-template (one node):** reads a node's recipe fields, writes a fresh
  `template` row. Drops executions, **always**. A `template` row has NO foreign key
  to `node` or `node_execution` — it is a structural copy: `type` + `parameters` +
  `declared_inputs` + color tag. This keeps the library permanently cheap.
- **Save-as-framework (whole document):** serializes the document's *structure* —
  branches (name, color, ordinal) and every node's recipe — into one `framework` row
  (JSONB). Drops executions and center-node content, **always**. NO foreign keys to
  live rows. This is the analyst's real unit of reuse: "how I research a company,"
  stamped out per company.
- **Instantiate-framework:** creates a new document with all branches and **empty**
  nodes, then collects binding parameters in one prompt and writes them into the new
  nodes' parameter slots. Bindings are collected *generically* from fields the
  per-type parameter model marks as bindings — the spine never learns what a CIK is.
  **Delivery guard:** if the binding prompt threatens the core MVP timeline, ship
  instantiation with empty binding slots the user fills per node. This feature must
  never block the core.
- **Drag-in from dictionary/template:** mints a new **empty** node — no executions.
- **Node-copy:** the ONLY path by which executions travel. Copy-pasting a node from
  a live document carries its **latest succeeded** execution across. If the source
  has no succeeded execution, the copy is minted empty.

Summary: **templating and framework-saving drop executions always; node-copy carries
the latest succeeded execution, only between live documents.**

Re-pointing nodes in *live* documents is not in the MVP — binding happens at
framework instantiation only. The data model reserves live re-pointing.

## Connected recipes

Preserve named input slots in reusable templates. When saving a connected
framework, use internal references and remap them on instantiation. Require
bindings for external inputs. Never silently retain another document's live IDs.
