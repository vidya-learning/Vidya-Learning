import { apiClient } from './apiClient';

export async function getMyAttendance(month) {
  const res = await apiClient.get('/api/v1/attendance/me', {
    params: month ? { month } : undefined,
  });
  return res.data;
}
