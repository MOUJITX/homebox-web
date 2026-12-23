import axios from "@/api/axios";

export interface McpScopeItem {
  code: string;
  module: string;
  action: string;
  sensitive: boolean;
  defaultSelected: boolean;
}

export interface ApiKeyItem {
  id: number;
  userId: number | null;
  username: string | null;
  name: string;
  keyPrefix: string;
  scopes: string[];
  expiresAt: string | null;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  revoked: boolean;
  expired: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateApiKeyPayload {
  name: string;
  scopes: string[];
  expiresAt?: string | null;
}

export interface UpdateApiKeyPayload {
  name?: string;
  scopes?: string[];
  expiresAt?: string | null;
  clearExpiresAt?: boolean;
}

export interface CreateApiKeyResult {
  apiKey: ApiKeyItem;
  plainTextKey: string;
}

export interface McpAuditLogItem {
  id: number;
  userId: number | null;
  username: string | null;
  apiKeyId: number | null;
  apiKeyName: string | null;
  clientName: string | null;
  toolName: string;
  module: string | null;
  action: string;
  targetId: string | null;
  requestSummary: string | null;
  beforeSnapshot: string | null;
  afterSnapshot: string | null;
  status: string;
  errorMessage: string | null;
  durationMs: number | null;
  createdAt: string;
}

export interface PageResult<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export const getMcpScopes = () => axios.get<McpScopeItem[]>("/api-keys/scopes");

export const getApiKeys = () => axios.get<ApiKeyItem[]>("/api-keys");

export const createApiKey = (payload: CreateApiKeyPayload) =>
  axios.post<CreateApiKeyResult>("/api-keys", payload);

export const updateApiKey = (id: number, payload: UpdateApiKeyPayload) =>
  axios.put<ApiKeyItem>(`/api-keys/${id}`, payload);

export const revokeApiKey = (id: number) =>
  axios.post<ApiKeyItem>(`/api-keys/${id}/revoke`);

export const deleteApiKey = (id: number) => axios.delete(`/api-keys/${id}`);

export const getMcpAuditLogs = (params: {
  module?: string;
  action?: string;
  status?: string;
  apiKeyId?: number;
  search?: string;
  page?: number;
  size?: number;
}) => axios.get<PageResult<McpAuditLogItem>>("/mcp/audit-logs", { params });
