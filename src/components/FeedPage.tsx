import React, { useState, useEffect } from 'react';
import type { PropellantResponseDto } from '../api/generated/PropellantApi';
import {
  resolveMediaUrl,
  DEFAULT_PROPELLANT_IMAGE,
  DEFAULT_EXHAUST_VIDEO,
} from '../api/apiClient';

interface FeedPageProps {
  propellant: PropellantResponseDto | null;
  position?: number;
  onNext: () => void;
  onRetry: () => void;
  onToggleLike?: (id: number, like: boolean) => void;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
  isLoading: boolean;
  error: string | null;
}

export const FeedPage: React.FC<FeedPageProps> = ({
  propellant,
  position,
  onNext,
  onRetry,
  onToggleLike,
  isAuthenticated,
  onRequireAuth,
  isLoading,
  error,
}) => {
  const defaultVideo = DEFAULT_EXHAUST_VIDEO;
  const defaultImage = DEFAULT_PROPELLANT_IMAGE;

  const rawVideo = propellant?.video_url ? resolveMediaUrl(propellant.video_url) : '';
  const rawImage = propellant?.image_url ? resolveMediaUrl(propellant.image_url) : defaultImage;

  const [videoSrc, setVideoSrc] = useState<string>(rawVideo || defaultVideo);
  const [videoFailed, setVideoFailed] = useState<boolean>(false);

  useEffect(() => {
    if (rawVideo && rawVideo.trim() !== '') {
      setVideoSrc(rawVideo);
      setVideoFailed(false);
    } else {
      setVideoSrc(defaultVideo);
      setVideoFailed(false);
    }
  }, [rawVideo]);

  const handleVideoError = () => {
    if (videoSrc !== defaultVideo) {
      setVideoSrc(defaultVideo);
    } else {
      setVideoFailed(true);
    }
  };

  const handleLikeClick = () => {
    if (!isAuthenticated) {
      if (onRequireAuth) onRequireAuth();
      return;
    }
    if (propellant && onToggleLike) {
      const nextLike = propellant.is_liked !== 1;
      onToggleLike(propellant.id, nextLike);
    }
  };

  if (!propellant) {
    return (
      <div className="feed-viewport" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {error ? (
          <div role="alert" className="catalog-notice">
            <span>{error}</span>
            <button type="button" className="catalog-retry" onClick={onRetry}>Повторить</button>
          </div>
        ) : (
          <p role="status" style={{ color: 'var(--text-muted)' }}>
            {isLoading ? 'Загрузка ленты…' : 'Нет доступных рабочих тел в ленте'}
          </p>
        )}
      </div>
    );
  }

  const isLiked = isAuthenticated && propellant.is_liked === 1;

  return (
    <div
      className="feed-viewport"
      style={{
        flex: 1,
        minHeight: 0,
        height: '100%',
        width: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: '#0b0d1e',
      }}
    >
      {!videoFailed ? (
        <video
          key={videoSrc}
          className="feed-bg-video"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          src={videoSrc}
          onError={handleVideoError}
        >
          <source src={videoSrc} type="video/mp4" />
          <source src={defaultVideo} type="video/mp4" />
        </video>
      ) : (
        <img
          src={rawImage}
          alt={propellant.name}
          className="feed-bg-video"
          style={{ objectFit: 'cover' }}
          onError={(e) => {
            (e.target as HTMLImageElement).src = defaultImage;
          }}
        />
      )}

      <div className="feed-scrim-overlay"></div>

      <div className="feed-system-tag">ЛЕНТА РАБОЧИХ ТЕЛ{position !== undefined && ` · № ${position}`}</div>
      {error && (
        <div className="catalog-notice feed-notice" role="alert">
          {error}
        </div>
      )}

      <div className="feed-actions-stack">
        <div className="feed-like-group">
          <button
            type="button"
            className="action-atom-btn"
            onClick={handleLikeClick}
            disabled={isLoading}
            style={{
              cursor: 'pointer',
              border: 'none',
              background: isLiked ? 'rgba(201, 49, 70, 0.35)' : 'rgba(21, 24, 55, 0.88)',
              transform: isLiked ? 'scale(1.08)' : 'scale(1)',
              transition: 'all 0.2s ease',
            }}
            title={
              isAuthenticated
                ? isLiked
                  ? 'Снять отметку "нравится"'
                  : 'Поставить отметку "нравится"'
                : 'Авторизуйтесь, чтобы ставить отметки'
            }
          >
            <svg
              className="action-atom-svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke={isLiked ? 'var(--accent-red)' : '#ffffff'}
              strokeWidth="1.8"
            >
              <circle cx="12" cy="12" r="2.5" fill={isLiked ? 'var(--accent-red)' : 'none'} />
              <circle cx="7.5" cy="7.5" r="3" />
              <circle cx="16.5" cy="7.5" r="3" />
              <circle cx="16.5" cy="16.5" r="3" />
              <circle cx="7.5" cy="16.5" r="3" />
            </svg>
          </button>
          <span className="action-like-counter" style={{ color: isLiked ? 'var(--accent-red)' : '#ffffff' }}>
            {propellant.likes_count ?? 0}
          </span>
        </div>

        {propellant.molar_mass !== null && (
          <div className="feed-action-pill">M = {propellant.molar_mass} г/моль</div>
        )}
        {propellant.specific_heat_ratio !== null && (
          <div className="feed-action-pill">&gamma; = {propellant.specific_heat_ratio}</div>
        )}

        <button
          type="button"
          onClick={onNext}
          disabled={isLoading}
          className="btn-next-feed"
          style={{ border: 'none', cursor: 'pointer' }}
        >
          Далее &gt;
        </button>
      </div>

      <div className="feed-info-card">
        <h1 className="feed-title">{propellant.name}</h1>

        {propellant.description && (
          <div className="desc-expandable-block">
            <details className="desc-details">
              <summary>
                <span className="desc-toggle-more">Подробнее &#9662;</span>
                <span className="desc-toggle-less">Свернуть &#9652;</span>
              </summary>
              <p className="desc-full-text">{propellant.description}</p>
            </details>
            <p className="desc-short-preview">{propellant.description}</p>
          </div>
        )}
      </div>
    </div>
  );
};
