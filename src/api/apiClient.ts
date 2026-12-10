import axios from 'axios';
import { Api } from './generated/PropellantApi';

export const BASE_URL = import.meta.env.BASE_URL || '/';
export const DEFAULT_PROPELLANT_IMAGE = `${BASE_URL}img/default_propellant.jpg`;
export const DEFAULT_EXHAUST_VIDEO = `${BASE_URL}video/default_exhaust.mp4`;

axios.defaults.withCredentials = true;
axios.defaults.timeout = 5000;

export const propellantApi = new Api({
  baseURL: '',
  withCredentials: true,
  timeout: 5000,
});

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (/:900[02]\/propellants\//.test(url)) {
    return url.substring(url.indexOf('/propellants/'));
  }
  if (url.startsWith('/img/') || url.startsWith('/video/')) {
    return `${BASE_URL}${url.slice(1)}`;
  }
  return url;
}
