const API_BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

// Obtiene el token guardado para autenticar las solicitudes.
export function getToken(): string | null {
  return localStorage.getItem('inventix_token');
}

// Guarda o elimina el token de acceso de la sesión.
export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem('inventix_token', token);
  } else {
    localStorage.removeItem('inventix_token');
  }
}

// Obtiene el negocio seleccionado actualmente.
export function getNegocioId(): string | null {
  return localStorage.getItem('inventix_negocio_id');
}

// Guarda o elimina el negocio activo de la sesión.
export function setNegocioId(id: string | null): void {
  if (id) {
    localStorage.setItem('inventix_negocio_id', id);
  } else {
    localStorage.removeItem('inventix_negocio_id');
  }
}

// Elimina los datos locales asociados a la sesión actual.
export function clearSession(): void {
  localStorage.removeItem('inventix_token');
  localStorage.removeItem('inventix_negocio_id');
  localStorage.removeItem('inventix_user');
  sessionStorage.clear();
}

// Representa un error devuelto por la API junto con su estado y detalle.
export class ApiError extends Error {
  statusCode: number;
  data: any;
  constructor(message: string, statusCode: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.data = data;
  }
}

// Envía solicitudes autenticadas y unifica el manejo de respuestas y errores.
export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const negocioId = getNegocioId();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (negocioId) {
    headers['x-negocio-id'] = negocioId;
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (err: any) {
    throw new ApiError(
      'No se pudo conectar con el servidor. Inténtalo nuevamente en unos momentos.',
      0,
      err,
    );
  }

  if (response.status === 401) {
    if (!path.includes('/auth/login') && !path.includes('/auth/register')) {
      clearSession();
      window.dispatchEvent(new CustomEvent('inventix:unauthorized'));
    }
  }

  let body: any = null;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    body = await response.json();
  } else {
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!response.ok) {
    let msg = 'Ocurrió un error en la solicitud.';
    if (body) {
      if (Array.isArray(body.message)) {
        msg = body.message.join('. ');
      } else if (typeof body.message === 'string') {
        msg = body.message;
      } else if (body.error) {
        msg = body.error;
      }
    }
    throw new ApiError(msg, response.status, body);
  }

  return body as T;
}

