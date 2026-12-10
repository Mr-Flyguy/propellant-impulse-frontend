import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Provider, useStore } from 'react-redux';
import {
  catalogImage, getCard, getGroups, getPage, showCatalogImage,
  type Card, type Filters, type SearchGroup,
} from './api';
import {
  desktopStore, rankGroups, remember, type DesktopState, type SearchResponse,
} from './visual-search';
import './desktop.css';

const DEFAULT_FILTERS: Filters = { query: '', maxMass: 64 };
const MAX_IMAGE_SIZE = 12 * 1024 * 1024;
type Result = SearchGroup & { card: Card };
type CatalogState = Awaited<ReturnType<typeof getPage>>;
type Search = { name: string; results: Result[] };
type CatalogSettings = {
  draft: Filters;
  applied: Filters;
  page: number;
  search: Search | null;
};

const INITIAL_SETTINGS: CatalogSettings = {
  draft: DEFAULT_FILTERS, applied: DEFAULT_FILTERS, page: 1, search: null,
};

function readError(error: unknown) {
  return error instanceof Error ? error.message : 'Не удалось загрузить данные';
}

function Notice({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return <div className="desktop-notice" role="alert">
    <span>{error}</span>
    {onRetry && <button className="desktop-button" onClick={onRetry}>Повторить</button>}
  </div>;
}

function Catalog({ settings, save }: {
  settings: CatalogSettings;
  save: React.Dispatch<React.SetStateAction<CatalogSettings>>;
}) {
  const redux = useStore<DesktopState>();
  const [params, setParams] = useSearchParams();
  const group = params.get('group');
  const { applied, draft, page, search } = settings;
  const [data, setData] = useState<CatalogState | null>(null);
  const [error, setError] = useState('');
  const [imageError, setImageError] = useState('');
  const [progress, setProgress] = useState('');
  const [revision, retry] = useState(0);
  const [working, setWorking] = useState(false);
  const worker = useRef<Worker | null>(null);
  const request = useRef<AbortController | null>(null);
  const ranked = search !== null && group === null;

  useEffect(() => {
    if (ranked) return;
    const controller = new AbortController();
    getPage(applied, page, group, controller.signal).then(setData).catch((cause) => {
      if (!controller.signal.aborted) setError(readError(cause));
    });
    return () => controller.abort();
  }, [applied, group, page, ranked, revision]);

  useEffect(() => () => {
    request.current?.abort();
    worker.current?.terminate();
    worker.current = null;
  }, []);

  function reload() {
    setError('');
    setData(null);
    retry((value) => value + 1);
  }

  function apply(next: Filters) {
    setParams({});
    setImageError('');
    reload();
    save({ draft: next, applied: next, page: 1, search: null });
  }

  function openGroup(description: string) {
    reload();
    save((previous) => ({ ...previous, page: 1 }));
    setParams({ group: description });
  }

  async function searchImage(file: File) {
    setImageError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_IMAGE_SIZE) {
      setImageError('Выберите файл JPEG, PNG или WebP размером до 12 МБ.');
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setWorking(true);
    setProgress('Загрузка описаний каталога…');
    try {
      const groups = await getGroups(draft, controller.signal);
      let results: Result[] = [];
      if (groups.length) {
        const vectors = redux.getState().vectors;
        const descriptions = groups.map(({ description }) => description)
          .filter((description) => !Object.hasOwn(vectors, description));
        worker.current ??= new Worker(new URL('./visual-search.worker.ts', import.meta.url), { type: 'module' });
        const engine = worker.current;
        const encoded = await new Promise<Extract<SearchResponse, { type: 'complete' }>>((resolve, reject) => {
          engine.onerror = () => {
            engine.terminate();
            worker.current = null;
            reject(new Error('Не удалось запустить поиск. Повторите запрос.'));
          };
          engine.onmessage = ({ data }: MessageEvent<SearchResponse>) => {
            if (data.type === 'progress') setProgress(data.status);
            if (data.type === 'error') reject(new Error(data.message));
            if (data.type === 'complete') resolve(data);
          };
          engine.postMessage({ file, descriptions });
        });
        if (controller.signal.aborted) return;
        redux.dispatch(remember(encoded.texts));
        results = await Promise.all(rankGroups(groups, encoded.image, redux.getState().vectors)
          .map(async (item) => ({
            ...item, card: await getCard(item.representative_id, controller.signal),
          })));
      }
      if (!controller.signal.aborted) {
        setParams({});
        setError('');
        save({ draft, applied: draft, page: 1, search: { name: file.name, results } });
      }
    } catch (cause) {
      if (!controller.signal.aborted) setImageError(readError(cause));
    } finally {
      if (!controller.signal.aborted) {
        setWorking(false);
        setProgress('');
      }
    }
  }

  const total = ranked ? search.results.length : data?.total;
  const pages = Math.ceil((data?.total ?? 0) / (data?.limit ?? 24));
  const rows = ranked
    ? search.results.map((result) => ({ card: result.card, group: result }))
    : (data?.data ?? []).map((card) => ({ card, group: undefined }));

  return <>
    <h1>Рабочие тела</h1>
    <form className="desktop-filters" onSubmit={(event) => {
      event.preventDefault();
      if (!working) apply(draft);
    }}>
      <label>Название
        <input value={draft.query} onChange={(event) => save((previous) => ({
          ...previous, draft: { ...previous.draft, query: event.target.value },
        }))} />
      </label>
      <label>Молярная масса до {draft.maxMass.toFixed(1)} г/моль
        <input type="range" min="1" max="150" step="0.5" value={draft.maxMass}
          onChange={(event) => save((previous) => ({
            ...previous, draft: { ...previous.draft, maxMass: Number(event.target.value) },
          }))} />
      </label>
      <button className="desktop-button primary" disabled={working}>Применить фильтр</button>
    </form>
    <div className="desktop-image-search">
      <label className="desktop-button">
        Поиск по изображению
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={working}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void searchImage(file);
          }} />
      </label>
      {(search || group) && <button className="desktop-button" disabled={working}
        onClick={() => {
          if (group && search) {
            setParams({});
            save((state) => ({ ...state, page: 1 }));
          } else {
            apply(applied);
          }
        }}>
        {group && search ? 'К результатам поиска' : 'Очистить поиск'}
      </button>}
      {progress && <span role="status">{progress}</span>}
      {!progress && ranked && <span>Изображение: {search.name}</span>}
    </div>

    {imageError && <Notice error={imageError} />}
    {error && <Notice error={error} onRetry={reload} />}
    {total === undefined && !error && <p role="status">Загрузка каталога…</p>}
    {total !== undefined && <p className="desktop-count">{ranked ? 'Найдено групп' : 'Найдено записей'}: {total.toLocaleString('ru-RU')}</p>}
    {total === 0 && <p>{ranked ? 'Похожих карточек не найдено.' : 'Записей по этим условиям нет.'}</p>}

    <div className="desktop-grid">
      {rows.map(({ card, group: match }) => <article className="desktop-card" key={card.id}>
        <Link to={`/catalog/${card.id}`} state={{ from: group ? `/catalog?${params}` : '/catalog' }}>
          <img src={catalogImage(card.image_url)} onError={showCatalogImage} alt={card.name} loading="lazy" />
          <h2>{card.name}</h2>
          <p>{card.molar_mass === null ? 'Масса не указана' : `M: ${card.molar_mass} г/моль`}</p>
          <span>Подробнее</span>
        </Link>
        {match && match.count > 1 && <button className="desktop-button" onClick={() => openGroup(match.description)}>
          Все записи группы ({match.count.toLocaleString('ru-RU')})
        </button>}
      </article>)}
    </div>
    {!ranked && pages > 1 && <nav className="desktop-pages" aria-label="Страницы каталога">
      <button className="desktop-button" disabled={page <= 1} onClick={() => {
        reload();
        save((previous) => ({ ...previous, page: page - 1 }));
      }}>Назад</button>
      <span>{page} / {pages}</span>
      <button className="desktop-button" disabled={page >= pages} onClick={() => {
        reload();
        save((previous) => ({ ...previous, page: page + 1 }));
      }}>Далее</button>
    </nav>}
  </>;
}

function Details() {
  const { id } = useParams();
  const { state } = useLocation();
  const back = (state as { from?: string } | null)?.from ?? '/catalog';
  const [card, setCard] = useState<Card | null>(null);
  const [error, setError] = useState('');
  const [revision, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getCard(Number(id), controller.signal).then(setCard).catch((cause) => {
      if (!controller.signal.aborted) setError(readError(cause));
    });
    return () => controller.abort();
  }, [id, revision]);

  return <>
    <Link className="desktop-back" to={back}>← К каталогу</Link>
    {error && <Notice error={error} onRetry={() => {
      setError('');
      retry((value) => value + 1);
    }} />}
    {!card && !error && <p role="status">Загрузка карточки…</p>}
    {card && <article className="desktop-details">
      <img src={catalogImage(card.image_url)} onError={showCatalogImage} alt={card.name} />
      <div>
        <h1>{card.name}</h1>
        {card.description && <p>{card.description}</p>}
        <dl>
          <dt>Молярная масса</dt><dd>{card.molar_mass === null ? '—' : `${card.molar_mass} г/моль`}</dd>
          <dt>Показатель адиабаты</dt><dd>{card.specific_heat_ratio ?? '—'}</dd>
        </dl>
      </div>
    </article>}
  </>;
}

export default function DesktopApp() {
  const [settings, save] = useState(INITIAL_SETTINGS);
  return <Provider store={desktopStore}>
    <main className="desktop-shell">
      <Routes>
        <Route path="/catalog" element={<Catalog settings={settings} save={save} />} />
        <Route path="/catalog/:id" element={<Details />} />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
    </main>
  </Provider>;
}
