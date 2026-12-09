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

export const authService = {
  async login(username: string, password: string): Promise<LoginResponse> {
    const { data } = await axios.post<LoginResponse>('/api/auth/login', { username, password });
    if (!data?.user || !data.sessionId) throw new Error('Сервер не подтвердил вход');
    return data;
  },

  async logout(): Promise<void> {
    await axios.post('/api/auth/logout');
  },

  async getMe(): Promise<UserInfo> {
    const response = await axios.get<UserInfo>(
      '/api/auth/me',
      { withCredentials: true, timeout: 5000 }
    );
    return response.data;
  },
};
