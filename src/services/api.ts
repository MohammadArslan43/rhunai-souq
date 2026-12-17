import { getApiBaseUrl } from '@/constants/config';
import { getStringItem, StorageKeys } from '@/services/storage';

export interface ApiResponse<T> {
  ok: boolean;
  status: number;
  data?: T;
  field?: string;
  error?: string;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: Record<string, unknown>;
    token?: string | null;
  } = {}
): Promise<ApiResponse<T>> {
  const baseUrl = getApiBaseUrl();
  const authToken =
    options.token !== undefined
      ? options.token
      : await getStringItem(StorageKeys.authToken);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const json = (await response.json()) as T & {
      ok?: boolean;
      field?: string;
      error?: string;
    };

    if (!response.ok || json.ok === false) {
      return {
        ok: false,
        status: response.status,
        field: json.field,
        error: json.error || 'Request failed. Please try again.',
      };
    }

    return {
      ok: true,
      status: response.status,
      data: json,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: `Cannot reach backend server (${baseUrl}). Make sure the Node.js backend is running.`,
    };
  }
}
