const TOKEN_KEY = 'verigram_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Token ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api${path}`, { ...options, headers });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  register: (payload: { username: string; password: string; email?: string; bio?: string }) =>
    request<{ otp_required?: boolean; email?: string; message?: string; token?: string; user?: any }>(
      '/auth/register/',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  verifyOtp: (payload: { email: string; otp: string }) =>
    request<{ token: string; user: any }>('/auth/verify-otp/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resendOtp: (payload: { email: string }) =>
    request<{ message: string }>('/auth/resend-otp/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { username: string; password: string }) =>
    request<{ token: string; user: any }>('/auth/login/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<any>('/auth/me/'),

  listUsers: (q = '') => request<any[]>(`/users/${q ? `?q=${encodeURIComponent(q)}` : ''}`),

  getUserProfile: (username: string) =>
    request<{ user: any; posts: any[] }>(`/users/${encodeURIComponent(username)}/`),

  toggleFollow: (username: string) =>
    request<{ is_following: boolean; followers_count: number }>(
      `/users/${encodeURIComponent(username)}/follow/`,
      { method: 'POST' },
    ),

  listPosts: (params: { feed?: string; filter?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.feed) qs.set('feed', params.feed);
    if (params.filter) qs.set('filter', params.filter);
    const query = qs.toString();
    return request<any[]>(`/posts/${query ? `?${query}` : ''}`);
  },

  createPost: (image: File, caption: string) => {
    const form = new FormData();
    form.append('image', image);
    form.append('caption', caption);
    return request<any>('/posts/', { method: 'POST', body: form });
  },

  deletePost: (postId: number) =>
    request<void>(`/posts/${postId}/`, { method: 'DELETE' }),

  toggleLike: (postId: number) =>
    request<{ is_liked: boolean; likes_count: number }>(`/posts/${postId}/like/`, {
      method: 'POST',
    }),

  addComment: (postId: number, text: string) =>
    request<any>(`/posts/${postId}/comments/`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  deleteComment: (commentId: number) =>
    request<void>(`/comments/${commentId}/`, { method: 'DELETE' }),

  reverifyPost: (postId: number) =>
    request<any>(`/posts/${postId}/reverify/`, { method: 'POST' }),

  getDeepGuardConfig: () => request<{ config: any; stats: any }>('/deepguard/config/'),

  saveDeepGuardConfig: (payload: { api_url: string; api_key?: string; is_enabled: boolean }) =>
    request<{ config: any; message: string }>('/deepguard/config/', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  testDeepGuard: (payload: { api_url: string; api_key: string }) =>
    request<{ reachable: boolean; key_format_valid: boolean; message: string }>('/deepguard/test/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  rescanUnverified: () =>
    request<{ scanned: number; flagged: number }>('/deepguard/rescan-unverified/', {
      method: 'POST',
    }),
};

