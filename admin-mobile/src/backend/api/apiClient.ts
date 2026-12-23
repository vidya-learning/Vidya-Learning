import axios, { create, isAxiosError, type AxiosInstance } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AdminAuthResponse,
  AdminLoginInput,
  AdminMeResponse,
  AdminRefreshResponse,
  AdminSignupInput,
  BulkImportCommitResult,
  BulkImportFormat,
  BulkImportMode,
  BulkImportPreviewResult,
  BulkImportRole,
  CreateStudentInput, CreateTeacherInput, CreatedAccountResponse,
  UpdateStaffProfileInput, UpdateStaffProfileResponse,
} from '../types/auth';
import type {
  AttendanceClassItem,
  AttendanceRosterResponse,
  MarkAttendanceInput,
  MarkAttendanceResponse,
} from '../types/attendance';
import type {
  Announcement,
  ClassOption,
  CreateAnnouncementInput,
  CreateExamResultInput,
  CreateTaskInput,
  ExamResult,
  FacultyDoubt,
  FacultyTask,
  ResultStudent,
  ResultSubject,
  StudyMaterial,
  SubjectOption,
  TaskSubmissionsResponse,
  UpdateTaskInput,
} from '../types/academics';

export const ADMIN_TOKEN_KEY = '@vidya_admin_auth_token';
export const ADMIN_REFRESH_TOKEN_KEY = '@vidya_admin_refresh_token';
export const ADMIN_USER_KEY = '@vidya_admin_user';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1']);

const isLoopbackHost = (host: string): boolean =>
  LOOPBACK_HOSTS.has(host.trim().toLowerCase());

const isLanHost = (host: string): boolean => {
  const h = host.trim().toLowerCase();
  if (isLoopbackHost(h)) return true;
  if (h.endsWith('.local')) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  return false;
};

const platformOS = (): string => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native');
    return rn?.Platform?.OS || 'web';
  } catch {
    return 'web';
  }
};

const expoDevHost = (): string | null => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Constants = require('expo-constants').default;
    const uri: string | undefined =
      Constants?.expoConfig?.hostUri || Constants?.experienceUrl || Constants?.linkingUri;
    if (!uri) return null;
    const cleaned = uri.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').split('/')[0] ?? '';
    const host = cleaned.split(':')[0]?.trim();
    if (!host || isLoopbackHost(host)) return null;
    return host;
  } catch {
    return null;
  }
};

/**
 * Same resolution rules as the student app: browsers use the active hostname,
 * native devices use the Expo bundler host, emulators use 10.0.2.2.
 */
export const getApiBaseUrl = (): string => {
  const port = 4100;
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  const os = platformOS();
  const isWeb = os === 'web';
  const isNative = os === 'ios' || os === 'android';

  if (isWeb && typeof window !== 'undefined' && window.location?.hostname) {
    if (envUrl) {
      try {
        const parsed = new URL(envUrl);
        if (parsed.protocol === 'https:' && !isLanHost(parsed.hostname)) {
          return envUrl.replace(/\/$/, '');
        }
      } catch {
        // ignore invalid URL
      }
    }
    return `http://${window.location.hostname}:${port}`;
  }

  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (!(isNative && isLoopbackHost(parsed.hostname))) {
        return envUrl.replace(/\/$/, '');
      }
    } catch {
      return envUrl.replace(/\/$/, '');
    }
  }

  if (isWeb) return `http://localhost:${port}`;

  const devHost = expoDevHost();
  if (devHost) return `http://${devHost}:${port}`;
  if (os === 'android') return `http://10.0.2.2:${port}`;
  return `http://localhost:${port}`;
};

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (isAxiosError(error)) {
    const data: unknown = error.response?.data;
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
      const record = data as Record<string, unknown>;
      if (typeof record.error === 'string' && record.error.trim()) return record.error;
      if (typeof record.message === 'string' && record.message.trim()) return record.message;
    }
    if (error.response?.status === 401) return 'Incorrect email or password. Please try again.';
    if (error.response?.status === 403) return 'You do not have permission to perform this action.';
    if (error.response?.status && error.response.status >= 500) {
      return 'A temporary server error occurred. Please try again shortly.';
    }
    if (!error.response) return 'Cannot reach the server. Check your internet connection.';
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export const api: AxiosInstance = create({
  baseURL: getApiBaseUrl(),
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

let inMemoryAccessToken: string | null = null;

export const setApiAccessToken = (token: string | null) => {
  inMemoryAccessToken = token;
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

api.interceptors.request.use(async (config) => {
  let token = inMemoryAccessToken;
  if (!token) {
    try {
      token = await AsyncStorage.getItem(ADMIN_TOKEN_KEY);
      if (token) inMemoryAccessToken = token;
    } catch {
      // ignore storage read failure
    }
  }
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: { resolve: (token: string) => void; reject: (err: unknown) => void }[] = [];
let onAuthCleared: (() => void) | null = null;
let onTokensRefreshed: ((tokens: AdminRefreshResponse) => void) | null = null;

export function setOnTokensRefreshed(handler: (tokens: AdminRefreshResponse) => void): void {
  onTokensRefreshed = handler;
}

export function setOnAuthCleared(handler: (() => void) | null): void {
  onAuthCleared = handler;
}

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token!);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const requestUrl = (originalRequest?.url || '').toLowerCase();
    const isAuthRoute =
      requestUrl.includes('/api/v1/admin/auth/login') ||
      requestUrl.includes('/api/v1/admin/auth/signup') ||
      requestUrl.includes('/api/v1/admin/auth/refresh');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await AsyncStorage.getItem(ADMIN_REFRESH_TOKEN_KEY);
        if (!refreshToken) throw new Error('No refresh token available');

        const refreshRes = await axios.post<AdminRefreshResponse>(
          `${getApiBaseUrl()}/api/v1/admin/auth/refresh`,
          { refreshToken },
          { timeout: 15000 }
        );

        await AsyncStorage.setItem(ADMIN_TOKEN_KEY, refreshRes.data.accessToken);
        await AsyncStorage.setItem(
          ADMIN_REFRESH_TOKEN_KEY,
          refreshRes.data.refreshToken
        );

        setApiAccessToken(refreshRes.data.accessToken);
        onTokensRefreshed?.(refreshRes.data);
        processQueue(null, refreshRes.data.accessToken);

        originalRequest.headers.Authorization = `Bearer ${refreshRes.data.accessToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        setApiAccessToken(null);
        await AsyncStorage.multiRemove([ADMIN_TOKEN_KEY, ADMIN_REFRESH_TOKEN_KEY, ADMIN_USER_KEY]);
        onAuthCleared?.();
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export const adminAuthApi = {
  signup: async (input: AdminSignupInput): Promise<AdminAuthResponse> => {
    const res = await api.post<AdminAuthResponse>('/api/v1/admin/auth/signup', input);
    return res.data;
  },
  login: async (input: AdminLoginInput): Promise<AdminAuthResponse> => {
    const res = await api.post<AdminAuthResponse>('/api/v1/admin/auth/login', input);
    return res.data;
  },
  me: async (): Promise<AdminMeResponse> => {
    const res = await api.get<AdminMeResponse>('/api/v1/admin/auth/me');
    return res.data;
  },
  refresh: async (refreshToken: string): Promise<AdminRefreshResponse> => {
    const res = await api.post<AdminRefreshResponse>('/api/v1/admin/auth/refresh', {
      refreshToken,
    });
    return res.data;
  },
  logout: async (refreshToken?: string): Promise<void> => {
    try {
      await api.post('/api/v1/admin/auth/logout', { refreshToken });
    } catch {
      // best effort
    }
  },
};

export const staffApi = {
  createStudent: async (input: CreateStudentInput): Promise<CreatedAccountResponse> => {
    const res = await api.post<CreatedAccountResponse>('/api/v1/admin/students', input);
    return res.data;
  },
  createTeacher: async (input: CreateTeacherInput): Promise<CreatedAccountResponse> => {
    const res = await api.post<CreatedAccountResponse>('/api/v1/admin/teachers', input);
    return res.data;
  },
  updateProfile: async (input: UpdateStaffProfileInput): Promise<UpdateStaffProfileResponse> => {
    const res = await api.patch<UpdateStaffProfileResponse>('/api/v1/admin/profile', input);
    return res.data;
  },
};

export type BulkImportUploadFile = {
  uri: string;
  name: string;
  type: string;
  size?: number;
  file?: File;
};

const appendBulkFile = (form: FormData, file: BulkImportUploadFile) => {
  if (file.file) {
    form.append('file', file.file, file.name);
  } else {
    form.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as unknown as Blob);
  }
};

export const bulkImportApi = {
  downloadTemplate: async (role: BulkImportRole, format: BulkImportFormat): Promise<Blob> => {
    const res = await api.get<Blob>('/api/v1/admin/bulk-import/template', {
      params: { role, format },
      responseType: 'blob',
    });
    return res.data;
  },
  preview: async (input: {
    role: BulkImportRole;
    defaultPassword?: string;
    file: BulkImportUploadFile;
  }): Promise<BulkImportPreviewResult> => {
    const form = new FormData();
    form.append('role', input.role);
    if (input.defaultPassword?.trim()) {
      form.append('defaultPassword', input.defaultPassword.trim());
    }
    appendBulkFile(form, input.file);
    const res = await api.post<BulkImportPreviewResult>(
      '/api/v1/admin/bulk-import/preview',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 }
    );
    return res.data;
  },
  commit: async (input: {
    role: BulkImportRole;
    mode: BulkImportMode;
    defaultPassword?: string;
    file: BulkImportUploadFile;
  }): Promise<BulkImportCommitResult> => {
    const form = new FormData();
    form.append('role', input.role);
    form.append('mode', input.mode);
    if (input.defaultPassword?.trim()) {
      form.append('defaultPassword', input.defaultPassword.trim());
    }
    appendBulkFile(form, input.file);
    const res = await api.post<BulkImportCommitResult>(
      '/api/v1/admin/bulk-import/commit',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 }
    );
    return res.data;
  },
};

export const announcementsApi = {
  list: async (): Promise<Announcement[]> => {
    const res = await api.get<Announcement[]>('/api/v1/admin/announcements');
    return res.data;
  },
  create: async (input: CreateAnnouncementInput): Promise<{ announcement: Announcement; notificationsSent: number }> => {
    const res = await api.post('/api/v1/admin/announcements', input);
    return res.data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/v1/admin/announcements/${id}`);
  },
};

export const resultsApi = {
  students: async (): Promise<ResultStudent[]> => {
    const res = await api.get<ResultStudent[]>('/api/v1/admin/results/students');
    return res.data;
  },
  subjects: async (classId?: string): Promise<ResultSubject[]> => {
    const res = await api.get<ResultSubject[]>('/api/v1/admin/results/subjects', {
      params: classId ? { classId } : undefined,
    });
    return res.data;
  },
  list: async (examTitle?: string): Promise<ExamResult[]> => {
    const res = await api.get<ExamResult[]>('/api/v1/admin/results', {
      params: examTitle ? { examTitle } : undefined,
    });
    return res.data;
  },
  create: async (input: CreateExamResultInput): Promise<{ result: ExamResult }> => {
    const res = await api.post('/api/v1/admin/results', input);
    return res.data;
  },
  publish: async (examTitle: string, classId?: string): Promise<{ success: boolean; publishedCount: number }> => {
    const res = await api.post('/api/v1/admin/results/publish', {
      examTitle,
      ...(classId ? { classId } : {}),
    });
    return res.data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/v1/admin/results/${id}`);
  },
};

export const doubtsApi = {
  list: async (status?: string): Promise<FacultyDoubt[]> => {
    const res = await api.get<FacultyDoubt[]>('/api/v1/faculty/doubts', {
      params: status ? { status } : undefined,
    });
    return res.data;
  },
  answer: async (id: string, answer: string, resolve = false): Promise<{ doubt: FacultyDoubt }> => {
    const res = await api.post(`/api/v1/faculty/doubts/${id}/answer`, { answer, resolve });
    return res.data;
  },
};

export const staffCurriculumApi = {
  classes: async (): Promise<ClassOption[]> => {
    const res = await api.get<ClassOption[]>('/api/v1/faculty/classes');
    return res.data;
  },
  subjects: async (classId: string): Promise<SubjectOption[]> => {
    const res = await api.get<SubjectOption[]>(
      `/api/v1/faculty/classes/${encodeURIComponent(classId)}/subjects`
    );
    return res.data;
  },
};

export type MaterialUploadFile = {
  uri: string;
  name: string;
  type: string;
  file?: File;
};

export const materialsApi = {
  list: async (params?: { classId?: string; subjectId?: string; search?: string }): Promise<StudyMaterial[]> => {
    const res = await api.get<StudyMaterial[]>('/api/v1/faculty/materials', {
      params: params && Object.keys(params).length ? params : undefined,
    });
    return res.data;
  },
  upload: async (input: {
    subjectId: string;
    title: string;
    description?: string;
    file: MaterialUploadFile;
  }): Promise<{ material: StudyMaterial }> => {
    const form = new FormData();
    form.append('subject_id', input.subjectId);
    form.append('title', input.title);
    if (input.description) form.append('description', input.description);
    if (input.file.file) {
      form.append('file', input.file.file);
    } else {
      form.append('file', {
        uri: input.file.uri,
        name: input.file.name,
        type: input.file.type,
      } as unknown as Blob);
    }
    const res = await api.post<{ material: StudyMaterial }>(
      '/api/v1/faculty/materials',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 }
    );
    return res.data;
  },
  update: async (
    id: string,
    input: { title?: string; description?: string; subjectId?: string; isActive?: boolean }
  ): Promise<{ material: StudyMaterial }> => {
    const res = await api.patch<{ material: StudyMaterial }>(
      `/api/v1/faculty/materials/${encodeURIComponent(id)}`,
      input
    );
    return res.data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/v1/faculty/materials/${encodeURIComponent(id)}`);
  },
};

export const tasksApi = {
  list: async (params?: { status?: string; classId?: string }): Promise<FacultyTask[]> => {
    const res = await api.get<FacultyTask[]>('/api/v1/faculty/tasks', {
      params: params && Object.keys(params).length ? params : undefined,
    });
    return res.data;
  },
  create: async (input: CreateTaskInput): Promise<{ task: FacultyTask; notificationsSent: number }> => {
    const res = await api.post('/api/v1/faculty/tasks', input);
    return res.data;
  },
  update: async (id: string, input: UpdateTaskInput): Promise<{ task: FacultyTask; notificationsSent: number }> => {
    const res = await api.patch(`/api/v1/faculty/tasks/${encodeURIComponent(id)}`, input);
    return res.data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/v1/faculty/tasks/${encodeURIComponent(id)}`);
  },
  submissions: async (id: string): Promise<TaskSubmissionsResponse> => {
    const res = await api.get<TaskSubmissionsResponse>(
      `/api/v1/faculty/tasks/${encodeURIComponent(id)}/submissions`
    );
    return res.data;
  },
  grade: async (
    taskId: string,
    submissionId: string,
    input: { score: number; feedback?: string }
  ): Promise<void> => {
    await api.patch(
      `/api/v1/faculty/tasks/${encodeURIComponent(taskId)}/submissions/${encodeURIComponent(submissionId)}`,
      input
    );
  },
};

export const attendanceApi = {
  getClasses: async (): Promise<AttendanceClassItem[]> => {
    const res = await api.get<AttendanceClassItem[]>('/api/v1/attendance/classes');
    return res.data;
  },
  getRoster: async (
    classId: string,
    date: string,
    section?: string
  ): Promise<AttendanceRosterResponse> => {
    const res = await api.get<AttendanceRosterResponse>('/api/v1/attendance/roster', {
      params: {
        classId,
        date,
        ...(section && section !== 'ALL' ? { section } : {}),
      },
    });
    return res.data;
  },
  markAttendance: async (input: MarkAttendanceInput): Promise<MarkAttendanceResponse> => {
    const res = await api.post<MarkAttendanceResponse>('/api/v1/attendance/mark', input);
    return res.data;
  },
};

export default api;
