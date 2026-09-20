import axios from "./axios";

interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  expiresIn: number;
  forceChangePassword: boolean;
}

export interface OidcConfigResponse {
  enabled: boolean;
  passwordLoginEnabled: boolean;
}

export interface OidcAuthorizeResponse {
  authorizeUrl: string;
}

interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

interface ChangePasswordResponse {
  message: string;
}

export const login = (data: LoginRequest) =>
  axios.post<LoginResponse>("/auth/login", { ...data, clientType: "client" });

export const changePassword = (data: ChangePasswordRequest) =>
  axios.post<ChangePasswordResponse>("/auth/change-password", data);

export const getOidcConfig = () =>
  axios.get<OidcConfigResponse>("/auth/oidc/config");

export const getOidcAuthorizeUrl = () =>
  axios.get<OidcAuthorizeResponse>("/auth/oidc/authorize");

export const oidcLogin = (code: string, state: string) =>
  axios.post<LoginResponse>("/auth/oidc/callback", { code, state });
