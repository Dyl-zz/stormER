---
paths:
  - "app/runners/**"
  - "app/spine/runner.py"
---

# Node types and the `NodeRunner` seam

`NodeRunner` has one method: take a node's parameters + resolved inputs, return
`(structured_result, raw_blob)`. The API never calls runners directly — it enqueues
a job; the worker selects a runner by node type, runs it, writes the blob then the
`node_execution` row.

**This is the generalization seam. New node types go here and nowhere else.** Each
type has **two Pydantic models**: one for `parameters` (which may mark binding
fields), one for the shape of its `input_keys`. Postgres stays schema-stable while
both are typed and checked in Python.

## Retrieval and calculation targets

Expose typed numbers with units, periods and source identity for calculations.
Use validated bindings and record every upstream execution used. The graph
planner schedules the work. Runners consume resolved inputs. Test missing
values, stale data, zero denominators and incompatible reporting periods.

## Existing integrations

1. **EDGAR / SEC.** Fetch filings by company and form. The first new milestone
   is a single structured metric. Keep XBRL mappings and restatements in the adapter.

2. **Upload / RAG.** A mini-RAG over a user-uploaded file. A **static snapshot** —
   it cannot meaningfully refresh; document re-run marks it "snapshot — not
   refreshed," never silently skips it. Its raw input is not re-fetchable.
   **Where embeddings live:** chunks + pgvector embeddings are *derived data*, and
   derived data follows the execution, not the node. They live in `rag_chunk`
   (`execution_id` FK, chunk text, embedding, ordinal). The upload itself is an
   **indexing execution** (blob = the original file; `rag_chunk` rows = the index).
   Each question asked of the node is a normal execution whose `input_keys` point at
   the indexing execution's id + content hash. Chunks share the fate of that
   execution's raw data: when it becomes `unrecoverable` the chunks are deleted and
   the node can no longer answer new questions — the UI must say so plainly. Past
   `generated_text` answers survive, as always.

3. **Web-search.** AI latent web search for topics with no clean API. Least
   reproducible — treat as **draft research**. MUST always store and display its
   retrieved sources for verification.

Surface the trust distinction to the user: **EDGAR = citable research; Upload/RAG =
static snapshot; web-search = draft research.**

**Binding parameters.** A parameter model may mark fields as bindings (e.g.
`json_schema_extra={"binding": True}`). Framework instantiation collects binding
fields *generically* across all nodes and prompts once — the EDGAR model marks CIK
as a binding; the spine never learns what a CIK is.

Export touches runners in exactly one place: the per-type `input_keys` formatter,
via interface, not import.
