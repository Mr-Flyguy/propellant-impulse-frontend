import type { FilterState } from '../store/slices/filterSlice';
import { isTauri } from '@tauri-apps/api/core';
import { fetch as nativeFetch } from '@tauri-apps/plugin-http';
import type { CatalogPageDto, PropellantResponseDto } from '../api/generated/PropellantApi';

const native = isTauri();
export const CATALOG_ORIGIN = import.meta.env.VITE_PROPELLANT_API_URL || 'http://192.168.1.7:3002';
const CATALOG = '/api/propellants';

export type Filters = FilterState;
export type CatalogCaption = { id: number; description: string };
export type Card = PropellantResponseDto & { short_description_en?: string | null };

async function get<T>(path: string, search?: URLSearchParams, signal?: AbortSignal): Promise<T> {
  const relative = search?.size ? `${path}?${search}` : path;
  const request = native ? nativeFetch : window.fetch;
  const url = native ? new URL(relative, CATALOG_ORIGIN).href : relative;
  let response: Response;
  try {
    response = await request(url, { signal, cache: 'no-store', credentials: 'omit' });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Не удалось подключиться к каталогу. Проверьте соединение и повторите запрос.');
  }
  if (!response.ok) {
    if (response.status === 404) throw new Error('Карточка недоступна');
    throw new Error(`Сервис вернул ошибку ${response.status}. Повторите запрос.`);
  }
  return response.json() as Promise<T>;
}

function catalogParams(filters: Filters): URLSearchParams {
  return new URLSearchParams({ query: filters.searchQuery, max_molar_mass: String(filters.maxMolarMass) });
}

export function getPage(filters: Filters, page: number, signal?: AbortSignal) {
  const params = catalogParams(filters);
  params.set('page', String(page));
  params.set('limit', '24');
  return get<CatalogPageDto>(CATALOG, params, signal);
}

export function getCard(id: number, signal?: AbortSignal) {
  return get<Card>(`${CATALOG}/${id}`, undefined, signal);
}

export function getCatalogCaptions(filters: Filters, signal?: AbortSignal) {
  return get<CatalogCaption[]>(`${CATALOG}/catalog-captions`, catalogParams(filters), signal);
}

const defaultImage = new URL('../assets/default_propellant.jpg', import.meta.url).href;

export function catalogImage(image?: string | null): string {
  if (!image) return defaultImage;
  if (image.startsWith('/catalog-images/')) {
    return native ? new URL(image, CATALOG_ORIGIN).href : image;
  }
  try {
    const resource = new URL(image);
    const host = new URL(CATALOG_ORIGIN).hostname;
    if (resource.protocol !== 'http:' || resource.port !== '9000' ||
        !resource.pathname.startsWith('/propellants/') ||
        !['localhost', '127.0.0.1', host].includes(resource.hostname)) {
      return defaultImage;
    }
    resource.hostname = host;
    return native ? resource.href : resource.pathname;
  } catch {
    return defaultImage;
  }
}

export function showCatalogImage(event: React.SyntheticEvent<HTMLImageElement>) {
  if (event.currentTarget.src !== defaultImage) event.currentTarget.src = defaultImage;
}
