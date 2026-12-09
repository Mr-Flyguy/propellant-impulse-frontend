// @ts-nocheck
export interface PropellantResponseDto {
  id: number;
  name: string;
  description: string | null;
  short_description: string | null;
  status: "draft" | "published" | "deleted";
  image_url: string | null;
  video_url: string | null;
  molar_mass: number | null;
  specific_heat_ratio: number | null;
  creator_id: number;
  likes_count: number;
  is_creator: number;
  is_liked: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface CatalogPageDto {
  data: PropellantResponseDto[];
  total: number;
  page: number;
  limit: number;
}

export interface FeedCardDto extends PropellantResponseDto {
  position?: number;
}

export interface CreatePropellantDto {
  name: string;
  description?: string;
  short_description?: string;
  molar_mass?: object;
  specific_heat_ratio?: object;
}

export interface UpdatePropellantDto {
  name?: string;
  description?: string;
  short_description?: string;
  molar_mass?: object;
  specific_heat_ratio?: object;
  status?: "draft" | "published" | "deleted";
}

export interface PublishPropellantDto {
  name?: string;
  description?: string;
  short_description?: string;
  molar_mass?: number | null;
  specific_heat_ratio?: number | null;
}

export interface LikePropellantDto {
  like: boolean | number;
}

export interface LikePropellantResponseDto {
  success: boolean;
  liked: number;
  likes_count: number;
}

export interface RegisterUserDto {
  username: string;
  email: string;
  password: string;
}

export interface LoginUserDto {
  username: string;
  password: string;
}

import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  HeadersDefaults,
  ResponseType,
} from "axios";
import axios from "axios";

export type QueryParamsType = Record<string | number, any>;

export interface FullRequestParams
  extends Omit<AxiosRequestConfig, "data" | "params" | "url" | "responseType"> {
  secure?: boolean;
  path: string;
  type?: ContentType;
  query?: QueryParamsType;
  format?: ResponseType;
  body?: unknown;
}

export type RequestParams = Omit<
  FullRequestParams,
  "body" | "method" | "query" | "path"
>;

export interface ApiConfig<SecurityDataType = unknown>
  extends Omit<AxiosRequestConfig, "data" | "cancelToken"> {
  securityWorker?: (
    securityData: SecurityDataType | null,
  ) => Promise<AxiosRequestConfig | void> | AxiosRequestConfig | void;
  secure?: boolean;
  format?: ResponseType;
}

export enum ContentType {
  Json = "application/json",
  JsonApi = "application/vnd.api+json",
  FormData = "multipart/form-data",
  UrlEncoded = "application/x-www-form-urlencoded",
  Text = "text/plain",
}

export class HttpClient<SecurityDataType = unknown> {
  public instance: AxiosInstance;
  private securityData: SecurityDataType | null = null;
  private securityWorker?: ApiConfig<SecurityDataType>["securityWorker"];
  private secure?: boolean;
  private format?: ResponseType;

  constructor({
    securityWorker,
    secure,
    format,
    ...axiosConfig
  }: ApiConfig<SecurityDataType> = {}) {
    this.instance = axios.create({
      ...axiosConfig,
      baseURL: axiosConfig.baseURL || "",
    });
    this.secure = secure;
    this.format = format;
    this.securityWorker = securityWorker;
  }

  public setSecurityData = (data: SecurityDataType | null) => {
    this.securityData = data;
  };

  protected mergeRequestParams(
    params1: AxiosRequestConfig,
    params2?: AxiosRequestConfig,
  ): AxiosRequestConfig {
    const method = params1.method || (params2 && params2.method);

    return {
      ...this.instance.defaults,
      ...params1,
      ...(params2 || {}),
      headers: {
        ...((method &&
          this.instance.defaults.headers[
            method.toLowerCase() as keyof HeadersDefaults
          ]) ||
          {}),
        ...(params1.headers || {}),
        ...((params2 && params2.headers) || {}),
      },
    };
  }

  protected stringifyFormItem(formItem: unknown) {
    if (typeof formItem === "object" && formItem !== null) {
      return JSON.stringify(formItem);
    } else {
      return `${formItem}`;
    }
  }

  protected createFormData(input: Record<string, unknown>): FormData {
    if (input instanceof FormData) {
      return input;
    }
    return Object.keys(input || {}).reduce((formData, key) => {
      const property = input[key];
      const propertyContent: any[] =
        property instanceof Array ? property : [property];

      for (const formItem of propertyContent) {
        const isFileType = formItem instanceof Blob || formItem instanceof File;
        formData.append(
          key,
          isFileType ? formItem : this.stringifyFormItem(formItem),
        );
      }

      return formData;
    }, new FormData());
  }

  public request = async <T = any, _E = any>({
    secure,
    path,
    type,
    query,
    format,
    body,
    ...params
  }: FullRequestParams): Promise<AxiosResponse<T>> => {
    const secureParams =
      ((typeof secure === "boolean" ? secure : this.secure) &&
        this.securityWorker &&
        (await this.securityWorker(this.securityData))) ||
      {};
    const requestParams = this.mergeRequestParams(params, secureParams);
    const responseFormat = format || this.format || undefined;

    if (
      type === ContentType.FormData &&
      body &&
      body !== null &&
      typeof body === "object"
    ) {
      body = this.createFormData(body as Record<string, unknown>);
    }

    if (
      type === ContentType.Text &&
      body &&
      body !== null &&
      typeof body !== "string"
    ) {
      body = JSON.stringify(body);
    }

    return this.instance.request({
      ...requestParams,
      headers: {
        ...(requestParams.headers || {}),
        ...(type ? { "Content-Type": type } : {}),
      },
      params: query,
      responseType: responseFormat,
      data: body,
      url: path,
    });
  };
}

export class Api<
  SecurityDataType extends unknown,
> extends HttpClient<SecurityDataType> {
  appControllerRoot = (params: RequestParams = {}) =>
    this.request<void, any>({
      path: `/`,
      method: "GET",
      ...params,
    });

  propellants = {
    propellantFeedControllerGetFeedRoot: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/propellants/feed`,
        method: "GET",
        ...params,
      }),

    propellantFeedControllerGetFeedById: (
      propellantId: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/propellants/feed/${propellantId}`,
        method: "GET",
        ...params,
      }),

    propellantDraftControllerGetDraft: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/propellants/draft`,
        method: "GET",
        ...params,
      }),

    propellantDraftControllerSaveDraft: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/propellants/draft`,
        method: "POST",
        ...params,
      }),

    propellantDraftControllerPublishDraft: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/propellants/publish`,
        method: "POST",
        ...params,
      }),

    propellantCatalogControllerGetCatalog: (
      query: {
        max_molar_mass: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/propellants/catalog`,
        method: "GET",
        query: query,
        ...params,
      }),

    propellantCatalogControllerDeletePropellant: (
      id: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/propellants/delete/${id}`,
        method: "POST",
        ...params,
      }),
  };
  api = {
    propellantsApiControllerGetCatalog: (
      query?: {
        max_molar_mass?: number;
        query?: string;
        page?: number;
        limit?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<CatalogPageDto, any>({
        path: `/api/propellants`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    propellantsApiControllerCreateDraft: (
      data: CreatePropellantDto,
      params: RequestParams = {},
    ) =>
      this.request<PropellantResponseDto, void>({
        path: `/api/propellants`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    propellantsApiControllerGetFeed: (
      query?: {
        id?: number;
        next?: boolean;
        position?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<FeedCardDto, any>({
        path: `/api/propellants/feed`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    propellantsApiControllerGetDraft: (params: RequestParams = {}) =>
      this.request<PropellantResponseDto, void>({
        path: `/api/propellants/draft`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    propellantsApiControllerUpdate: (
      id: number,
      data: UpdatePropellantDto,
      params: RequestParams = {},
    ) =>
      this.request<PropellantResponseDto, void>({
        path: `/api/propellants/${id}`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    propellantsApiControllerDelete: (id: number, params: RequestParams = {}) =>
      this.request<void, void>({
        path: `/api/propellants/${id}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    propellantsApiControllerPublish: (
      id: number,
      data: PublishPropellantDto,
      params: RequestParams = {},
    ) =>
      this.request<PropellantResponseDto, void>({
        path: `/api/propellants/${id}/publish`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    propellantsApiControllerToggleLike: (
      id: number,
      data: LikePropellantDto,
      params: RequestParams = {},
    ) =>
      this.request<LikePropellantResponseDto, void>({
        path: `/api/propellants/${id}/like`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    authApiControllerRegister: (
      data: RegisterUserDto,
      params: RequestParams = {},
    ) =>
      this.request<void, void>({
        path: `/api/auth/register`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    authApiControllerLogin: (data: LoginUserDto, params: RequestParams = {}) =>
      this.request<void, void>({
        path: `/api/auth/login`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    authApiControllerLogout: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/auth/logout`,
        method: "POST",
        ...params,
      }),

    authApiControllerGetMe: (params: RequestParams = {}) =>
      this.request<void, void>({
        path: `/api/auth/me`,
        method: "GET",
        secure: true,
        ...params,
      }),
  };
}
