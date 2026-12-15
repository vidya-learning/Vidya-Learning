import { apiClient } from './apiClient';

export async function getMyResults() {
  const res = await apiClient.get('/api/v1/results');
  return res.data;
}
