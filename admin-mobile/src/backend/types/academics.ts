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

export type ClassOption = {
  id: string;
  grade: number;
  title: string;
};

export type SubjectOption = {
  id: string;
  name: string;
};

export type StudyMaterial = {
  id: string;
  title: string;
  description: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  classId: string;
  grade: number;
  className: string;
  subjectId: string;
  subjectName: string;
  isShared: boolean;
  viewUrl: string;
  downloadUrl: string;
};

export type TaskKind = 'activity' | 'quiz' | 'test';
export type TaskStatus = 'draft' | 'published' | 'archived';

export type FacultyTask = {
  id: string;
  title: string;
  description: string;
  kind: TaskKind;
  classId: string;
  className: string;
  subjectId: string | null;
  subjectName: string | null;
  dueAt: string;
  status: TaskStatus;
  createdAt: string;
  submittedCount: number;
  gradedCount: number;
  studentCount: number;
};

export type CreateTaskInput = {
  title: string;
  description?: string;
  classId: string;
  subjectId?: string;
  kind?: TaskKind;
  dueAt: string;
  status?: 'draft' | 'published';
};

export type UpdateTaskInput = {
  title?: string;
  description?: string;
  classId?: string;
  subjectId?: string;
  kind?: TaskKind;
  dueAt?: string;
  status?: TaskStatus;
};

export type TaskSubmission = {
  studentId: string;
  studentName: string;
  studentEmail: string;
  submissionId: string | null;
  status: 'pending' | 'submitted' | 'late' | 'graded';
  note: string;
  submittedAt: string | null;
  score: number | null;
  feedback: string;
};

export type TaskSubmissionsResponse = {
  task: {
    id: string;
    title: string;
    description: string;
    kind: TaskKind;
    classId: string;
    subjectId: string | null;
    dueAt: string;
    status: TaskStatus;
  };
  students: TaskSubmission[];
};
