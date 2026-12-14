export type AttendanceSession = 'morning' | 'afternoon';
export type AttendanceDayStatus = 'present' | 'half_day' | 'absent';

export interface AttendanceClassItem {
  id: string;
  grade: number;
  title: string;
  subtitle: string;
  studentCount: number;
}

export interface AttendanceRosterStudent {
  studentId: string;
  name: string;
  email: string;
  rollNumber: string | null;
  section: string | null;
  schoolName: string | null;
  morning: boolean | null;
  afternoon: boolean | null;
  status: AttendanceDayStatus | null;
  score: number | null;
}

export interface AttendanceRosterResponse {
  classId: string;
  classTitle: string;
  date: string;
  students: AttendanceRosterStudent[];
}

export interface MarkAttendanceInput {
  classId: string;
  date: string;
  session: AttendanceSession;
  entries: { studentId: string; present: boolean }[];
}

export interface MarkAttendanceResponse {
  success: boolean;
  classId: string;
  date: string;
  session: AttendanceSession;
  updatedCount: number;
  students: AttendanceRosterStudent[];
}
