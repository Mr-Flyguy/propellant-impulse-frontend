import React from 'react';
import { Link } from 'react-router-dom';
import { Pagination } from 'react-bootstrap';
import type { PropellantResponseDto } from '../api/generated/PropellantApi';
import type { FilterState } from '../store/slices/filterSlice';
import { resolveMediaUrl, DEFAULT_PROPELLANT_IMAGE } from '../api/apiClient';

interface CatalogPageProps {
  propellants: PropellantResponseDto[];
  filter: FilterState;
  onFilterChange: (newFilter: { maxMolarMass: number; searchQuery: string }) => void;
  onApplyFilter: () => void;
  onResetFilter: () => void;
  onSelectPropellant?: (propellant: PropellantResponseDto) => void;
  onDeletePropellant?: (id: number) => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  page: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  error: string | null;
  imageUrl?: (url?: string | null) => string;
  detailsPath?: (id: number) => string;
  filterContent?: React.ReactNode;
  emptyMessage?: string;
  imageResultCount?: number;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  propellants,
  filter,
  onFilterChange,
  onApplyFilter,
  onResetFilter,
  onSelectPropellant,
  onDeletePropellant,
  isAuthenticated,
  isLoading,
  page,
  total,
  limit,
  onPageChange,
  error,
  imageUrl,
  detailsPath,
  filterContent,
  emptyMessage = 'Рабочие тела по заданному критерию не найдены',
  imageResultCount,
}) => {
  const defaultImage = DEFAULT_PROPELLANT_IMAGE;
  const totalPages = Math.ceil(total / limit);
  const pagination = (totalPages > 1 || imageResultCount !== undefined) && (
    <div className="catalog-pagination">
      {imageResultCount === undefined
        ? <span>Найдено: {total.toLocaleString('ru-RU')}</span>
        : <span role="status">Найдено по фото: {imageResultCount}</span>}
      {totalPages > 1 && <nav aria-label="Страницы каталога">
        <Pagination size="sm" className="mb-0">
          <Pagination.First aria-label="Первая страница" disabled={isLoading || page <= 1} onClick={() => onPageChange(1)} />
          <Pagination.Prev aria-label="Предыдущая страница" disabled={isLoading || page <= 1} onClick={() => onPageChange(page - 1)} />
          <Pagination.Item active>{page} / {totalPages}</Pagination.Item>
          <Pagination.Next aria-label="Следующая страница" disabled={isLoading || page >= totalPages} onClick={() => onPageChange(page + 1)} />
          <Pagination.Last aria-label="Последняя страница" disabled={isLoading || page >= totalPages} onClick={() => onPageChange(totalPages)} />
        </Pagination>
      </nav>}
    </div>
  );

  const handleDelete = (id: number, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Вы действительно хотите удалить рабочее тело "${name}"?`)) {
      if (onDeletePropellant) {
        onDeletePropellant(id);
      }
    }
  };

  return (
    <div className="page-content-scrollable page-catalog">
      <div className="screen-header-block">
        <h1 className="screen-title">Рабочие тела ЯРД</h1>
        <p className="screen-subtitle">Каталог и характеристики компонентов</p>
      </div>

      <div className="catalog-filter-bar">
        <form
          className="filter-form-slider"
          onSubmit={(e) => {
            e.preventDefault();
            onApplyFilter();
          }}
        >
          <div style={{ marginBottom: '10px' }}>
            <input
              type="text"
              placeholder="Поиск по наименованию..."
              value={filter.searchQuery}
              onChange={(e) =>
                onFilterChange({
                  ...filter,
                  searchQuery: e.target.value,
                })
              }
              style={{
                width: '100%',
                height: '38px',
                padding: '0 12px',
                borderRadius: '6px',
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#ffffff',
                fontSize: '0.85rem',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div className="slider-meta-row">
            <span className="slider-range-label">Макс. молярная масса:</span>
            <span className="slider-current-value" id="sliderValDisplay">
              {Number(filter.maxMolarMass).toFixed(1)} г/моль
            </span>
          </div>

          <div className="slider-input-container">
            <input
              type="range"
              min="1.00"
              max="150.00"
              step="0.5"
              name="max_molar_mass"
              value={filter.maxMolarMass}
              onChange={(e) =>
                onFilterChange({
                  ...filter,
                  maxMolarMass: parseFloat(e.target.value) || 64.0,
                })
              }
              className="filter-range-slider"
              id="molarMassSlider"
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '6px', alignItems: 'center' }}>
            <button
              type="submit"
              disabled={isLoading}
              className="btn-filter-submit-block"
              style={{ flex: 1, height: '38px', padding: '0 18px', whiteSpace: 'nowrap' }}
            >
              Применить фильтр
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={onResetFilter}
              style={{
                height: '38px',
                padding: '0 14px',
                borderRadius: '6px',
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#cbd5e1',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              Сброс
            </button>
          </div>
        </form>
        {filterContent}
      </div>

      {error && (
        <div role="alert" className="catalog-notice">
          <span>{error}</span>
          <button type="button" className="catalog-retry" onClick={() => onPageChange(page)}>
            Повторить
          </button>
        </div>
      )}
      {pagination}

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
          Синхронизация каталога...
        </div>
      ) : error ? null : propellants.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
          {emptyMessage}
        </div>
      ) : (
        <div className="catalog-cards-grid">
          {propellants.map((propellant) => {
            const isCreator = isAuthenticated && propellant.is_creator === 1;
            const imgSrc = imageUrl?.(propellant.image_url) ??
              (propellant.image_url ? resolveMediaUrl(propellant.image_url) : defaultImage);

            const content = (
              <>
              {isCreator && (
                <button
                  type="button"
                  onClick={(e) => handleDelete(propellant.id, propellant.name, e)}
                  title="Удалить запись (вы автор)"
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    zIndex: 10,
                    background: 'rgba(239, 68, 68, 0.9)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '50%',
                    width: '28px',
                    height: '28px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                </button>
              )}

              <div className="card-image-box">
                <img
                  src={imgSrc}
                  alt={propellant.name}
                  className="propellant-card-img"
                  loading="lazy"
                  onError={(e) => {
                    const fallback = imageUrl?.() ?? defaultImage;
                    if (e.currentTarget.getAttribute('src') !== fallback) e.currentTarget.src = fallback;
                  }}
                />
              </div>

              <div className="card-meta-content">
                <div className="card-propellant-title">{propellant.name}</div>

                <div className="card-bottom-row">
                  <span className="card-molar-mass">
                    M: {propellant.molar_mass !== null ? propellant.molar_mass : '—'}
                  </span>
                  <span className="card-gamma">
                    &gamma;: {propellant.specific_heat_ratio !== null ? propellant.specific_heat_ratio : '—'}
                  </span>
                  {detailsPath ? <span className="card-molar-mass">Подробнее</span> : <span className="card-likes-count">
                    <span
                      className="card-heart-icon"
                      style={{ color: propellant.is_liked === 1 ? 'var(--accent-red)' : undefined }}
                    >
                      &hearts;
                    </span>{' '}
                    {propellant.likes_count ?? 0}
                  </span>}
                </div>
              </div>
              </>
            );

            return (
              <div key={propellant.id} className="propellant-card-wrapper">
                {detailsPath ? (
                  <Link className="propellant-grid-card text-decoration-none" to={detailsPath(propellant.id)}>
                    {content}
                  </Link>
                ) : (
                  <div
                    className="propellant-grid-card"
                    onClick={() => onSelectPropellant?.(propellant)}
                    style={{ cursor: 'pointer', position: 'relative' }}
                    title="Нажмите для перехода в ленту"
                  >
                    {content}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
