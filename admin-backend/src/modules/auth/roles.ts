/** Shared persisted roles, including platform owners served by the separate platform API. */
export const USER_ROLE_VALUES = [
  "STUDENT",
  "TEACHER",
  "ADMIN",
  "SUPER_ADMIN",
] as const;
export type UserRole = (typeof USER_ROLE_VALUES)[number];

/** Roles that belong to the school admin surface. */
export const ADMIN_ROLE_VALUES = ["ADMIN"] as const;

/** Roles that belong to the teaching/faculty surface. */
export const TEACHER_ROLE_VALUES = ["TEACHER"] as const;

type RoleLike = {
  role: UserRole | string;
} & Record<string, unknown>;

/** Returns true if the user has the specified role. */
export const hasRole = (
  user: RoleLike | null | undefined,
  role: UserRole
): boolean => {
  return !!user && user.role === role;
};

/** Returns true if the user is a student. */
export const isStudent = (user: RoleLike | null | undefined): boolean => {
  return hasRole(user, "STUDENT");
};

/** Returns true if the user is faculty/teacher. */
export const isTeacher = (user: RoleLike | null | undefined): boolean => {
  return hasRole(user, "TEACHER");
};

/** Returns true if the user is a school admin/principal. */
export const isAdmin = (user: RoleLike | null | undefined): boolean => {
  return !!user && ADMIN_ROLE_VALUES.includes(user.role as (typeof ADMIN_ROLE_VALUES)[number]);
};
