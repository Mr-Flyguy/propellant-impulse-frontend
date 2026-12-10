import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { SearchGroup } from './api';

export const SEARCH_THRESHOLD = 0.07;
export const SEARCH_LIMIT = 2;
export const MAX_CAPTION_TOKENS = 20;
export const MODEL_ID = 'Xenova/siglip-base-patch16-224';

type TextVectors = Record<string, number[]>;
export type SearchRequest = { file: File; descriptions: string[] };
export type SearchResponse =
  | { type: 'complete'; image: number[]; texts: TextVectors }
  | { type: 'progress'; status: string }
  | { type: 'error'; message: string };

const visualSearch = createSlice({
  name: 'visualSearch',
  initialState: { vectors: {} as TextVectors },
  reducers: {
    remember(state, { payload }: PayloadAction<TextVectors>) {
      Object.assign(state.vectors, payload);
    },
  },
});

export const { remember } = visualSearch.actions;
export const desktopStore = configureStore({ reducer: visualSearch.reducer });
export type DesktopState = ReturnType<typeof desktopStore.getState>;

export function rankGroups(groups: SearchGroup[], image: number[], vectors: TextVectors) {
  return groups.flatMap((group) => {
    const text = vectors[group.description];
    if (!text || text.length !== image.length) return [];
    // The worker returns unit vectors, so their dot product is cosine similarity.
    const score = text.reduce((sum, component, index) => sum + component * image[index], 0);
    return score >= SEARCH_THRESHOLD ? [{ ...group, score }] : [];
  }).sort((a, b) => b.score - a.score || a.representative_id - b.representative_id)
    .slice(0, SEARCH_LIMIT);
}
