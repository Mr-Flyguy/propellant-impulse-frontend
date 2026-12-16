
import { useEffect, useRef, useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Provider, useStore } from 'react-redux';
import { CatalogPage } from '../components/CatalogPage';
import { FeedCardInfo, FeedCardParameters } from '../components/FeedCardContent';
import { NavbarBottom } from '../components/NavbarBottom';
import { DEFAULT_EXHAUST_VIDEO } from '../api/apiClient';
import { catalogImage, catalogVideo, getCard, getFeed, getPage, type Card, type Filters } from './api';
import {
  desktopStore, MAX_SEARCH_THRESHOLD, MIN_SEARCH_THRESHOLD, rankCards, remember,
  SEARCH_LIMIT, SEARCH_THRESHOLD, type DesktopState, type SearchResponse,
} from './visual-search';

const DEFAULT_FILTERS: Filters = { searchQuery: '', maxMolarMass: 64 };
type CatalogState = Awaited<ReturnType<typeof getPage>>;
type CatalogSettings = {
  draft: Filters;
  applied: Filters;
  page: number;
  results: { card: Card; score: number }[] | null;
  photo: File | null;
  threshold: number;
  topK: number;
};

const INITIAL_SETTINGS: CatalogSettings = {
  draft: DEFAULT_FILTERS, applied: DEFAULT_FILTERS, page: 1, results: null,
  photo: null, threshold: SEARCH_THRESHOLD, topK: SEARCH_LIMIT,
};

function readError(error: unknown) {
  return error instanceof Error ? error.message : 'Не удалось загрузить данные';
}

function Catalog({ settings, save }: {
  settings: CatalogSettings;
  save: Dispatch<SetStateAction<CatalogSettings>>;
}) {
  const redux = useStore<DesktopState>();
  const { applied, draft, page, photo, results, threshold, topK } = settings;
  const [data, setData] = useState<CatalogState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState('');
  const [progress, setProgress] = useState('');
  const [revision, retry] = useState(0);
  const [working, setWorking] = useState(false);
  const [preview, setPreview] = useState('');
  const imageInput = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const request = useRef<AbortController | null>(null);
  const ranked = results !== null;
  const matches = results?.filter(({ score }) => score >= threshold)
    .slice(0, topK).map(({ card }) => card);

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

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function reload() {
    setError(null);
    setData(null);
    retry((value) => value + 1);
  }

  function apply(next: Filters) {
    if (working) return;
    setImageError('');
    reload();
    save((previous) => ({
      ...previous, draft: next, applied: next, page: 1, photo: null, results: null,
    }));
  }

  function selectImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void searchImage(file);
  }

  async function searchImage(file: File) {
    save((previous) => ({ ...previous, photo: file, results: null }));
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
      let scoredCards: CatalogSettings['results'] = [];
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
        scoredCards = rankCards(captions, encoded.image, redux.getState().vectors)
          .flatMap(({ id, score }) => {
            const card = cardsById.get(id);
            return card ? [{ card, score }] : [];
          });
      }
      if (!controller.signal.aborted) {
        setError(null);
        save((previous) => ({ ...previous, results: scoredCards }));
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
    <div className="desktop-image-search">
      {photo && preview && <img className="desktop-image-preview" src={preview} alt="Загруженное фото" />}
      <div className="desktop-image-controls">
        <button type="button" className="catalog-retry" disabled={working || data === null}
          onClick={() => imageInput.current?.click()}>
          Поиск по изображению
        </button>
        <input ref={imageInput} type="file" accept="image/*" hidden onChange={selectImage} />
        {photo && <button type="button" className="catalog-retry" disabled={working} onClick={() => {
          setImageError('');
          save((previous) => ({ ...previous, photo: null, results: null }));
        }}>Убрать фото</button>}
        <label>
          Порог
          <input type="number" min={MIN_SEARCH_THRESHOLD} max={MAX_SEARCH_THRESHOLD}
            step={0.01} defaultValue={threshold.toFixed(2)}
            onChange={({ currentTarget }) => {
              const { valueAsNumber } = currentTarget;
              if (currentTarget.validity.valid && Number.isFinite(valueAsNumber)) {
                save((previous) => ({ ...previous, threshold: valueAsNumber }));
              }
            }}
            onBlur={({ currentTarget }) => { currentTarget.value = threshold.toFixed(2); }} />
        </label>
        <label>
          TopK
          <select value={topK} onChange={({ currentTarget }) => {
            const value = Number(currentTarget.value);
            save((previous) => ({ ...previous, topK: value }));
          }}>
            <option value={1}>1</option>
            <option value={SEARCH_LIMIT}>{SEARCH_LIMIT}</option>
          </select>
        </label>
        {progress && <span role="status">{progress}</span>}
      </div>
    </div>
    {imageError && <p className="catalog-notice mb-0" role="alert">{imageError}</p>}
  </>;

  return <CatalogPage
    propellants={matches ?? data?.data ?? []}
    filter={draft}
    onFilterChange={(next) => save((previous) => ({ ...previous, draft: next }))}
    onApplyFilter={() => apply(draft)}
    onResetFilter={() => apply(DEFAULT_FILTERS)}
    isAuthenticated={false}
    isLoading={working || (data === null && error === null)}
    page={page}
    total={data?.total ?? 0}
    imageResultCount={matches?.length}
    limit={data?.limit ?? 24}
    onPageChange={(nextPage) => {
      reload();
      setImageError('');
      save((previous) => ({ ...previous, page: nextPage, photo: null, results: null }));
    }}
    error={error}
    imageUrl={catalogImage}
    detailsPath={(id) => '/feed/' + id}
    filterContent={imageSearch}
    emptyMessage={ranked ? 'Похожих карточек не найдено.' : undefined}
  />;
}

function DetailsVideo({ source }: { source: string }) {
  const [useDefault, setUseDefault] = useState(false);
  const video = useDefault ? DEFAULT_EXHAUST_VIDEO : source;

  return <video key={video} className="feed-bg-video desktop-details-video"
    src={video} autoPlay loop muted playsInline
    onError={video === DEFAULT_EXHAUST_VIDEO ? undefined : () => setUseDefault(true)} />;
}

function Details() {
  const { id } = useParams();
  return <DesktopFeed key={id ?? 'feed'} id={id} />;
}

function CatalogDetailsRedirect() {
  const { id } = useParams();
  return <Navigate to={`/feed/${id}`} replace />;
}

function DesktopFeed({ id }: { id?: string }) {
  const [card, setCard] = useState<(Card & { position?: number }) | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<{ position?: number }>({});

  function load(position?: number) {
    setError('');
    setLoading(true);
    setRequest({ position });
  }

  useEffect(() => {
    const controller = new AbortController();
    const nextCard = id === undefined
      ? getFeed(request.position, controller.signal)
      : getCard(Number(id), controller.signal);
    nextCard.then((result) => {
      if (!controller.signal.aborted) setCard(result);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(readError(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [id, request]);

  const video = catalogVideo(card?.video_url);
  return <section className="feed-viewport desktop-details">
    <div className="feed-system-tag">ЛЕНТА РАБОЧИХ ТЕЛ{card?.position !== undefined && ` · № ${card.position}`}</div>
    {error && <div role="alert" className="catalog-notice desktop-details-state">
      <span>{error}</span>
      <button type="button" className="catalog-retry" onClick={() => load(request.position)}>Повторить</button>
    </div>}
    {!card && !error && <p role="status" className="desktop-details-state">Загрузка карточки…</p>}
    {card && <>
      <DetailsVideo key={video} source={video} />
      <div className="feed-scrim-overlay" aria-hidden="true" />
      <div className="feed-actions-stack">
        <FeedCardParameters propellant={card} />
        {id === undefined
          ? <button type="button" className="btn-next-feed" disabled={loading || !!error} onClick={() => load(card.position)}>Далее &gt;</button>
          : <Link className="btn-next-feed" to="/feed">Далее &gt;</Link>}
      </div>
      <FeedCardInfo propellant={card} />
    </>}
  </section>;
}

export default function DesktopApp() {
  const [settings, save] = useState(INITIAL_SETTINGS);
  return <Provider store={desktopStore}>
    <main className="mobile-app-frame">
      <Routes>
        <Route path="/catalog" element={<Catalog settings={settings} save={save} />} />
        <Route path="/catalog/:id" element={<CatalogDetailsRedirect />} />
        <Route path="/feed" element={<Details />} />
        <Route path="/feed/:id" element={<Details />} />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
      <NavbarBottom isAuthenticated={false} catalogGuest />
    </main>
  </Provider>;
}
