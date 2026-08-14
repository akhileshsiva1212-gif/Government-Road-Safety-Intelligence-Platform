/** GRSIP API client — all platform endpoints under /api/v1/gov/*.
 *  Relative URLs ride the same Vite proxy the NexaSecure client uses. */

const TOKEN_KEY = 'grsip_token'
const USER_KEY = 'grsip_user'

export interface OfficerProfile {
  id: string
  username: string
  full_name: string
  role: string
  role_label: string
  designation: string
  department: string
  email: string
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredUser(): OfficerProfile | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as OfficerProfile
  } catch {
    return null
  }
}

export function storeSession(token: string, user: OfficerProfile) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const res = await fetch(`/api/v1${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  })
  if (res.status === 401) {
    clearSession()
    // Send the officer back to sign-in when the session expires.
    if (!window.location.pathname.startsWith('/login')) {
      window.location.href = '/login'
    }
    throw new ApiError(401, 'Session expired')
  }
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = body.detail ?? detail
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, detail)
  }
  return (await res.json()) as T
}

export const govApi = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) }),

  login: (username: string, password: string) =>
    request<{ token: string; user: OfficerProfile }>('/gov/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<OfficerProfile>('/gov/auth/me'),
}

// ---- Shared platform types (mirror backend schemas) ----

export interface Road {
  id: string
  name: string
  code: string
  district_id: string
  road_type: string
  length_km: number
  lanes: number
  polyline: [number, number][]
  health_score: number
  traffic_score: number
  infra_score: number
  safety_score: number
  risk_level: 'low' | 'medium' | 'high' | 'critical'
  avg_daily_traffic: number
  accident_count_year: number
  status: string
}

export interface District {
  id: string
  name: string
  code: string
  population: number
  area_sq_km: number
  lat: number
  lng: number
  status: string
}

export interface Camera {
  id: string
  name: string
  code: string
  road_id: string | null
  district_id: string
  source_type: string
  lat: number
  lng: number
  resolution: string
  status: string
  last_heartbeat_at: string | null
}

export interface Department {
  id: string
  name: string
  code: string
  head_officer: string
  contact: string
  description: string
  status: string
}

export interface Facility {
  id: string
  name: string
  facility_type: 'hospital' | 'police' | 'fire'
  district_id: string
  lat: number
  lng: number
  contact: string
  capacity: string
  status: string
}

export type Severity = 'low' | 'medium' | 'high' | 'critical'
