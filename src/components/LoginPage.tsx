import React, { useState } from 'react';
import type { UserInfo } from '../services/authService';

interface LoginPageProps {
  isAuthenticated: boolean;
  user: UserInfo | null;
  onLogin: (username: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
  onClearError: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  isAuthenticated,
  user,
  onLogin,
  onLogout,
  isLoading,
  error,
  onClearError,
}) => {
  const [username, setUsername] = useState('test_engineer');
  const [password, setPassword] = useState('secret123');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();

    if (!username || !password) return;
    try {
      await onLogin(username, password);
    } catch {
      // error handled via Redux state
    }
  };

  // Simple Logout view when authenticated
  if (isAuthenticated && user) {
    return (
      <div className="page-content-scrollable" style={{ padding: '24px 16px' }}>
        <div className="screen-header-block">
          <h1 className="screen-title">Аккаунт</h1>
          <p className="screen-subtitle">Вы вошли как {user.username}</p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={onLogout}
          className="btn-filter-submit-block"
          style={{
            width: '100%',
            height: '40px',
            marginTop: '12px',
            fontSize: '14px',
            fontWeight: 700,
          }}
        >
          {isLoading ? 'Выход...' : 'Выйти'}
        </button>
      </div>
    );
  }

  // Guest view: simple Login Form only
  return (
    <div className="page-content-scrollable" style={{ padding: '24px 16px' }}>
      <div className="screen-header-block">
        <h1 className="screen-title">Вход</h1>
        <p className="screen-subtitle">Авторизация в системе</p>
      </div>

      {error && (
        <div
          style={{
            padding: '10px 14px',
            marginBottom: '16px',
            borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid #ef4444',
            color: '#fca5a5',
            fontSize: '0.85rem',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
            Логин *
          </label>
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={isLoading}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '8px',
              background: 'rgba(15, 23, 42, 0.7)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#ffffff',
              fontSize: '0.9rem',
              boxSizing: 'border-box',
            }}
          />
        </div>

        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
            Пароль *
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '8px',
              background: 'rgba(15, 23, 42, 0.7)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#ffffff',
              fontSize: '0.9rem',
              boxSizing: 'border-box',
            }}
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="btn-filter-submit-block"
          style={{
            width: '100%',
            height: '40px',
            padding: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            fontWeight: 700,
          }}
        >
          {isLoading ? 'Вход...' : 'Вход'}
        </button>
      </form>
    </div>
  );
};
