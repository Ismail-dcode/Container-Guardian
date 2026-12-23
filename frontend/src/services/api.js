const API_BASE = '/api/v1';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.detail) {
        detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(detail, response.status);
  }

  return response.json();
}

export const api = {
  // Health
  health: () => request('/health'),

  // Auth
  me: () => request('/auth/me'),
  login: (username, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () =>
    request('/auth/logout', {
      method: 'POST',
    }),

  // Monitoring
  overview: (hours = 1) => request(`/overview?hours=${encodeURIComponent(hours)}`),
  containers: ({ status = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (status && status !== 'all') params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString();
    return request(`/containers${qs ? `?${qs}` : ''}`);
  },
  containerDetail: (id) => request(`/containers/${encodeURIComponent(id)}`),
  containerStats: (id, hours = 1) =>
    request(`/containers/${encodeURIComponent(id)}/stats?hours=${encodeURIComponent(hours)}`),
  containerLogs: (id, { tail = 200, search = '', level = '' } = {}) => {
    const params = new URLSearchParams();
    params.set('tail', String(tail));
    if (search) params.set('search', search);
    if (level && level !== 'ALL') params.set('level', level);
    return request(`/containers/${encodeURIComponent(id)}/logs?${params.toString()}`);
  },
  host: () => request('/host'),
  history: (hours = 6) => request(`/metrics/history?hours=${encodeURIComponent(hours)}`),
  systemInfo: () => request('/system/info'),
};
