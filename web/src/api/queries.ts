import { api } from "./client";

export type DocumentSummary = {
  id: string;
  owner_id: string;
  title: string;
  created_at: string;
};

export type Execution = {
  id: string;
  node_id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  label: "draft" | "milestone";
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  generated_text: string | null;
  input_keys: Record<string, unknown> | null;
  error: Record<string, unknown> | null;
  raw_data_uri: string | null;
  raw_data_state: "present" | "swept" | "unrecoverable" | null;
  raw_data_meta: Record<string, unknown> | null;
};

export type Node = {
  id: string;
  branch_id: string;
  type: string;
  title: string;
  ordinal: number;
  parameters: Record<string, unknown>;
  declared_inputs: Record<string, unknown>;
  latest_execution: Execution | null;
  in_flight: { id: string; status: "queued" | "running" } | null;
};

export type Branch = {
  id: string;
  document_id: string;
  name: string;
  color: string;
  ordinal: number;
  nodes: Node[];
};

export type Chip = {
  id: string;
  center_node_id: string;
  node_id: string;
  execution_id: string;
  marker: string;
  token: string;
};

export type DocumentCanvas = DocumentSummary & {
  center: { id: string; markdown: string; chips: Chip[] };
  branches: Branch[];
};

export type NodeType = {
  type: string;
  trust_label: string;
  refreshable: boolean;
  parameters_schema: Record<string, unknown>;
  binding_fields: string[];
};

export function listDocuments(after?: string | null) {
  return api.get<{ items: DocumentSummary[]; next: string | null }>("/documents", { after });
}

export function getDocument(documentId: string) {
  return api.get<DocumentCanvas>(`/documents/${documentId}`);
}

export function listNodeTypes() {
  return api.get<{ items: NodeType[] }>("/node-types");
}

export function listExecutions(nodeId: string, after?: string | null) {
  return api.get<{ items: Execution[]; next: string | null }>(`/nodes/${nodeId}/executions`, {
    after,
  });
}

export function getExecution(executionId: string) {
  return api.get<Execution>(`/executions/${executionId}`);
}

export function exportDocument(documentId: string) {
  return api.get<string>(`/documents/${documentId}/export`, { format: "txt" });
}

export function runNode(nodeId: string) {
  return api.post<Execution>(`/nodes/${nodeId}/executions`);
}

export function runDocument(documentId: string) {
  return api.post<{ created: string[]; skipped: Array<{ node_id: string; reason: string }> }>(
    `/documents/${documentId}/run`,
  );
}

export function promoteExecution(executionId: string) {
  return api.post<Execution>(`/executions/${executionId}/promote`);
}
