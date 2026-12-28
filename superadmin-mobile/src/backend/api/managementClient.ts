import { superAdminApi } from './superAdminClient';
import type { OrgStatsResponse } from '../types/organisation';

const api = superAdminApi;

export type ManagedAccount = {
  id: string; name: string; email: string; role: 'STUDENT' | 'TEACHER';
  isActive: boolean; classId: string | null; className: string | null; section: string | null;
};
export type Assignment = {
  id: string; teacherId: string; teacherName: string; classId: string; className: string;
  subjectId: string; subjectName: string;
};
export type Options = {
  classes: { id: string; title: string; grade: number }[];
  subjects: { id: string; name: string; classId: string }[];
  teachers: { id: string; name: string }[];
  sections: { id: string; classId: string; name: string }[];
};
export type SchoolProfile = {
  id: string; orgCode: string; name: string; udiseCode: string; board: string | null;
  principalName: string | null; contactEmail: string | null; contactPhone: string | null;
  district: string; mandal: string | null; address: string | null; state: string | null;
  pincode: string | null; isActive: boolean; createdAt: string; updatedAt: string;
};
export type SecurityEvent = {
  id: string; actor_id: string | null; actor_role: string | null; actorName: string | null;
  action: string; resource: string; outcome: string; status_code: number; source?: string | null; created_at: string;
};
export type TrendPoint = { key: string; label: string; students: number; teachers: number; total: number };
export type PlatformOverview = {
  stats: OrgStatsResponse;
  weekly: TrendPoint[];
  monthly: TrendPoint[];
  recentEvents: SecurityEvent[];
};
export type PlatformNotification = {
  id: string; title: string; message: string; actor_id: string | null;
  recipient_count: number; created_at: string;
};
const base = '/api/v1/management';
export const managementClient = (platform: boolean) => {
  const client = superAdminApi;
  return {
    dashboard: async () => (await api.get<{ students: number; faculty: number; classes: number }>(`${base}/dashboard`)).data,
    school: async () => (await api.get<SchoolProfile>(`${base}/school`)).data,
    updateSchool: async (input: Partial<SchoolProfile>) => client.patch(`${base}/school`, input),
    options: async (schoolId?: string) => (await client.get<Options>(`${base}/options`, { params: { schoolId } })).data,
    accounts: async (params: { schoolId?: string; role?: string; classId?: string; section?: string; search?: string; page: number }) =>
      (await client.get<{ items: ManagedAccount[]; total: number; stats?: { total: number; students: number; teachers: number } }>(`${base}/accounts`, { params })).data,
    update: async (id: string, input: Partial<Pick<ManagedAccount, 'name' | 'email' | 'isActive' | 'classId' | 'section'>>) =>
      client.patch(`${base}/accounts/${encodeURIComponent(id)}`, input),
    reset: async (id: string, password: string) =>
      client.post(`${base}/accounts/${encodeURIComponent(id)}/reset-password`, { password }),
    assignments: async (schoolId?: string) =>
      (await client.get<Assignment[]>(`${base}/assignments`, { params: { schoolId } })).data,
    assign: async (input: { schoolId?: string; teacherId: string; classId: string; subjectId: string }) =>
      client.post(`${base}/assignments`, input),
    unassign: async (id: string) => client.delete(`${base}/assignments/${encodeURIComponent(id)}`),
    createClass: async (input: { grade: number; title: string; subtitle?: string; badge?: string }) =>
      client.post(`${base}/curriculum/classes`, input),
    updateClass: async (id: string, input: { grade?: number; title?: string; subtitle?: string; badge?: string }) =>
      client.patch(`${base}/curriculum/classes/${encodeURIComponent(id)}`, input),
    deleteClass: async (id: string) => client.delete(`${base}/curriculum/classes/${encodeURIComponent(id)}`),
    createSection: async (input: { classId: string; name: string }) =>
      client.post(`${base}/curriculum/sections`, input),
    deleteSection: async (id: string) => client.delete(`${base}/curriculum/sections/${encodeURIComponent(id)}`),
    createSubject: async (input: { classId: string; name: string; description?: string }) =>
      client.post(`${base}/curriculum/subjects`, input),
    updateSubject: async (id: string, input: { name?: string; description?: string }) =>
      client.patch(`${base}/curriculum/subjects/${encodeURIComponent(id)}`, input),
    deleteSubject: async (id: string) => client.delete(`${base}/curriculum/subjects/${encodeURIComponent(id)}`),
    settings: async () => (await client.get<{ organisationSignupEnabled: boolean }>(`${base}/settings`)).data,
    saveSettings: async (organisationSignupEnabled: boolean) => client.patch(`${base}/settings`, { organisationSignupEnabled }),
    events: async (page: number, outcome?: string) =>
      (await client.get<{ items: SecurityEvent[]; total: number }>(`${base}/events`, { params: { page, outcome } })).data,
    overview: async () => (await client.get<PlatformOverview>(`${base}/overview`)).data,
    notifications: async (page: number) =>
      (await client.get<{ items: PlatformNotification[]; total: number }>(`${base}/notifications`, { params: { page } })).data,
    publishNotification: async (title: string, message: string) =>
      (await client.post<{ id: string; recipientCount: number }>(`${base}/notifications`, { title, message })).data,
  };
};
