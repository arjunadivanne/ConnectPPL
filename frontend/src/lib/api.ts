import type { CallLog, Conversation, Message, Profile } from '../types';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:8001';

export interface AuthResponse {
  access_token: string;
  token_type: string;
  profile: Profile;
}

async function request<T>(
  path: string,
  token: string | null,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = data.detail;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  signup: (email: string, password: string, displayName: string, username: string) =>
    request<AuthResponse>('/api/auth/signup', null, {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        display_name: displayName,
        username,
      }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', null, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: (token: string) => request<Profile>('/api/me', token),

  updateMe: (
    token: string,
    body: Partial<Pick<Profile, 'display_name' | 'username' | 'bio' | 'avatar_url'>>
  ) =>
    request<Profile>('/api/me', token, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  searchUsers: (token: string, q: string) =>
    request<Profile[]>(`/api/users?q=${encodeURIComponent(q)}`, token),

  listConversations: (token: string) =>
    request<Conversation[]>('/api/conversations', token),

  createDirectConversation: (token: string, peerUserId: string) =>
    request<Conversation>('/api/conversations/direct', token, {
      method: 'POST',
      body: JSON.stringify({ peer_user_id: peerUserId }),
    }),

  createGroupConversation: (token: string, title: string, memberIds: string[]) =>
    request<Conversation>('/api/conversations/group', token, {
      method: 'POST',
      body: JSON.stringify({ title, member_ids: memberIds }),
    }),

  markConversationRead: (token: string, conversationId: string) =>
    request<{ ok: boolean }>(`/api/conversations/${conversationId}/read`, token, {
      method: 'POST',
    }),

  listMessages: (token: string, conversationId: string, before?: string) => {
    const qs = before ? `?before=${encodeURIComponent(before)}` : '';
    return request<Message[]>(`/api/conversations/${conversationId}/messages${qs}`, token);
  },

  sendMessage: (
    token: string,
    conversationId: string,
    content: string,
    replyToId?: string | null
  ) =>
    request<Message>(`/api/conversations/${conversationId}/messages`, token, {
      method: 'POST',
      body: JSON.stringify({ content, reply_to_id: replyToId || null }),
    }),

  deleteMessage: (token: string, messageId: string) =>
    request<{ ok: boolean; message_id: string; deleted_at: string }>(
      `/api/messages/${messageId}`,
      token,
      { method: 'DELETE' }
    ),

  listCalls: (token: string) => request<CallLog[]>('/api/calls', token),
};
