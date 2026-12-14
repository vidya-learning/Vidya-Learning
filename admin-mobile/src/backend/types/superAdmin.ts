/**
 * The platform super administrator is a single, hard-coded operator (see the
 * backend `super-admin` module). It is intentionally separate from the school
 * admin/faculty account model.
 */
export type SuperAdminPermission =
  | 'organisations:read'
  | 'organisations:create'
  | 'organisations:manage'
  | 'app:settings'
  | 'security:events'
  | 'audit:read'
  | 'users:manage';

export interface SuperAdminUser {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN';
  designation: string;
  school: null;
  permissions: SuperAdminPermission[];
}

export interface SuperAdminLoginInput {
  email: string;
  password: string;
}

export interface SuperAdminAuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: SuperAdminUser;
}

export interface SuperAdminMeResponse {
  user: SuperAdminUser;
}

/** Session shape kept in Redux after restoring an existing token. */
export interface SuperAdminSession {
  accessToken: string;
  user: SuperAdminUser;
}
