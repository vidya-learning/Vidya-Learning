/** Roles that may use the API. Only students are issued tokens. */
export const USER_ROLE_VALUES = ['STUDENT'] as const;
export type UserRole = (typeof USER_ROLE_VALUES)[number];

/** Minimal authenticated user (`{ id, email }`) as returned by the API. */
export interface AuthUser {
  id: string;
  email: string;
  /** Optional display name — not returned by the auth API; may be hydrated client-side. */
  name?: string;
}

/** POST /api/v1/auth/login */
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

/** POST /api/v1/auth/forgot-password */
export interface ForgotPasswordRequest {
  email: string;
}

export interface MessageResponse {
  message: string;
}

/** POST /api/v1/auth/reset-password */
export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
}

/** POST /api/v1/auth/refresh */
export interface RefreshRequest {
  refreshToken: string;
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

/** POST /api/v1/auth/logout */
export interface LogoutRequest {
  refreshToken: string;
}

export interface LogoutResponse {
  success: boolean;
}

/** GET /api/v1/auth/me */
export interface MeResponse {
  user: AuthUser;
  isOnboarded: boolean;
}

export interface SiblingProfile {
  id: string;
  email: string;
  name: string;
  firstName?: string | null;
  lastName?: string | null;
  grade?: string | null;
  section?: string | null;
  className?: string | null;
  schoolName?: string | null;
  avatarUrl?: string | null;
  isOnboarded: boolean;
  isCurrent: boolean;
}

export interface SiblingsResponse {
  activeStudentId: string;
  parentPhone: string | null;
  siblings: SiblingProfile[];
}

export interface LinkSiblingRequest {
  email: string;
  password: string;
}

export interface SwitchSiblingRequest {
  studentId: string;
  refreshToken?: string;
}

export interface SwitchSiblingResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
  isOnboarded: boolean;
  siblings: SiblingProfile[];
}

export interface ErrorResponse {
  error: string;
  message?: string;
  statusCode?: number;
}

