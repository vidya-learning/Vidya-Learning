import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getApiClient,
  getAuthApi,
  memoryStorage,
  resetClientInstances,
  setStorageProvider,
} from '../src/services/authService';
import type { SiblingsResponse, SwitchSiblingResponse } from '../src/types/auth';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('Sibling Switcher AuthApi client', () => {
  beforeEach(() => {
    resetClientInstances();
    setStorageProvider(memoryStorage);
    getApiClient().setAccessToken('jwt-stu-1');
  });

  it('fetches linked siblings, links a new child, and switches active child', async () => {
    const calls: string[] = [];

    globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
      const path = url.toString().replace('http://localhost:4000', '');
      calls.push(`${init?.method ?? 'GET'} ${path}`);

      if (path === '/api/v1/auth/siblings') {
        const res: SiblingsResponse = {
          activeStudentId: 'stu-1',
          parentPhone: '9848000001',
          siblings: [
            {
              id: 'stu-1',
              email: 'student@vidya.test',
              name: 'Demo Student',
              grade: '8',
              section: 'A',
              isOnboarded: true,
              isCurrent: true,
            },
            {
              id: 'stu-2',
              email: 'diya.student@vidya.test',
              name: 'Diya Student',
              grade: '6',
              section: 'A',
              isOnboarded: true,
              isCurrent: false,
            },
          ],
        };
        return json(res);
      }

      if (path === '/api/v1/auth/switch-sibling') {
        const body = JSON.parse(init?.body as string);
        assert.deepStrictEqual(body, { studentId: 'stu-2' });
        const res: SwitchSiblingResponse = {
          accessToken: 'jwt-stu-2',
          refreshToken: 'refresh-stu-2',
          user: { id: 'stu-2', email: 'diya.student@vidya.test' },
          isOnboarded: true,
          siblings: [],
        };
        return json(res);
      }

      if (path === '/api/v1/auth/link-sibling') {
        const res: SwitchSiblingResponse = {
          accessToken: 'jwt-stu-3',
          refreshToken: 'refresh-stu-3',
          user: { id: 'stu-3', email: 'arjun.patel@vidya.test' },
          isOnboarded: true,
          siblings: [],
        };
        return json(res);
      }

      return json({ error: 'Not found' }, 404);
    };

    const api = getAuthApi();
    const list = await api.siblings();
    assert.strictEqual(list.siblings.length, 2);

    const switched = await api.switchSibling({ studentId: 'stu-2' });
    assert.strictEqual(switched.user.id, 'stu-2');

    const linked = await api.linkSibling({
      email: 'arjun.patel@vidya.test',
      password: 'StudentDemo1!',
    });
    assert.strictEqual(linked.user.email, 'arjun.patel@vidya.test');

    assert.deepStrictEqual(calls, [
      'GET /api/v1/auth/siblings',
      'POST /api/v1/auth/switch-sibling',
      'POST /api/v1/auth/link-sibling',
    ]);
  });
});
