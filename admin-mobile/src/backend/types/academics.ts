export type AnnouncementCategory =
  | 'general'
  | 'exam'
  | 'holiday'
  | 'fees'
  | 'attendance'
  | 'result';

export type AnnouncementAudience = 'all' | 'students' | 'faculty';

export type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  category: AnnouncementCategory;
  classId: string | null;
  className: string | null;
  pinned: boolean;
  createdAt: string;
  authorName: string | null;
  recipientCount?: number;
};

export type CreateAnnouncementInput = {
  title: string;
  body: string;
  audience?: AnnouncementAudience;
  category?: AnnouncementCategory;
  classId?: string;
  pinned?: boolean;
};

export type ResultStudent = {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  section: string | null;
  classId: string | null;
};

export type ResultSubject = {
  id: string;
  name: string;
  classId: string;
};

export type ExamResult = {
  id: string;
  studentId: string;
  studentName: string | null;
  studentEmail: string | null;
  classId: string | null;
  className: string | null;
  subjectId: string | null;
  subjectName: string | null;
  examTitle: string;
  examDate: string;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  remarks: string;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
};

export type CreateExamResultInput = {
  studentId: string;
  subjectId?: string;
  classId?: string;
  examTitle: string;
  examDate: string;
  marksObtained: number;
  maxMarks?: number;
  remarks?: string;
  publish?: boolean;
};

export type FacultyDoubt = {
  id: string;
  question: string;
  details: string;
  status: 'open' | 'escalated' | 'answered' | 'resolved';
  photoUrl: string | null;
  classId: string | null;
  subjectId: string | null;
  chapterId: string | null;
  sectionId: string | null;
  teacherNote: string;
  escalatedAt: string | null;
  answeredAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  studentName?: string;
  studentEmail?: string;
  subjectName?: string;
};
