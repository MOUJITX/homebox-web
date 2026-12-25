import axios from "@/api/axios";

export interface AiModel {
  id: string;
  name: string;
  apiUrl: string;
  apiKey: string;
  model: string;
}

export interface SystemConfigItem {
  key: string;
  value: string;
  sensitive: boolean;
  description: string;
}

export interface SystemConfigGroupResponse {
  group: string;
  items: SystemConfigItem[];
}

export interface TestConnectionResponse {
  success: boolean;
  message: string;
  visionSupported?: boolean | null;
  visionMessage?: string | null;
}

export interface SystemVersionResponse {
  version: string;
}

export const getSystemConfigGroup = (group: string) =>
  axios.get<SystemConfigGroupResponse>("/system-config", { params: { group } });

export const getSystemVersion = () =>
  axios.get<SystemVersionResponse>("/system-config/version");

export const saveSystemConfigGroup = (
  group: string,
  data: Record<string, string>,
) => axios.put(`/system-config/${group}`, data);

export const testQiniuConnection = () =>
  axios.post<TestConnectionResponse>("/system-config/test/qiniu");

export const testAiConnection = () =>
  axios.post<TestConnectionResponse>("/system-config/test/ai");

export const testElasticsearchConnection = () =>
  axios.post<TestConnectionResponse>("/system-config/test/elasticsearch");

export const testDoubanConnection = () =>
  axios.post<TestConnectionResponse>("/system-config/test/douban");

export const testOidcConnection = (overrides?: Record<string, string>) =>
  axios.post<TestConnectionResponse>(
    "/system-config/test/oidc",
    overrides ?? {},
  );
