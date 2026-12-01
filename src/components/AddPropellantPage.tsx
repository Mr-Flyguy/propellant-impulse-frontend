import React, { useState, useEffect } from 'react';
import type { PropellantResponseDto } from '../api/generated/PropellantApi';
import { resolveMediaUrl, DEFAULT_PROPELLANT_IMAGE } from '../api/apiClient';

interface AddPropellantPageProps {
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
}

export const AddPropellantPage: React.FC<AddPropellantPageProps> = ({
  isAuthenticated,
  draftItem,
  onCreateDraft,
  onPublishDraft,
  onNavigateToLogin,
  isLoading,
}) => {
  const defaultImage = DEFAULT_PROPELLANT_IMAGE;

  // Form state shared across New / Draft statuses
  const [name, setName] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState<number>(0);

  // Draft thermodynamic parameters
  const [molarMass, setMolarMass] = useState<string>('2.016');
  const [specificHeatRatio, setSpecificHeatRatio] = useState<string>('1.41');
  const [description, setDescription] = useState<string>('');

  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sync form fields when draftItem loads or clears
  useEffect(() => {
    if (draftItem) {
      setName(draftItem.name || '');
      setMolarMass(draftItem.molar_mass !== null && draftItem.molar_mass !== undefined ? String(draftItem.molar_mass) : '16.04');
      setSpecificHeatRatio(
        draftItem.specific_heat_ratio !== null && draftItem.specific_heat_ratio !== undefined
          ? String(draftItem.specific_heat_ratio)
          : '1.32'
      );
      setDescription(draftItem.description || draftItem.short_description || '');
      setImageFile(null);
      setVideoFile(null);
      setFileInputKey((k) => k + 1);
    } else {
      setName('');
      setMolarMass('2.016');
      setSpecificHeatRatio('1.41');
      setDescription('');
      setImageFile(null);
      setVideoFile(null);
      setFileInputKey((k) => k + 1);
    }
  }, [draftItem]);

  // Create and clean up local preview URL when user selects a new image file
  useEffect(() => {
    if (!imageFile) {
      setImagePreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(imageFile);
    setImagePreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [imageFile]);

  if (!isAuthenticated) {
    return (
      <div className="page-content-scrollable" style={{ padding: '24px 16px' }}>
        <div className="screen-header-block">
          <h1 className="screen-title">Добавление рабочего тела</h1>
          <p className="screen-subtitle">Мастер создания компонентов</p>
        </div>

        <div
          style={{
            marginTop: '32px',
            padding: '24px',
            background: 'rgba(30, 41, 59, 0.7)',
            borderRadius: '12px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🔒</div>
          <h2 style={{ fontSize: '1.2rem', color: '#f8fafc', marginBottom: '8px' }}>
            Требуется авторизация
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '20px' }}>
            Создание черновиков и публикация рабочих тел доступны только авторизованным специалистам.
          </p>
          <button
            type="button"
            onClick={onNavigateToLogin}
            className="btn-filter-submit-block"
            style={{ width: 'auto', padding: '10px 24px', display: 'inline-flex' }}
          >
            Войти в систему
          </button>
        </div>
      </div>
    );
  }

  const isDraft = Boolean(draftItem);
  const currentDisplayedImage =
    imagePreviewUrl ||
    (isDraft && draftItem?.image_url ? resolveMediaUrl(draftItem.image_url) : defaultImage);

  const handleCreateDraftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setStatusMessage({ type: 'error', text: 'Укажите наименование рабочего тела' });
      return;
    }
    setStatusMessage(null);
    try {
      await onCreateDraft({ name: name.trim(), imageFile, videoFile });
      setStatusMessage({ type: 'success', text: 'Черновик создан. Заполните характеристики и нажмите «Опубликовать».' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Ошибка при сохранении черновика' });
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftItem) {
      setStatusMessage({ type: 'error', text: 'Черновик не найден' });
      return;
    }
    if (!name.trim()) {
      setStatusMessage({ type: 'error', text: 'Укажите наименование рабочего тела' });
      return;
    }
    setStatusMessage(null);
    try {
      await onPublishDraft({
        id: draftItem.id,
        name: name.trim(),
        imageFile,
        videoFile,
        molarMass: parseFloat(molarMass.replace(',', '.')) || undefined,
        specificHeatRatio: parseFloat(specificHeatRatio.replace(',', '.')) || undefined,
        description: description.trim() || undefined,
      });
      setStatusMessage({ type: 'success', text: `Рабочее тело «${name.trim()}» успешно опубликовано в каталоге!` });
      setName('');
      setImageFile(null);
      setVideoFile(null);
      setDescription('');
      setFileInputKey((k) => k + 1);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Ошибка публикации' });
    }
  };

  return (
    <div className="page-content-scrollable" style={{ padding: '20px 16px 85px 16px' }}>
      <div className="screen-header-block">
        <div className="screen-title-row">
          <h1 className="screen-title">{isDraft ? 'Черновик тела' : 'Новое рабочее тело'}</h1>
          <span className="badge-draft-pill">{isDraft ? 'ЧЕРНОВИК' : 'НОВЫЙ'}</span>
        </div>
        <p className="screen-subtitle">
          {isDraft
            ? 'Отредактируйте характеристики или медиафайлы и нажмите «Опубликовать».'
            : 'Укажите название и прикрепите медиафайлы для создания черновика.'}
        </p>
      </div>

      {statusMessage && (
        <div
          style={{
            padding: '10px 14px',
            marginBottom: '16px',
            borderRadius: '8px',
            background: statusMessage.type === 'success' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
            border: `1px solid ${statusMessage.type === 'success' ? '#22c55e' : '#ef4444'}`,
            color: statusMessage.type === 'success' ? '#86efac' : '#fca5a5',
            fontSize: '0.85rem',
          }}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Media Preview Card - displayed in BOTH statuses ("новый" and "черновик") */}
      <div className="media-preview-card" style={{ marginBottom: '16px' }}>
        <img
          src={currentDisplayedImage}
          alt={name || draftItem?.name || 'Превью рабочего тела'}
          className="media-preview-thumb"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = defaultImage;
          }}
        />
        <div className="media-preview-meta">
          <div className="media-preview-name">
            {name.trim() || draftItem?.name || 'Новое рабочее тело'}
          </div>
          <div className="media-preview-specs">
            {imageFile
              ? `Новое фото: ${imageFile.name}`
              : isDraft
              ? 'Текущее изображение черновика'
              : 'Изображение по умолчанию'}
            {videoFile ? ` • Новое видео: ${videoFile.name}` : ''}
          </div>
        </div>
      </div>

      {!isDraft ? (
        <form onSubmit={handleCreateDraftSubmit} key={`new-form-${fileInputKey}`}>
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
              Схема или фотография
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              disabled={isLoading}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'rgba(15, 23, 42, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#94a3b8',
                fontSize: '0.85rem',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
              Видеозапись истечения струи
            </label>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
              disabled={isLoading}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'rgba(15, 23, 42, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#94a3b8',
                fontSize: '0.85rem',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ marginBottom: '24px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
              Наименование рабочего тела *
            </label>
            <input
              type="text"
              required
              placeholder="Например: Метан или Жидкий водород"
              value={name}
              onChange={(e) => setName(e.target.value)}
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
              height: '42px',
              padding: '0 16px',
              fontSize: '0.95rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box',
              lineHeight: 1,
            }}
          >
            {isLoading ? 'Сохранение черновика...' : 'Далее'}
          </button>
        </form>
      ) : (
        <form onSubmit={handlePublishSubmit} key={`draft-form-${fileInputKey}`}>
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
              Заменить фотографию
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              disabled={isLoading}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'rgba(15, 23, 42, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#94a3b8',
                fontSize: '0.85rem',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
              Заменить видеозапись
            </label>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
              disabled={isLoading}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'rgba(15, 23, 42, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#94a3b8',
                fontSize: '0.85rem',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
              Наименование рабочего тела *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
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

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
              Молярная масса (г/моль) *
            </label>
            <input
              type="number"
              step="0.001"
              required
              value={molarMass}
              onChange={(e) => setMolarMass(e.target.value)}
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

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '6px' }}>
              Показатель адиабаты (&gamma;) *
            </label>
            <input
              type="number"
              step="0.01"
              required
              value={specificHeatRatio}
              onChange={(e) => setSpecificHeatRatio(e.target.value)}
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
              Термодинамическое описание свойств
            </label>
            <textarea
              rows={4}
              placeholder="Опишите физические свойства, температуру диссоциации и специфику нагрева в реакторе..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isLoading}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '8px',
                background: 'rgba(15, 23, 42, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#ffffff',
                fontSize: '0.85rem',
                resize: 'vertical',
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
              height: '42px',
              padding: '0 16px',
              margin: 0,
              fontSize: '0.95rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box',
              lineHeight: 1,
            }}
          >
            {isLoading ? 'Публикация...' : 'Опубликовать'}
          </button>
        </form>
      )}
    </div>
  );
};
