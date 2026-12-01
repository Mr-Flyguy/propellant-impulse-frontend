import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';

interface NavbarBottomProps {
  feedId?: number;
  isAuthenticated: boolean;
  username?: string | null;
}

export const NavbarBottom: React.FC<NavbarBottomProps> = ({
  feedId,
  isAuthenticated,
  username,
}) => {
  const location = useLocation();
  const isFeedActive = location.pathname === '/feed' || location.pathname.startsWith('/feed/');
  const feedTarget = `/feed/${feedId || 1}`;

  return (
    <nav className="bottom-tab-bar" style={{ zIndex: 100 }} aria-label="Основная навигация">
      {/* 1. Лента */}
      <NavLink
        to={feedTarget}
        className={() => `tab-nav-item ${isFeedActive ? 'active' : ''}`}
        title="Лента рекомендаций рабочих тел"
      >
        {isFeedActive && <div className="tab-active-indicator"></div>}
        <svg className="tab-nav-svg" viewBox="0 0 24 24">
          <path d="M12 2c-3.5 4-6 7.5-6 11a6 6 0 0 0 12 0c0-3.5-2.5-7-6-11z" />
          <path d="M12 18a2.5 2.5 0 0 1-2.5-2.5c0-1.5 1.5-2.5 2.5-4 1 1.5 2.5 2.5 2.5 4a2.5 2.5 0 0 1-2.5 2.5z" />
        </svg>
        <span>ЛЕНТА</span>
      </NavLink>

      {/* 2. Добавить (доступно всем, но если гость — подсказка авторизоваться) */}
      <NavLink
        to="/create"
        className={({ isActive }) => `tab-nav-item ${isActive ? 'active' : ''}`}
        title={isAuthenticated ? 'Мастер добавления рабочего тела' : 'Требуется авторизация для добавления'}
      >
        {({ isActive }) => (
          <>
            {isActive && <div className="tab-active-indicator"></div>}
            <svg className="tab-nav-svg" viewBox="0 0 24 24">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>ДОБАВИТЬ</span>
          </>
        )}
      </NavLink>

      {/* 3. Плитка / Каталог */}
      <NavLink
        to="/catalog"
        className={({ isActive }) => `tab-nav-item ${isActive ? 'active' : ''}`}
        title="Каталог опубликованных рабочих тел"
      >
        {({ isActive }) => (
          <>
            {isActive && <div className="tab-active-indicator"></div>}
            <svg className="tab-nav-svg" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="12" y1="3" x2="12" y2="21" />
            </svg>
            <span>ПЛИТКА</span>
          </>
        )}
      </NavLink>

      {/* 4. Вход / Выход */}
      <NavLink
        to="/login"
        className={({ isActive }) => `tab-nav-item ${isActive ? 'active' : ''}`}
        title={isAuthenticated ? `Авторизован: ${username || 'Инженер'}` : 'Вход в систему'}
      >
        {({ isActive }) => (
          <>
            {isActive && <div className="tab-active-indicator"></div>}
            {isAuthenticated ? (
              <>
                <svg className="tab-nav-svg" viewBox="0 0 24 24">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span style={{ fontWeight: 600 }}>ВЫХОД</span>
              </>
            ) : (
              <>
                <svg className="tab-nav-svg" viewBox="0 0 24 24">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
                <span>ВХОД</span>
              </>
            )}
          </>
        )}
      </NavLink>
    </nav>
  );
};
