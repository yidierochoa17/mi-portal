import {
  ApiRequestError,
  type AuthSessionResponse,
  type FieldErrors,
  type PortalProfileResponse,
} from '../types/portal';

interface ErrorPayload {
  error?: string;
  fieldErrors?: FieldErrors;
}

const DEFAULT_HEADERS = {
  'X-Requested-With': 'MiPortalSPA',
};

async function parseJsonResponse<T>(response: Response): Promise<T> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errObj = (payload ?? {}) as ErrorPayload;
    throw new ApiRequestError(
      errObj.error || 'No se pudo completar la solicitud. Inténtalo nuevamente.',
      response.status,
      errObj.fieldErrors,
    );
  }

  return payload as T;
}

export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: {
      ...DEFAULT_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  return parseJsonResponse<AuthSessionResponse>(response);
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: {
      ...DEFAULT_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  return parseJsonResponse<AuthSessionResponse>(response);
}

export async function fetchPortalProfile(): Promise<PortalProfileResponse> {
  const response = await fetch('/api/portal/me', {
    method: 'GET',
    credentials: 'include',
    headers: DEFAULT_HEADERS,
  });
  return parseJsonResponse<PortalProfileResponse>(response);
}

export async function logoutAccount(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: DEFAULT_HEADERS,
  }).catch(() => undefined);
}
