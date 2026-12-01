import axios from 'axios';
import { Api } from './generated/PropellantApi';

export const BASE_URL = import.meta.env.BASE_URL || '/';
export const DEFAULT_PROPELLANT_IMAGE = `${BASE_URL}img/default_propellant.jpg`;
export const DEFAULT_EXHAUST_VIDEO = `${BASE_URL}video/default_exhaust.mp4`;

// Base Axios instance configuration
axios.defaults.withCredentials = true;
axios.defaults.timeout = 2500; // 2.5s timeout prevents hanging when backend is offline

// Instance of generated API client with Axios
export const propellantApi = new Api({
  baseURL: '', // Relative URL enables Vite reverse proxy (/api -> :3000, /propellants -> :9000)
  withCredentials: true,
  timeout: 2500,
});

// Helper for proxy and GitHub Pages base-aware media URL resolution
export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  // Map absolute MinIO URL (e.g. http://localhost:9000/propellants/...) to relative proxy path
  if (url.includes('9000/propellants/')) {
    return url.substring(url.indexOf('/propellants/'));
  }
  // Prefix local static assets with Vite BASE_URL (supports GitHub Pages /RepoName/)
  if (url.startsWith('/img/') || url.startsWith('/video/')) {
    return `${BASE_URL}${url.slice(1)}`;
  }
  return url;
}
