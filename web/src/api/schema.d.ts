/**
 * Generated from `web/openapi.json` with openapi-typescript.
 * Do not hand-edit. Run `npm run api:types` after an API contract change.
 */

export interface components {
  schemas: {
    BindingValue: {
      branch_ordinal: number;
      node_ordinal: number;
      field: string;
      value: unknown;
    };
    BranchCreate: {
      name: string;
      color: string;
    };
    CenterUpdate: {
      markdown: string;
    };
    ChipCreate: {
      node_id: string;
      execution_id: string;
    };
    DocumentCreate: {
      title: string;
    };
    FrameworkInstantiate: {
      title: string;
      bindings?: components["schemas"]["BindingValue"][];
    };
    FrameworkSave: {
      name: string;
    };
    HTTPValidationError: {
      detail?: components["schemas"]["ValidationError"][];
    };
    NodeCopy: {
      dest_branch_id: string;
    };
    NodeCreate: {
      type: string;
      title: string;
      parameters?: Record<string, unknown>;
      declared_inputs?: Record<string, unknown>;
    };
    NodeUpdate: {
      title?: string | null;
      parameters?: Record<string, unknown> | null;
    };
    TemplateInstantiate: {
      branch_id: string;
    };
    TemplateSave: {
      name: string;
    };
    ValidationError: {
      loc: (string | number)[];
      msg: string;
      type: string;
      input?: unknown;
      ctx?: Record<string, unknown>;
    };
  };
}

type JsonResponse<T = unknown> = {
  content: { "application/json": T };
};

export interface operations {
  createDocument: {
    requestBody: { content: { "application/json": components["schemas"]["DocumentCreate"] } };
    responses: { 201: JsonResponse };
  };
  listDocuments: {
    parameters: { query?: { after?: string | null; limit?: number } };
    responses: { 200: JsonResponse };
  };
  getDocument: { responses: { 200: JsonResponse } };
  createBranch: {
    requestBody: { content: { "application/json": components["schemas"]["BranchCreate"] } };
    responses: { 201: JsonResponse };
  };
  updateCenter: {
    requestBody: { content: { "application/json": components["schemas"]["CenterUpdate"] } };
    responses: { 200: JsonResponse };
  };
  createChip: {
    requestBody: { content: { "application/json": components["schemas"]["ChipCreate"] } };
    responses: { 201: JsonResponse };
  };
  runWholeDocument: { responses: { 202: JsonResponse } };
  exportDocument: { responses: { 200: { content: { "text/plain": string } } } };
  saveFramework: {
    requestBody: { content: { "application/json": components["schemas"]["FrameworkSave"] } };
    responses: { 201: JsonResponse };
  };
  createNode: {
    requestBody: { content: { "application/json": components["schemas"]["NodeCreate"] } };
    responses: { 201: JsonResponse };
  };
  updateNode: {
    requestBody: { content: { "application/json": components["schemas"]["NodeUpdate"] } };
    responses: { 200: JsonResponse };
  };
  copyNode: {
    requestBody: { content: { "application/json": components["schemas"]["NodeCopy"] } };
    responses: { 201: JsonResponse };
  };
  saveTemplate: {
    requestBody: { content: { "application/json": components["schemas"]["TemplateSave"] } };
    responses: { 201: JsonResponse };
  };
  instantiateTemplate: {
    requestBody: { content: { "application/json": components["schemas"]["TemplateInstantiate"] } };
    responses: { 201: JsonResponse };
  };
  uploadToNode: { responses: { 202: JsonResponse } };
  runNode: { responses: { 202: JsonResponse } };
  listExecutions: { responses: { 200: JsonResponse } };
  getExecution: { responses: { 200: JsonResponse } };
  promoteExecution: { responses: { 200: JsonResponse } };
  getBindings: { responses: { 200: JsonResponse } };
  instantiateFramework: {
    requestBody: { content: { "application/json": components["schemas"]["FrameworkInstantiate"] } };
    responses: { 201: JsonResponse };
  };
  listNodeTypes: { responses: { 200: JsonResponse } };
}

export interface paths {
  "/api/v1/documents": {
    get: operations["listDocuments"];
    post: operations["createDocument"];
  };
  "/api/v1/documents/{document_id}": { get: operations["getDocument"] };
  "/api/v1/documents/{document_id}/branches": { post: operations["createBranch"] };
  "/api/v1/documents/{document_id}/center": { put: operations["updateCenter"] };
  "/api/v1/documents/{document_id}/chips": { post: operations["createChip"] };
  "/api/v1/documents/{document_id}/run": { post: operations["runWholeDocument"] };
  "/api/v1/documents/{document_id}/export": { get: operations["exportDocument"] };
  "/api/v1/documents/{document_id}/save-framework": { post: operations["saveFramework"] };
  "/api/v1/branches/{branch_id}/nodes": { post: operations["createNode"] };
  "/api/v1/nodes/{node_id}": { patch: operations["updateNode"] };
  "/api/v1/nodes/{node_id}/copy": { post: operations["copyNode"] };
  "/api/v1/nodes/{node_id}/save-template": { post: operations["saveTemplate"] };
  "/api/v1/templates/{template_id}/instantiate": { post: operations["instantiateTemplate"] };
  "/api/v1/nodes/{node_id}/upload": { post: operations["uploadToNode"] };
  "/api/v1/node-types": { get: operations["listNodeTypes"] };
  "/api/v1/nodes/{node_id}/executions": {
    get: operations["listExecutions"];
    post: operations["runNode"];
  };
  "/api/v1/executions/{execution_id}": { get: operations["getExecution"] };
  "/api/v1/executions/{execution_id}/promote": { post: operations["promoteExecution"] };
  "/api/v1/frameworks/{framework_id}/bindings": { get: operations["getBindings"] };
  "/api/v1/frameworks/{framework_id}/instantiate": { post: operations["instantiateFramework"] };
}
