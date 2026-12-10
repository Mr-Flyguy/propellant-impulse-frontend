import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CatalogCaption } from './api';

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

export function rankCards(captions: CatalogCaption[], image: number[], vectors: TextVectors) {
  const scores = new Map<string, number>();
  const results: { id: number; score: number }[] = [];
  for (const { id, description } of captions) {
    let score = scores.get(description);
    if (score === undefined) {
      const text = vectors[description];
      // The worker returns unit vectors, so their dot product is cosine similarity.
      score = text?.length === image.length
        ? text.reduce((sum, component, index) => sum + component * image[index], 0)
        : -Infinity;
      scores.set(description, score);
    }
    if (score < SEARCH_THRESHOLD) continue;

    const index = results.findIndex((result) => score > result.score || (score === result.score && id < result.id));
    if (index !== -1) results.splice(index, 0, { id, score });
    else if (results.length < SEARCH_LIMIT) results.push({ id, score });
    if (results.length > SEARCH_LIMIT) results.pop();
  }
  return results;
}
