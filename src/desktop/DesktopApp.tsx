
import { useEffect, useRef, useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Provider, useStore } from 'react-redux';
import { CatalogPage } from '../components/CatalogPage';
import { catalogImage, getCard, getPage, showCatalogImage, type Card, type Filters } from './api';
import {
  desktopStore, rankCards, remember, type DesktopState, type SearchResponse,
} from './visual-search';

const DEFAULT_FILTERS: Filters = { searchQuery: '', maxMolarMass: 64 };
type CatalogState = Awaited<ReturnType<typeof getPage>>;
type CatalogSettings = {
  draft: Filters;
  applied: Filters;
  page: number;
  results: Card[] | null;
};

const INITIAL_SETTINGS: CatalogSettings = {
  draft: DEFAULT_FILTERS, applied: DEFAULT_FILTERS, page: 1, results: null,
};

function readError(error: unknown) {
  return error instanceof Error ? error.message : 'Не удалось загрузить данные';
}

function Catalog({ settings, save }: {
  settings: CatalogSettings;
  save: Dispatch<SetStateAction<CatalogSettings>>;
}) {
  const redux = useStore<DesktopState>();
  const { applied, draft, page, results } = settings;
  const [data, setData] = useState<CatalogState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState('');
  const [progress, setProgress] = useState('');
  const [revision, retry] = useState(0);
  const [working, setWorking] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const request = useRef<AbortController | null>(null);
  const ranked = results !== null;

  useEffect(() => {
    const controller = new AbortController();
    getPage(applied, page, controller.signal).then(setData).catch((cause) => {
      if (!controller.signal.aborted) setError(readError(cause));
    });
    return () => controller.abort();
  }, [applied, page, revision]);

  useEffect(() => () => {
    request.current?.abort();
    worker.current?.terminate();
    worker.current = null;
  }, []);

  function reload() {
    setError(null);
    setData(null);
    retry((value) => value + 1);
  }

  function apply(next: Filters) {
    if (working) return;
    setImageError('');
    reload();
    save({ draft: next, applied: next, page: 1, results: null });
  }

  function selectImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void searchImage(file);
  }

  async function searchImage(file: File) {
    setImageError('');
    setWorking(true);
    setProgress('Сопоставление изображения…');
    const controller = new AbortController();
    request.current = controller;
    try {
      const cards = data?.data ?? [];
      const captions = cards.flatMap(({ id, short_description_en }) =>
        short_description_en ? [{ id, description: short_description_en }] : [],
      );
      let matches: Card[] = [];
      if (captions.length) {
        const vectors = redux.getState().vectors;
        const descriptions = new Set<string>();
        for (const { description } of captions) {
          if (!Object.hasOwn(vectors, description)) descriptions.add(description);
        }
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
          engine.postMessage({ file, descriptions: [...descriptions] });
        });
        if (controller.signal.aborted) return;
        redux.dispatch(remember(encoded.texts));
        const cardsById = new Map(cards.map((card) => [card.id, card]));
        matches = rankCards(captions, encoded.image, redux.getState().vectors)
          .flatMap(({ id }) => cardsById.get(id) ?? []);
      }
      if (!controller.signal.aborted) {
        setError(null);
        save((previous) => ({ ...previous, results: matches }));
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

  const imageSearch = <>
    <div className="d-flex align-items-center flex-wrap gap-2 mt-2">
      <button type="button" className="catalog-retry" disabled={working || data === null}
        onClick={() => imageInput.current?.click()}>
        Поиск по изображению
      </button>
      <input ref={imageInput} type="file" accept="image/*" hidden onChange={selectImage} />
      {progress && <span role="status">{progress}</span>}
    </div>
    {imageError && <p className="catalog-notice mb-0" role="alert">{imageError}</p>}
  </>;

  return <CatalogPage
    propellants={results ?? data?.data ?? []}
    filter={draft}
    onFilterChange={(next) => save((previous) => ({ ...previous, draft: next }))}
    onApplyFilter={() => apply(draft)}
    onResetFilter={() => apply(DEFAULT_FILTERS)}
    isAuthenticated={false}
    isLoading={working || (data === null && error === null)}
    page={page}
    total={data?.total ?? 0}
    limit={data?.limit ?? 24}
    onPageChange={(nextPage) => {
      reload();
      setImageError('');
      save((previous) => ({ ...previous, page: nextPage, results: null }));
    }}
    error={error}
    imageUrl={catalogImage}
    detailsPath={(id) => '/catalog/' + id}
    filterContent={imageSearch}
    emptyMessage={ranked ? 'Похожих карточек не найдено.' : undefined}
  />;
}

function Details() {
  const { id } = useParams();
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

  return <div className="page-content-scrollable page-catalog">
    <div className="screen-header-block">
      <Link to="/catalog" className="catalog-retry">К каталогу</Link>
      {card && <h1 className="screen-title">{card.name}</h1>}
    </div>
    {error && <div role="alert" className="catalog-notice">
      <span>{error}</span>
      <button className="catalog-retry" onClick={() => {
        setError('');
        retry((value) => value + 1);
      }}>Повторить</button>
    </div>}
    {!card && !error && <p role="status">Загрузка карточки…</p>}
    {card && <article className="propellant-grid-card">
      <div className="card-image-box">
        <img className="propellant-card-img" src={catalogImage(card.image_url)}
          onError={showCatalogImage} alt={card.name} />
      </div>
      <div className="card-meta-content">
        {card.description && <p>{card.description}</p>}
        <dl>
          <dt>Молярная масса</dt><dd>{card.molar_mass === null ? '—' : card.molar_mass + ' г/моль'}</dd>
          <dt>Показатель адиабаты</dt><dd>{card.specific_heat_ratio ?? '—'}</dd>
        </dl>
      </div>
    </article>}
  </div>;
}

export default function DesktopApp() {
  const [settings, save] = useState(INITIAL_SETTINGS);
  return <Provider store={desktopStore}>
    <main className="mobile-app-frame">
      <Routes>
        <Route path="/catalog" element={<Catalog settings={settings} save={save} />} />
        <Route path="/catalog/:id" element={<Details />} />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
    </main>
  </Provider>;
}
