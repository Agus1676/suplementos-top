import { Category, Order, Product, StoreSettings } from '../types';

const ADMIN_TOKEN_KEY = 'st_admin_token_v1';

export function getAdminToken(): string {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminToken(token: string) {
  try {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    sessionStorage.setItem('st_admin_session', 'active');
  } catch {
    // ignore storage quota errors
  }
}

export function clearAdminToken() {
  try {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem('st_admin_session');
  } catch {
    // ignore
  }
}

export interface StoreApiPayload {
  configured: boolean;
  settings?: StoreSettings;
  categories?: Category[];
  products?: Product[];
}

export async function fetchStoreData(fresh = false): Promise<StoreApiPayload | null> {
  try {
    const res = await fetch(fresh ? '/api/store?fresh=1' : '/api/store', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.configured) return null;
    return data as StoreApiPayload;
  } catch {
    return null;
  }
}

export async function fetchOrderByNumber(orderNumber: string): Promise<Order | null> {
  const list = await fetchOrdersByQuery(orderNumber);
  return list[0] || null;
}

export async function fetchOrdersByQuery(query: string): Promise<Order[]> {
  try {
    const res = await fetch(`/api/orders?orderNumber=${encodeURIComponent(query.trim())}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data?.orders)) return data.orders;
    return data?.order ? [data.order] : [];
  } catch {
    return [];
  }
}

export async function submitOrderToDb(order: Order): Promise<boolean> {
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.ok);
  } catch {
    return false;
  }
}

export async function loginAdminApi(
  pin: string,
  totpCode?: string
): Promise<{ ok: boolean; token?: string; requires2fa?: boolean; error?: string; networkUnavailable?: boolean }> {
  try {
    const res = await fetch('/api/admin-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, ...(totpCode ? { totpCode } : {}) }),
    });
    // Pure local Vite dev server without serverless API returns 404 HTML
    const contentType = res.headers.get('content-type') || '';
    if (res.status === 404 || !contentType.includes('application/json')) {
      return { ok: false, networkUnavailable: true };
    }
    const data = await res.json();
    if (res.ok && data?.ok && data?.token) {
      setAdminToken(data.token);
      return { ok: true, token: data.token };
    }
    if (data?.requires2fa) {
      return { ok: false, requires2fa: true, error: data?.error };
    }
    return { ok: false, error: data?.error || 'Clave incorrecta.' };
  } catch {
    return { ok: false, networkUnavailable: true };
  }
}

export async function checkAdminSessionApi(): Promise<'valid' | 'invalid' | 'unavailable'> {
  const token = getAdminToken();
  if (!token) return 'invalid';
  try {
    const res = await fetch('/api/admin-auth', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status === 404 || !contentType.includes('application/json')) {
      return 'unavailable';
    }
    return res.ok ? 'valid' : 'invalid';
  } catch {
    return 'unavailable';
  }
}

export interface AdminFullPayload {
  settings?: StoreSettings;
  categories?: Category[];
  products?: Product[];
  orders?: Order[];
}

export async function fetchAdminDataApi(): Promise<AdminFullPayload | null> {
  const token = getAdminToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/admin', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok ? (data as AdminFullPayload) : null;
  } catch {
    return null;
  }
}

export async function postAdminActionWithResponseApi(
  action: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  const token = getAdminToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, payload }),
    });
    if (!res.ok) {
      console.warn(`[API admin/${action}] HTTP ${res.status}`);
      return null;
    }
    return (await res.json().catch(() => ({ ok: true }))) as Record<string, unknown>;
  } catch (err) {
    console.warn(`[API admin/${action}] network error`, err);
    return null;
  }
}

export async function postAdminActionApi(action: string, payload: Record<string, unknown>): Promise<boolean> {
  const result = await postAdminActionWithResponseApi(action, payload);
  return Boolean(result);
}

export async function testOrderEmailApi(email: string): Promise<{
  ok: boolean;
  deliveredTo?: string;
  intendedEmail?: string;
  error?: string;
}> {
  const token = getAdminToken();
  if (!token) {
    return { ok: false, error: 'Iniciá sesión en el panel administrador primero.' };
  }
  try {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'test_order_email', payload: { email } }),
    });
    const data = await res.json().catch(() => ({}));
    return data;
  } catch {
    return { ok: false, error: 'No se pudo conectar con la API de notificaciones.' };
  }
}

export async function fetchAdmin2faStatusApi(): Promise<{ twoFactorEnabled: boolean; twoFactorSource: string } | null> {
  const token = getAdminToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/admin', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      twoFactorEnabled: Boolean(data?.twoFactorEnabled),
      twoFactorSource: String(data?.twoFactorSource || 'db'),
    };
  } catch {
    return null;
  }
}

export async function setup2faApi(): Promise<{ ok: boolean; secret?: string; otpauthUrl?: string; error?: string }> {
  const token = getAdminToken();
  if (!token) return { ok: false, error: 'Sesión expirada.' };
  try {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'setup_2fa', payload: {} }),
    });
    return await res.json().catch(() => ({ ok: false, error: 'Error de respuesta' }));
  } catch {
    return { ok: false, error: 'Error de red' };
  }
}

export async function enable2faApi(code: string): Promise<{ ok: boolean; twoFactorEnabled?: boolean; error?: string }> {
  const token = getAdminToken();
  if (!token) return { ok: false, error: 'Sesión expirada.' };
  try {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'enable_2fa', payload: { code } }),
    });
    return await res.json().catch(() => ({ ok: false, error: 'Error de respuesta' }));
  } catch {
    return { ok: false, error: 'Error de red' };
  }
}

export async function disable2faApi(code: string): Promise<{ ok: boolean; twoFactorEnabled?: boolean; error?: string }> {
  const token = getAdminToken();
  if (!token) return { ok: false, error: 'Sesión expirada.' };
  try {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'disable_2fa', payload: { code } }),
    });
    return await res.json().catch(() => ({ ok: false, error: 'Error de respuesta' }));
  } catch {
    return { ok: false, error: 'Error de red' };
  }
}
