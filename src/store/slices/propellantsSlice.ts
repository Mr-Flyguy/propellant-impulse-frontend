import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import { propellantApi } from '../../api/apiClient';
import { logout } from './authSlice';
import type {
  PropellantResponseDto,
  PublishPropellantDto,
  CatalogPageDto,
  FeedCardDto,
} from '../../api/generated/PropellantApi';

const PAGE_LIMIT = 24;
type CatalogParams = { max_molar_mass?: number; query?: string; page: number };

export interface PropellantsState {
  catalogParams: CatalogParams;
  catalogTotal: number;
  catalogLimit: number;
  catalogRequestId?: string;
  catalogError: string | null;
  feedRequestId?: string;
  feedPosition?: number;
  catalog: PropellantResponseDto[];
  feedItem: PropellantResponseDto | null;
  draftItem: PropellantResponseDto | null;
  loading: boolean;
  error: string | null;
  likePending: boolean;
}

const initialState: PropellantsState = {
  catalog: [],
  catalogParams: { page: 1, max_molar_mass: 64, query: '' },
  catalogTotal: 0,
  catalogLimit: PAGE_LIMIT,
  catalogError: null,
  feedItem: null,
  draftItem: null,
  loading: false,
  error: null,
  likePending: false,
};

function requestError(error: unknown, fallback: string): string {
  const message: unknown = axios.isAxiosError(error) ? error.response?.data?.message : undefined;
  return typeof message === 'string' ? message : fallback;
}

export const fetchPropellantsThunk = createAsyncThunk<
  CatalogPageDto,
  CatalogParams,
  { rejectValue: string }
>('propellants/fetchPropellantsThunk', async (params, { rejectWithValue }) => {
  try {
    const { data } = await propellantApi.api.propellantsApiControllerGetCatalog({
      ...params, limit: PAGE_LIMIT,
    });
    if (!Array.isArray(data?.data)) return rejectWithValue('Не удалось получить страницу каталога');
    return data;
  } catch (error) {
    return rejectWithValue(requestError(error, 'Не удалось загрузить каталог. Проверьте подключение и повторите запрос.'));
  }
});

let pendingFeedSession: Promise<FeedCardDto> | undefined;

export function initializeFeed(): Promise<FeedCardDto> {
  pendingFeedSession ??= propellantApi.api.propellantsApiControllerGetFeed()
    .then(({ data }) => data)
    .finally(() => { pendingFeedSession = undefined; });
  return pendingFeedSession;
}

export const fetchPropellantFeedThunk = createAsyncThunk<
  FeedCardDto,
  { id?: number; next?: boolean; position?: number },
  { rejectValue: string }
>('propellants/fetchPropellantFeedThunk', async (params, { rejectWithValue }) => {
  try {
    if (params.id === undefined && (!params.next || params.position === undefined)) {
      const data = await initializeFeed();
      if (typeof data?.id !== 'number') return rejectWithValue('Не удалось получить карточку ленты');
      return data;
    }
    const { data } = await propellantApi.api.propellantsApiControllerGetFeed(params);
    if (typeof data?.id !== 'number') return rejectWithValue('Не удалось получить карточку ленты');
    return data;
  } catch (error) {
    return rejectWithValue(requestError(error, 'Не удалось загрузить ленту. Проверьте подключение и повторите запрос.'));
  }
});

export const fetchPropellantDraftThunk = createAsyncThunk<
  PropellantResponseDto | null
>('propellants/fetchPropellantDraftThunk', async (_, { rejectWithValue }) => {
  try {
    const res = await propellantApi.api.propellantsApiControllerGetDraft();
    return res.data;
  } catch (err: any) {
    if (err.response?.status === 404) {
      return null;
    }
    return rejectWithValue(requestError(err, 'Не удалось загрузить черновик'));
  }
});

export const createPropellantDraftThunk = createAsyncThunk<
  PropellantResponseDto,
  { name: string; imageFile?: File | null; videoFile?: File | null }
>('propellants/createPropellantDraftThunk', async (payload, { rejectWithValue }) => {
  try {
    const formData = new FormData();
    formData.append('name', payload.name);
    if (payload.imageFile) {
      formData.append('image', payload.imageFile);
    }
    if (payload.videoFile) {
      formData.append('video', payload.videoFile);
    }
    const response = await axios.post<PropellantResponseDto>(
      '/api/propellants',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      }
    );
    return response.data;
  } catch (err: any) {
    return rejectWithValue(requestError(err, 'Не удалось сохранить черновик'));
  }
});

export const publishPropellantThunk = createAsyncThunk<
  PropellantResponseDto,
  { id: number; data?: PublishPropellantDto }
>('propellants/publishPropellantThunk', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await propellantApi.api.propellantsApiControllerPublish(id, data || {});
    return res.data;
  } catch (err: any) {
    return rejectWithValue(requestError(err, 'Не удалось опубликовать рабочее тело'));
  }
});

export const deletePropellantThunk = createAsyncThunk<
  number,
  number
>('propellants/deletePropellantThunk', async (id, { rejectWithValue }) => {
  try {
    await propellantApi.api.propellantsApiControllerDelete(id);
    return id;
  } catch (err: any) {
    return rejectWithValue(requestError(err, 'Не удалось удалить рабочее тело'));
  }
});

export const toggleLikePropellantThunk = createAsyncThunk<
  { id: number; like: boolean; likesCount: number },
  { id: number; like: boolean },
  { rejectValue: { status?: number; message: string } }
>('propellants/toggleLikePropellantThunk', async ({ id, like }, { rejectWithValue }) => {
  try {
    const res = await propellantApi.api.propellantsApiControllerToggleLike(id, { like });
    if (!res.data?.success || ![0, 1].includes(res.data.liked) || !Number.isInteger(res.data.likes_count)) {
      throw new Error('Сервер вернул некорректный счётчик отметок «нравится»');
    }
    return { id, like: res.data.liked === 1, likesCount: res.data.likes_count };
  } catch (err) {
    const response = axios.isAxiosError<{ message?: string }>(err) ? err.response : undefined;
    return rejectWithValue({
      status: response?.status,
      message: response?.data?.message || (err instanceof Error ? err.message : 'Ошибка обновления отметки «нравится»'),
    });
  }
});

export const propellantsSlice = createSlice({
  name: 'propellants',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchPropellantsThunk.pending, (state, action) => {
        state.catalogRequestId = action.meta.requestId;
        state.catalogParams = action.meta.arg;
        state.catalogError = null;
      })
      .addCase(fetchPropellantsThunk.fulfilled, (state, action) => {
        if (state.catalogRequestId !== action.meta.requestId) return;
        state.catalogRequestId = undefined;
        const { data, total, limit } = action.payload;
        state.catalog = data;
        state.catalogTotal = total;
        state.catalogLimit = limit;
      })
      .addCase(fetchPropellantsThunk.rejected, (state, action) => {
        if (state.catalogRequestId !== action.meta.requestId) return;
        state.catalogRequestId = undefined;
        state.catalog = [];
        state.catalogTotal = 0;
        state.catalogError = action.payload ?? 'Ошибка загрузки каталога';
      })
      .addCase(fetchPropellantFeedThunk.pending, (state, action) => {
        state.feedRequestId = action.meta.requestId;
        state.error = null;
      })
      .addCase(fetchPropellantFeedThunk.fulfilled, (state, action) => {
        if (state.feedRequestId !== action.meta.requestId) return;
        state.feedRequestId = undefined;
        state.feedItem = action.payload;
        state.feedPosition = action.payload.position;
      })
      .addCase(fetchPropellantFeedThunk.rejected, (state, action) => {
        if (state.feedRequestId !== action.meta.requestId) return;
        state.feedRequestId = undefined;
        if (!action.meta.arg.next) {
          state.feedItem = null;
          state.feedPosition = undefined;
        }
        state.error = action.payload ?? 'Ошибка загрузки ленты';
      });

    builder
      .addCase(fetchPropellantDraftThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPropellantDraftThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.draftItem = action.payload;
      })
      .addCase(fetchPropellantDraftThunk.rejected, (state, action) => {
        state.loading = false;
        if (typeof action.payload === 'string') state.error = action.payload;
      });

    builder
      .addCase(createPropellantDraftThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createPropellantDraftThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.draftItem = action.payload;
      })
      .addCase(createPropellantDraftThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Ошибка создания черновика';
      });

    builder
      .addCase(publishPropellantThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(publishPropellantThunk.fulfilled, (state) => {
        state.loading = false;
        state.draftItem = null;
      })
      .addCase(publishPropellantThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Ошибка публикации черновика';
      });

    builder
      .addCase(deletePropellantThunk.pending, (state) => {
        state.loading = true;
        state.catalogError = null;
      })
      .addCase(deletePropellantThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.catalog = state.catalog.filter((p) => p.id !== action.payload);
        if (state.feedItem?.id === action.payload) {
          state.feedItem = null;
          state.feedPosition = undefined;
        }
      })
      .addCase(deletePropellantThunk.rejected, (state, action) => {
        state.loading = false;
        state.catalogError = (action.payload as string) || 'Ошибка удаления рабочего тела';
      });

    builder
      .addCase(toggleLikePropellantThunk.pending, (state) => {
        state.likePending = true;
        state.error = null;
      })
      .addCase(toggleLikePropellantThunk.fulfilled, (state, action) => {
        state.likePending = false;
        const { id, like, likesCount } = action.payload;
        if (state.feedItem && state.feedItem.id === id) {
          state.feedItem.is_liked = like ? 1 : 0;
          state.feedItem.likes_count = likesCount;
        }
        const item = state.catalog.find((p) => p.id === id);
        if (item) {
          item.is_liked = like ? 1 : 0;
          item.likes_count = likesCount;
        }
      })
      .addCase(toggleLikePropellantThunk.rejected, (state, action) => {
        state.likePending = false;
        state.error = action.payload?.message || 'Ошибка обновления отметки «нравится»';
      });

    builder.addCase(logout, (state) => {
      state.draftItem = null;
      state.catalogParams = initialState.catalogParams;
      state.catalogRequestId = undefined;
    });
  },
});

export default propellantsSlice.reducer;
