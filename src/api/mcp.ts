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

export const enableApiKey = (id: number) =>
  axios.post<ApiKeyItem>(`/api-keys/${id}/enable`);

export const renewApiKey = (id: number) =>
  axios.post<CreateApiKeyResult>(`/api-keys/${id}/renew`);

export const deleteApiKey = (id: number) => axios.delete(`/api-keys/${id}`);

export interface McpAuditLogKeyOption {
  apiKeyId: number;
  name: string;
  deleted: boolean;
}

export const getMcpAuditLogKeyOptions = () =>
  axios.get<McpAuditLogKeyOption[]>("/mcp/audit-logs/key-options");

export const getMcpAuditLogs = (params: {
  module?: string;
  action?: string;
  status?: string;
  apiKeyId?: number;
  search?: string;
  page?: number;
  size?: number;
}) => axios.get<PageResult<McpAuditLogItem>>("/mcp/audit-logs", { params });

export interface OAuthClientInfo {
  clientId: string;
  clientName: string;
  redirectUri: string;
}

export interface OAuthTokenItem {
  id: number;
  clientId: string;
  clientName: string;
  username: string | null;
  scopes: string[];
  revoked: boolean;
  expired: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export const getOAuthClientInfo = (clientId: string, redirectUri: string) =>
  axios.get<OAuthClientInfo>("/mcp/oauth/client-info", {
    params: { client_id: clientId, redirect_uri: redirectUri },
  });

export const approveOAuthAuthorization = (payload: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  state?: string;
  scopes: string[];
}) => axios.post<{ redirectUrl: string }>("/mcp/oauth/approve", payload);

export const getOAuthTokens = () =>
  axios.get<OAuthTokenItem[]>("/mcp/oauth/tokens");

export const revokeOAuthToken = (id: number) =>
  axios.delete(`/mcp/oauth/tokens/${id}`);
