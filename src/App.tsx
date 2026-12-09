import { useEffect, useCallback } from 'react';
import { useStore } from 'react-redux';
import { Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from './store';
import type { RootState } from './store';
import {
  fetchPropellantsThunk,
  initializeFeed,
  fetchPropellantFeedThunk,
  fetchPropellantDraftThunk,
  createPropellantDraftThunk,
  publishPropellantThunk,
  deletePropellantThunk,
  toggleLikePropellantThunk,
} from './store/slices/propellantsSlice';
import {
  setMaxMolarMass,
  setSearchQuery,
  resetFilter,
} from './store/slices/filterSlice';
import type { FilterState } from './store/slices/filterSlice';
import {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
  logoutFailure,
  sessionExpired,
  clearAuthError,
} from './store/slices/authSlice';
import { authService } from './services/authService';
import type { PropellantResponseDto } from './api/generated/PropellantApi';
import { FeedPage } from './components/FeedPage';
import { CatalogPage } from './components/CatalogPage';
import { AddPropellantPage } from './components/AddPropellantPage';
import { LoginPage } from './components/LoginPage';
import { NavbarBottom } from './components/NavbarBottom';
import { LoadingOverlay } from './components/LoadingOverlay';
import './propellant-bwxt.css';

interface FeedRouteProps {
  propellant: PropellantResponseDto | null;
  position?: number;
  onNext: (direct: boolean) => void;
  onToggleLike: (id: number, like: boolean) => void;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  isLoading: boolean;
  error: string | null;
  onLoadById: (id?: number) => void;
}

function FeedRoute({
  propellant,
  position,
  onNext,
  onToggleLike,
  isAuthenticated,
  onRequireAuth,
  isLoading,
  error,
  onLoadById,
}: FeedRouteProps) {
  const { id } = useParams<{ id?: string }>();
  const { key } = useLocation();
  const numericId = id ? parseInt(id, 10) : undefined;
  const validId = numericId && !Number.isNaN(numericId) ? numericId : undefined;

  useEffect(() => {
    onLoadById(validId);
  }, [validId, key, onLoadById]);

  return (
    <FeedPage
      propellant={propellant}
      position={position}
      onNext={() => onNext(id !== undefined)}
      onRetry={() => onLoadById(validId)}
      onToggleLike={onToggleLike}
      isAuthenticated={isAuthenticated}
      onRequireAuth={onRequireAuth}
      isLoading={isLoading}
      error={error}
    />
  );
}

interface CatalogRouteProps {
  propellants: PropellantResponseDto[];
  filter: FilterState;
  onFilterChange: (newFilter: { maxMolarMass: number; searchQuery: string }) => void;
  onApplyFilter: () => void;
  onResetFilter: () => void;
  onSelectPropellant: (propellant: PropellantResponseDto) => void;
  onDeletePropellant: (id: number) => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  onEnter: () => void;
  page: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  error: string | null;
}

function CatalogRoute({ onEnter, ...props }: CatalogRouteProps) {
  const { key } = useLocation();

  useEffect(() => {
    onEnter();
  }, [key, onEnter]);

  return <CatalogPage {...props} />;
}

interface CreateRouteProps {
  isAuthenticated: boolean;
  draftItem: PropellantResponseDto | null;
  onCreateDraft: (payload: { name: string; imageFile?: File | null; videoFile?: File | null }) => Promise<any>;
  onPublishDraft: (payload: {
    id: number;
    name?: string;
    imageFile?: File | null;
    videoFile?: File | null;
    molarMass?: number;
    specificHeatRatio?: number;
    description?: string;
  }) => Promise<any>;
  onNavigateToLogin: () => void;
  isLoading: boolean;
  onEnterAuthenticated: () => void;
  error: string | null;
}

function CreateRoute({ onEnterAuthenticated, isAuthenticated, ...props }: CreateRouteProps) {
  const { key } = useLocation();

  useEffect(() => {
    if (isAuthenticated) {
      onEnterAuthenticated();
    }
  }, [key, isAuthenticated, onEnterAuthenticated]);

  return <AddPropellantPage {...props} isAuthenticated={isAuthenticated} />;
}

export function App() {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const navigate = useNavigate();

  const auth = useAppSelector((state) => state.auth);
  const filter = useAppSelector((state) => state.filter);
  const propellantsState = useAppSelector((state) => state.propellants);

  const {
    catalog, catalogParams, catalogTotal, catalogLimit, catalogRequestId, catalogError,
    feedItem, feedPosition, feedRequestId, draftItem, loading: propellantsLoading, error,
  } = propellantsState;
  const isLoading = auth.loading || propellantsLoading;

  useEffect(() => {
    void initializeFeed().catch(() => undefined);
  }, []);

  const handleEnterCatalog = useCallback(() => {
    dispatch(fetchPropellantsThunk(store.getState().propellants.catalogParams));
  }, [dispatch, store]);

  const handlePageChange = (page: number) => {
    dispatch(fetchPropellantsThunk({ ...catalogParams, page }));
  };

  const handleEnterCreate = useCallback(() => {
    dispatch(fetchPropellantDraftThunk());
  }, [dispatch]);

  const handleLoadFeedById = useCallback(
    (id?: number) => {
      dispatch(fetchPropellantFeedThunk(id ? { id } : {}));
    },
    [dispatch]
  );

  const handleFilterChange = (newFilter: { maxMolarMass: number; searchQuery: string }) => {
    dispatch(setMaxMolarMass(newFilter.maxMolarMass));
    dispatch(setSearchQuery(newFilter.searchQuery));
  };

  const handleApplyFilter = useCallback(() => {
    dispatch(
      fetchPropellantsThunk({
        page: 1,
        max_molar_mass: filter.maxMolarMass,
        query: filter.searchQuery,
      })
    );
  }, [dispatch, filter]);

  const handleResetFilter = () => {
    dispatch(resetFilter());
    dispatch(fetchPropellantsThunk({ page: 1, max_molar_mass: 64.0, query: '' }));
  };

  const handleNextFeed = (direct: boolean) => {
    if (direct) {
      navigate('/feed');
      return;
    }
    if (!store.getState().propellants.feedRequestId) {
      dispatch(fetchPropellantFeedThunk({ next: true, position: feedPosition }));
    }
  };

  const handleSelectPropellant = (propellant: PropellantResponseDto) => {
    navigate(`/feed/${propellant.id}`);
  };

  const handleToggleLike = (id: number, like: boolean) => {
    dispatch(toggleLikePropellantThunk({ id, like }))
      .unwrap()
      .catch((err: { status?: number; message?: string }) => {
        if (err?.status === 401) {
          dispatch(sessionExpired(err.message || 'Сессия истекла. Выполните вход повторно.'));
          navigate('/login');
        }
      });
  };

  const handleDeletePropellant = (id: number) => {
    if (!auth.isAuthenticated) return;
    dispatch(deletePropellantThunk(id)).then((result) => {
      if (!deletePropellantThunk.fulfilled.match(result)) return;
      const { catalog, catalogParams } = store.getState().propellants;
      const page = catalog.length === 0 ? Math.max(1, catalogParams.page - 1) : catalogParams.page;
      dispatch(fetchPropellantsThunk({ ...catalogParams, page }));
    });
  };

  const handleCreateDraft = async (payload: { name: string; imageFile?: File | null; videoFile?: File | null }) => {
    return dispatch(createPropellantDraftThunk(payload)).unwrap();
  };

  const handlePublishDraft = async (payload: {
    id: number;
    name?: string;
    imageFile?: File | null;
    videoFile?: File | null;
    molarMass?: number;
    specificHeatRatio?: number;
    description?: string;
  }) => {
    if (payload.imageFile || payload.videoFile) {
      await dispatch(
        createPropellantDraftThunk({
          name: payload.name || draftItem?.name || 'Новое рабочее тело',
          imageFile: payload.imageFile,
          videoFile: payload.videoFile,
        })
      ).unwrap();
    }

    const res = await dispatch(
      publishPropellantThunk({
        id: payload.id,
        data: {
          name: payload.name,
          molar_mass: payload.molarMass,
          specific_heat_ratio: payload.specificHeatRatio,
          description: payload.description,
        },
      })
    ).unwrap();
    return res;
  };

  const handleLogin = async (username: string, password: string) => {
    dispatch(loginStart());
    try {
      const data = await authService.login(username, password);
      dispatch(loginSuccess(data.user));
      navigate('/catalog');
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Ошибка авторизации';
      dispatch(loginFailure(msg));
      throw err;
    }
  };

  const handleLogout = async () => {
    dispatch(loginStart());
    try {
      await authService.logout();
    } catch (err: any) {
      if (err.response?.status !== 401) {
        dispatch(logoutFailure('Не удалось завершить сеанс. Повторите запрос.'));
        return;
      }
    }
    dispatch(logout());
    dispatch(resetFilter());
    navigate('/login');
  };

  const requireLogin = useCallback(() => {
    navigate('/login');
  }, [navigate]);

  const feedRouteElement = (
    <FeedRoute
      propellant={feedItem}
      onNext={handleNextFeed}
      onToggleLike={handleToggleLike}
      isAuthenticated={auth.isAuthenticated}
      onRequireAuth={requireLogin}
      position={feedPosition}
      isLoading={isLoading || !!feedRequestId || propellantsState.likePending}
      error={error}
      onLoadById={handleLoadFeedById}
    />
  );

  return (
    <div className="mobile-app-frame" style={{ position: 'relative' }}>
      <LoadingOverlay isLoading={isLoading} />

      <Routes>
        <Route path="/" element={<Navigate to="/catalog" replace />} />
        <Route path="/feed" element={feedRouteElement} />
        <Route path="/feed/:id" element={feedRouteElement} />
        <Route
          path="/catalog"
          element={
            <CatalogRoute
              propellants={catalog}
              filter={filter}
              onFilterChange={handleFilterChange}
              onApplyFilter={handleApplyFilter}
              onResetFilter={handleResetFilter}
              onSelectPropellant={handleSelectPropellant}
              onDeletePropellant={handleDeletePropellant}
              isAuthenticated={auth.isAuthenticated}
              isLoading={isLoading || !!catalogRequestId}
              page={catalogParams.page}
              total={catalogTotal}
              limit={catalogLimit}
              onPageChange={handlePageChange}
              error={catalogError}
              onEnter={handleEnterCatalog}
            />
          }
        />
        <Route
          path="/create"
          element={
            <CreateRoute
              isAuthenticated={auth.isAuthenticated}
              draftItem={draftItem}
              onCreateDraft={handleCreateDraft}
              onPublishDraft={handlePublishDraft}
              onNavigateToLogin={requireLogin}
              isLoading={isLoading}
              onEnterAuthenticated={handleEnterCreate}
              error={error}
            />
          }
        />
        <Route path="/add" element={<Navigate to="/create" replace />} />
        <Route
          path="/login"
          element={
            <LoginPage
              isAuthenticated={auth.isAuthenticated}
              user={auth.user}
              onLogin={handleLogin}
              onLogout={handleLogout}
              isLoading={isLoading}
              error={auth.error}
              onClearError={() => dispatch(clearAuthError())}
            />
          }
        />
        <Route path="/auth" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>

      <NavbarBottom
        isAuthenticated={auth.isAuthenticated}
        username={auth.user?.username}
      />
    </div>
  );
}

export default App;
