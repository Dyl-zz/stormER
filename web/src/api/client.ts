import type { components } from "./schema";

type ErrorDetail = Record<string, unknown> | unknown[] | null;

export type ErrorEnvelope = {
  error: {
    code: string;
    message: string;
    detail: ErrorDetail;
    retryable?: boolean;
  };
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: ErrorDetail;
  readonly retryable: boolean;

  constructor(status: number, envelope: ErrorEnvelope | null) {
    const error = envelope?.error;
    super(error?.message ?? `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = error?.code ?? "request_failed";
    this.detail = error?.detail ?? null;
    this.retryable = Boolean(
      error?.retryable ??
        (error?.detail && !Array.isArray(error.detail) && error.detail["retryable"]),
    );
  }
}

export type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

function queryString(query: Record<string, string | number | null | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;
  if (options.body !== undefined && !isFormData) headers.set("content-type", "application/json");

  const response = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
    body:
      options.body === undefined || isFormData
        ? (options.body as BodyInit | null | undefined)
        : JSON.stringify(options.body),
  });

  if (!response.ok) {
    let envelope: ErrorEnvelope | null = null;
    try {
      envelope = (await response.json()) as ErrorEnvelope;
    } catch {
      // The shared error surface still receives a typed ApiError for non-JSON failures.
    }
    throw new ApiError(response.status, envelope);
  }

  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/plain")) return (await response.text()) as T;
  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string, query: Record<string, string | number | null | undefined> = {}) =>
    request<T>(`${path}${queryString(query)}`),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body }),
  upload: <T>(path: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<T>(path, { method: "POST", body });
  },
};

export type RequestSchemas = components["schemas"];
