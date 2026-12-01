import { useEffect, useCallback, useRef } from 'react';
import { Routes, Route, Navigate, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from './store';
import {
  fetchPropellantsThunk,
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
import {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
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
  feedInitialized: boolean;
  onNext: () => void;
  onToggleLike: (id: number, like: boolean) => void;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  isLoading: boolean;
  onLoadById: (id?: number) => void;
}

function FeedRoute({
  propellant,
  feedInitialized,
  onNext,
  onToggleLike,
  isAuthenticated,
  onRequireAuth,
  isLoading,
  onLoadById,
}: FeedRouteProps) {
  const { id } = useParams<{ id?: string }>();
  const numericId = id ? parseInt(id, 10) : undefined;
  const validId = numericId && !Number.isNaN(numericId) ? numericId : undefined;
  const latestPropellantIdRef = useRef<number | undefined>(propellant?.id);
  latestPropellantIdRef.current = propellant?.id;

  useEffect(() => {
    if (!feedInitialized) {
      onLoadById(validId);
      return;
    }
    if (validId !== undefined) {
      if (latestPropellantIdRef.current !== validId) {
        onLoadById(validId);
      }
    } else if (latestPropellantIdRef.current === undefined) {
      onLoadById(undefined);
    }
  }, [validId, feedInitialized, onLoadById]);

  return (
    <FeedPage
      propellant={propellant}
      onNext={onNext}
      onToggleLike={onToggleLike}
      isAuthenticated={isAuthenticated}
      onRequireAuth={onRequireAuth}
      isLoading={isLoading}
    />
  );
}

export function App() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const initializedRef = useRef(false);

  // Redux Selectors
  const auth = useAppSelector((state) => state.auth);
  const filter = useAppSelector((state) => state.filter);
  const propellantsState = useAppSelector((state) => state.propellants);

  const { catalog, feedItem, feedInitialized, draftItem, loading: propellantsLoading, isMockMode } = propellantsState;
  const isLoading = auth.loading || propellantsLoading;

  // Initial load of catalog and feed
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    dispatch(
      fetchPropellantsThunk({
        max_molar_mass: filter.maxMolarMass,
        query: filter.searchQuery,
      })
    );

    if (!location.pathname.startsWith('/feed')) {
      dispatch(fetchPropellantFeedThunk({}));
    }
    // Notice: on F5 / initial load, auth state remains guest in Redux,
    // demonstrating that session cookie is stored separately in browser Application storage.
  }, [dispatch, filter.maxMolarMass, filter.searchQuery, location.pathname]);

  const handleLoadFeedById = useCallback(
    (id?: number) => {
      dispatch(fetchPropellantFeedThunk(id ? { id } : {}));
    },
    [dispatch]
  );

  // Filter handlers (Redux Toolkit)
  const handleFilterChange = (newFilter: { maxMolarMass: number; searchQuery: string }) => {
    dispatch(setMaxMolarMass(newFilter.maxMolarMass));
    dispatch(setSearchQuery(newFilter.searchQuery));
  };

  const handleApplyFilter = useCallback(() => {
    dispatch(
      fetchPropellantsThunk({
        max_molar_mass: filter.maxMolarMass,
        query: filter.searchQuery,
      })
    );
  }, [dispatch, filter]);

  const handleResetFilter = () => {
    dispatch(resetFilter());
    dispatch(fetchPropellantsThunk({ max_molar_mass: 64.0, query: '' }));
  };

  // Feed handlers
  const handleNextFeed = () => {
    dispatch(fetchPropellantFeedThunk({ id: feedItem?.id, next: true }))
      .unwrap()
      .then((res) => {
        navigate(`/feed/${res.data.id}`);
      });
  };

  const handleSelectPropellant = (propellant: PropellantResponseDto) => {
    navigate(`/feed/${propellant.id}`);
  };

  const handleToggleLike = (id: number, like: boolean) => {
    dispatch(toggleLikePropellantThunk({ id, like }));
  };

  const handleDeletePropellant = (id: number) => {
    if (!auth.isAuthenticated) return;
    dispatch(deletePropellantThunk(id));
  };

  // Creation wizard handlers (Thunks with Axios)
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
    // After publishing, refresh catalog
    dispatch(
      fetchPropellantsThunk({
        max_molar_mass: filter.maxMolarMass,
        query: filter.searchQuery,
      })
    );
    return res;
  };

  // Auth handlers (Direct Axios without thunk/codegen)
  const handleLogin = async (username: string, password: string) => {
    dispatch(loginStart());
    try {
      const data = await authService.login(username, password);
      dispatch(loginSuccess(data.user));
      // Refresh draft, catalog and feed with creator/liked flags for user
      dispatch(fetchPropellantDraftThunk());
      dispatch(
        fetchPropellantsThunk({
          max_molar_mass: filter.maxMolarMass,
          query: filter.searchQuery,
        })
      );
      dispatch(fetchPropellantFeedThunk({ id: feedItem?.id }));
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
    } catch (err) {
      console.warn('Logout request failed on server:', err);
    } finally {
      dispatch(logout());
      dispatch(resetFilter()); // Filter is reset on logout as required
      dispatch(fetchPropellantsThunk({ max_molar_mass: 64.0, query: '' }));
      dispatch(fetchPropellantFeedThunk({ id: feedItem?.id }));
      navigate('/login');
    }
  };

  const requireLogin = useCallback(() => {
    navigate('/login');
  }, [navigate]);

  const feedRouteElement = (
    <FeedRoute
      propellant={feedItem}
      feedInitialized={feedInitialized}
      onNext={handleNextFeed}
      onToggleLike={handleToggleLike}
      isAuthenticated={auth.isAuthenticated}
      onRequireAuth={requireLogin}
      isLoading={isLoading}
      onLoadById={handleLoadFeedById}
    />
  );

  return (
    <div className="mobile-app-frame" style={{ position: 'relative' }}>
      {/* Universal Loading Overlay blocking interactions */}
      <LoadingOverlay isLoading={isLoading} />

      <Routes>
        <Route path="/" element={<Navigate to="/catalog" replace />} />
        <Route path="/feed" element={feedRouteElement} />
        <Route path="/feed/:id" element={feedRouteElement} />
        <Route
          path="/catalog"
          element={
            <CatalogPage
              propellants={catalog}
              filter={filter}
              onFilterChange={handleFilterChange}
              onApplyFilter={handleApplyFilter}
              onResetFilter={handleResetFilter}
              onSelectPropellant={handleSelectPropellant}
              onDeletePropellant={handleDeletePropellant}
              isAuthenticated={auth.isAuthenticated}
              isLoading={isLoading}
              isMockMode={isMockMode}
            />
          }
        />
        <Route
          path="/create"
          element={
            <AddPropellantPage
              isAuthenticated={auth.isAuthenticated}
              draftItem={draftItem}
              onCreateDraft={handleCreateDraft}
              onPublishDraft={handlePublishDraft}
              onNavigateToLogin={requireLogin}
              isLoading={isLoading}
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
        feedId={feedItem?.id}
        isAuthenticated={auth.isAuthenticated}
        username={auth.user?.username}
      />
    </div>
  );
}

export default App;
