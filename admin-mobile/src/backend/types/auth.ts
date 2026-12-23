export interface AdminSchool {
  id: string;
  name: string | null;
  udiseCode: string | null;
  orgDomain?: string | null;
  district: string | null;
  mandal: string | null;
  address: string | null;
  isActive?: boolean;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'SUPER_ADMIN' | 'TEACHER';
  designation: string | null;
  phone: string | null;
  avatarUrl: string;
  school: AdminSchool | null;
}

export interface AdminAuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AdminUser;
}

export interface AdminSignupInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  schoolName: string;
  schoolCode?: string;
  district: string;
  mandal?: string;
  address?: string;
}

export interface AdminLoginInput {
  email: string;
  password: string;
}

export interface AdminMeResponse {
  user: AdminUser;
}

export interface AdminRefreshResponse {
  accessToken: string;
  refreshToken: string;
}

export interface CreateAccountInput {
  name: string;
  username: string;
  password: string;
}
export interface CreateStudentInput extends CreateAccountInput {
  grade: number;
  section: string;
  medium: 'ENGLISH' | 'TELUGU' | 'URDU';
  parentPhone?: string;
}
export interface CreateTeacherInput extends CreateAccountInput {
  designation: string;
  phone?: string;
}
export interface CreatedAccountResponse {
  user: { id: string; name: string; email: string; role: 'STUDENT' | 'TEACHER'; schoolId: string };
}
export interface UpdateStaffProfileInput {
  name: string;
  email: string;
  phone: string;
  designation: string;
  currentPassword?: string;
  newPassword?: string;
}
export interface UpdateStaffProfileResponse extends AdminMeResponse {
  requiresLogin: boolean;
}
