import apiClient from './apiClient';

export type AttendanceDayStatus = 'present' | 'half_day' | 'absent';

export interface AttendanceRecord {
  date: string;
  morning: boolean | null;
  afternoon: boolean | null;
  status: AttendanceDayStatus;
  score: number;
}

export interface AttendanceSummary {
  totalDays: number;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  attendanceUnits: number;
  attendancePercent: number;
  currentStreak: number;
  bestStreak: number;
}

export interface MyAttendanceResponse {
  month: string | null;
  startDate: string;
  endDate: string;
  summary: AttendanceSummary;
  records: AttendanceRecord[];
}

export const attendanceService = {
  async getMyAttendance(month?: string): Promise<MyAttendanceResponse> {
    const res = await apiClient.get<MyAttendanceResponse>('/api/v1/attendance/me', {
      params: month ? { month } : undefined,
    });
    return res.data;
  },
};
