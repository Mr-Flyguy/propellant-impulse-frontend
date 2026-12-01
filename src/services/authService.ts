import axios from 'axios';

export interface UserInfo {
  id: number;
  username: string;
  email: string;
  role: string;
  created_at?: string;
}

export interface LoginResponse {
  message: string;
  user: UserInfo;
  sessionId: string;
}

// Checks if the backend is absent or unreachable (GitHub Pages static hosting / offline PWA)
export function isBackendUnavailableError(err: any): boolean {
  if (!err?.response) return true;
  const status = err.response.status;
  return status === 404 || status === 405 || status === 502 || status === 503 || status === 504;
}

// Direct Axios requests for authentication (manual Redux dispatch without thunk/codegen)
export const authService = {
  async login(username: string, password: string): Promise<LoginResponse> {
    try {
      const response = await axios.post<LoginResponse>(
        '/api/auth/login',
        { username, password },
        { withCredentials: true, timeout: 2500 }
      );
      return response.data;
    } catch (err: any) {
      if (isBackendUnavailableError(err) && username.trim() && password.trim()) {
        const cleanName = username.trim();
        return {
          message: 'Mock login success',
          user: {
            id: 1,
            username: cleanName,
            email: `${cleanName}@propellant.local`,
            role: 'engineer',
          },
          sessionId: 'mock-session',
        };
      }
      throw err;
    }
  },

  async logout(): Promise<void> {
    try {
      await axios.post(
        '/api/auth/logout',
        {},
        { withCredentials: true, timeout: 2500 }
      );
    } catch (err: any) {
      if (!isBackendUnavailableError(err)) {
        throw err;
      }
    }
  },

  async getMe(): Promise<UserInfo> {
    const response = await axios.get<UserInfo>(
      '/api/auth/me',
      { withCredentials: true, timeout: 2500 }
    );
    return response.data;
  },
};
