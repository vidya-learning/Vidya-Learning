import type {
  LinkSiblingRequest,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  MeResponse,
  RefreshResponse,
  SiblingsResponse,
  SwitchSiblingRequest,
  SwitchSiblingResponse,
} from "../../types/auth";
import { ApiClient } from "../client";

/**
 * Student auth client (`/api/v1/auth`).
 * No register / OTP / forgot-password: accounts are provisioned by the school.
 */
export class AuthApi {
  constructor(private readonly client: ApiClient) {}

  login(body: LoginRequest) {
    return this.client.post<LoginResponse>("/api/v1/auth/login", body);
  }

  refresh(refreshToken: string) {
    return this.client.post<RefreshResponse>("/api/v1/auth/refresh", {
      refreshToken,
    });
  }

  logout(refreshToken: string) {
    return this.client.post<LogoutResponse>("/api/v1/auth/logout", {
      refreshToken,
    });
  }

  me() {
    return this.client.get<MeResponse>("/api/v1/auth/me");
  }

  siblings() {
    return this.client.get<SiblingsResponse>("/api/v1/auth/siblings");
  }

  linkSibling(body: LinkSiblingRequest) {
    return this.client.post<SwitchSiblingResponse>("/api/v1/auth/link-sibling", body);
  }

  switchSibling(body: SwitchSiblingRequest) {
    return this.client.post<SwitchSiblingResponse>("/api/v1/auth/switch-sibling", body);
  }

  unlinkSibling(studentId: string) {
    return this.client.delete<SiblingsResponse>(
      `/api/v1/auth/siblings/${encodeURIComponent(studentId)}`
    );
  }
}
