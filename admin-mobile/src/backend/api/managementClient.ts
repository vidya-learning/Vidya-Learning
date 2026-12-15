import { api } from './apiClient';
import { superAdminApi } from './superAdminClient';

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
};
export type SecurityEvent = {
  id: string; actor_id: string | null; actor_role: string | null; actorName: string | null;
  action: string; resource: string; outcome: string; status_code: number; created_at: string;
};
const base = '/api/v1/management';
export const managementClient = (platform: boolean) => {
  const client = platform ? superAdminApi : api;
  return {
    options: async (schoolId?: string) => (await client.get<Options>(`${base}/options`, { params: { schoolId } })).data,
    accounts: async (params: { schoolId?: string; role?: string; classId?: string; search?: string; page: number }) =>
      (await client.get<{ items: ManagedAccount[]; total: number }>(`${base}/accounts`, { params })).data,
    update: async (id: string, input: Partial<Pick<ManagedAccount, 'name' | 'email' | 'isActive' | 'classId' | 'section'>>) =>
      client.patch(`${base}/accounts/${encodeURIComponent(id)}`, input),
    reset: async (id: string, password: string) =>
      client.post(`${base}/accounts/${encodeURIComponent(id)}/reset-password`, { password }),
    assignments: async (schoolId?: string) =>
      (await client.get<Assignment[]>(`${base}/assignments`, { params: { schoolId } })).data,
    assign: async (input: { schoolId?: string; teacherId: string; classId: string; subjectId: string }) =>
      client.post(`${base}/assignments`, input),
    unassign: async (id: string) => client.delete(`${base}/assignments/${encodeURIComponent(id)}`),
    settings: async () => (await client.get<{ organisationSignupEnabled: boolean }>(`${base}/settings`)).data,
    saveSettings: async (organisationSignupEnabled: boolean) => client.patch(`${base}/settings`, { organisationSignupEnabled }),
    events: async (page: number, outcome?: string) =>
      (await client.get<{ items: SecurityEvent[]; total: number }>(`${base}/events`, { params: { page, outcome } })).data,
  };
};
