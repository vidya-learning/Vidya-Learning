import apiClient from './apiClient';

export interface ExamResultSubject {
  id: string;
  subjectId: string | null;
  subjectName: string | null;
  examTitle: string;
  examDate: string;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  remarks: string;
}

export interface ExamResultGroup {
  examTitle: string;
  examDate: string;
  publishedAt: string | null;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  subjects: ExamResultSubject[];
}

export interface ResultsResponse {
  summary: {
    examCount: number;
    marksObtained: number;
    maxMarks: number;
    percentage: number;
    grade: string;
  };
  exams: ExamResultGroup[];
}

export const resultsService = {
  async getMyResults(): Promise<ResultsResponse> {
    const res = await apiClient.get<ResultsResponse>('/api/v1/results');
    return res.data;
  },
};
