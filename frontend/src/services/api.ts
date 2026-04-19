import { BoardState, Card, AgentJob } from '../types';

const BASE = '/api/v1';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    let errorBody: { error?: string; message?: string } = {};
    try {
      errorBody = await res.json();
    } catch {
      // ignore
    }
    const err = new Error(errorBody.message ?? errorBody.error ?? `Request failed: ${res.status}`);
    (err as Error & { status: number; body: unknown }).status = res.status;
    (err as Error & { status: number; body: unknown }).body = errorBody;
    throw err;
  }

  // 204 No Content
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  getBoard(): Promise<BoardState> {
    return request<BoardState>('/board');
  },

  createCard(title: string, description?: string): Promise<Card> {
    return request<Card>('/cards', {
      method: 'POST',
      body: JSON.stringify({ title, description }),
    });
  },

  updateCard(id: string, updates: { title?: string; description?: string }): Promise<Card> {
    return request<Card>(`/cards/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  deleteCard(id: string): Promise<void> {
    return request<void>(`/cards/${id}`, { method: 'DELETE' });
  },

  moveCard(id: string, column_id: string, position: number): Promise<Card> {
    return request<Card>(`/cards/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ column_id, position }),
    });
  },

  getJobs(cardId: string): Promise<{ jobs: AgentJob[] }> {
    return request<{ jobs: AgentJob[] }>(`/cards/${cardId}/jobs`);
  },
};
