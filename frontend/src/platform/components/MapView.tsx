import { useMemo, useRef, useState } from 'react'
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'

/** Chennai city center — default viewport for every platform map. */
export const CHENNAI_CENTER: [number, number] = [13.0427, 80.21]

const SEVERITY_COLOR: Record<string, string> = {
  low: '#22c55e',
  medium: '#F59E0B',
  high: '#f97316',
  critical: '#DC2626',
}

const TILE_STYLES = {
  dark: {
    label: 'Road Layer',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
  },
  streets: {
    label: 'Street Layer',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
} as const
type TileStyleKey = keyof typeof TILE_STYLES

export interface MapMarkerDef {
  id: string
  lat: number
  lng: number
  severity?: string
  color?: string
  pulse?: boolean
  /** Popup body. */
  popup?: React.ReactNode
  /** Optional single-character label for fleet-style square markers. */
  label?: string
  /** Camera-style ring marker. */
  camera?: boolean
  /** Free text matched by the map search box (road name, area, ref…). */
  searchText?: string
}

export interface MapLayerDef {
  key: string
  label: string
  color: string
  markers: MapMarkerDef[]
  defaultOn?: boolean
}

function severityIcon(color: string, pulse: boolean): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div class="gov-marker ${pulse ? 'gov-marker-pulse' : ''}" style="width:14px;height:14px;background:${color}"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  })
}

function labelIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div class="gov-fleet-marker" style="width:22px;height:22px;background:${color};color:#fff;font-weight:700">${label}</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}

function cameraIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div class="gov-camera-marker" style="width:18px;height:18px;background:${color}">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="#fff"><path d="M4 7h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm13 3 5-2.5v9L17 14v-4z"/></svg>
    </div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })
}

function clusterIcon(count: number): L.DivIcon {
  const size = count >= 50 ? 40 : count >= 15 ? 34 : 28
  return L.divIcon({
    className: '',
    html: `<div class="gov-cluster" style="width:${size}px;height:${size}px">${count}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

/** Tracks zoom for the grid clusterer. */
function ZoomTracker({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvents({ zoomend: (e) => onZoom(e.target.getZoom()) })
  return null
}

/** Imperative bridge: lets the toolbar fly the map to a search hit. */
function MapController({ ctrl }: { ctrl: React.MutableRefObject<{ flyTo: (lat: number, lng: number, zoom?: number) => void } | null> }) {
  const map = useMap()
  ctrl.current = {
    flyTo: (lat, lng, zoom = 15) => map.flyTo([lat, lng], zoom, { duration: 0.8 }),
  }
  return null
}

/** Grid-based marker clustering (no plugin): groups markers into zoom-scaled cells. */
function clusterMarkers(markers: MapMarkerDef[], zoom: number): Array<{ cluster: true; lat: number; lng: number; count: number; key: string } | (MapMarkerDef & { cluster?: false })> {
  if (zoom >= 14 || markers.length <= 12) return markers
  const cell = 0.5 / Math.pow(2, zoom - 9) // degrees per cell, shrinks as you zoom in
  const buckets = new Map<string, MapMarkerDef[]>()
  for (const m of markers) {
    const key = `${Math.round(m.lat / cell)}:${Math.round(m.lng / cell)}`
    const list = buckets.get(key)
    if (list) list.push(m)
    else buckets.set(key, [m])
  }
  const out: Array<{ cluster: true; lat: number; lng: number; count: number; key: string } | MapMarkerDef> = []
  for (const [key, list] of buckets) {
    if (list.length === 1) {
      out.push(list[0])
    } else {
      out.push({
        cluster: true,
        key,
        count: list.length,
        lat: list.reduce((a, m) => a + m.lat, 0) / list.length,
        lng: list.reduce((a, m) => a + m.lng, 0) / list.length,
      })
    }
  }
  return out as Array<{ cluster: true; lat: number; lng: number; count: number; key: string } | (MapMarkerDef & { cluster?: false })>
}

/**
 * GRSIP standard GIS map (used by every module): dark-themed Leaflet with
 * severity-coloured markers, marker clustering, road/area search, fullscreen,
 * tile-layer switch, toggleable data layers and optional polylines.
 */
export function MapView({
  center = CHENNAI_CENTER,
  zoom = 11.5,
  height = 480,
  markers = [],
  layers,
  polylines = [],
  cluster = true,
  searchable = true,
}: {
  center?: [number, number]
  zoom?: number
  height?: number | string
  markers?: MapMarkerDef[]
  layers?: MapLayerDef[]
  polylines?: Array<{ id: string; positions: [number, number][]; color: string; weight?: number; popup?: React.ReactNode }>
  /** Cluster dense markers while zoomed out (on by default). */
  cluster?: boolean
  /** Show the road/area search box (on by default when markers carry searchText). */
  searchable?: boolean
}) {
  const [layerState, setLayerState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries((layers ?? []).map((l) => [l.key, l.defaultOn !== false])),
  )
  const [tileStyle, setTileStyle] = useState<TileStyleKey>('dark')
  const [fullscreen, setFullscreen] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(zoom)
  const [query, setQuery] = useState('')
  const ctrl = useRef<{ flyTo: (lat: number, lng: number, zoom?: number) => void } | null>(null)

  const visibleMarkers = useMemo(() => {
    const fromLayers = (layers ?? [])
      .filter((l) => layerState[l.key])
      .flatMap((l) => l.markers.map((m) => ({ ...m, color: m.color ?? l.color })))
    return [...markers, ...fromLayers]
  }, [markers, layers, layerState])

  const rendered = useMemo(
    () => (cluster ? clusterMarkers(visibleMarkers, zoomLevel) : visibleMarkers),
    [cluster, visibleMarkers, zoomLevel],
  )

  const searchHits = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 2) return []
    return visibleMarkers
      .filter((m) => (m.searchText ?? '').toLowerCase().includes(q))
      .slice(0, 6)
  }, [query, visibleMarkers])

  const hasSearch = searchable && visibleMarkers.some((m) => m.searchText)
  const tile = TILE_STYLES[tileStyle]

  return (
    <div
      className={`gov-map overflow-hidden border border-gov-line ${
        fullscreen ? 'fixed inset-0 z-[1200] rounded-none' : 'relative rounded-lg'
      }`}
      style={fullscreen ? undefined : { height }}
    >
      <MapContainer center={center} zoom={zoom} style={{ height: '100%', width: '100%' }} preferCanvas>
        <TileLayer key={tileStyle} attribution={tile.attribution} url={tile.url} />
        <ZoomTracker onZoom={setZoomLevel} />
        <MapController ctrl={ctrl} />
        {polylines.map((p) => (
          <Polyline key={p.id} positions={p.positions} pathOptions={{ color: p.color, weight: p.weight ?? 4, opacity: 0.75 }}>
            {p.popup && <Popup>{p.popup}</Popup>}
          </Polyline>
        ))}
        {rendered.map((m) => {
          if ('cluster' in m && m.cluster) {
            return (
              <Marker
                key={`cl-${m.key}`}
                position={[m.lat, m.lng]}
                icon={clusterIcon(m.count)}
                eventHandlers={{ click: () => ctrl.current?.flyTo(m.lat, m.lng, Math.min(zoomLevel + 2.5, 16)) }}
              />
            )
          }
          const mk = m as MapMarkerDef
          const color = mk.color ?? SEVERITY_COLOR[mk.severity ?? 'low'] ?? '#F5A623'
          const icon = mk.camera
            ? cameraIcon(color)
            : mk.label
              ? labelIcon(color, mk.label)
              : severityIcon(color, mk.pulse ?? mk.severity === 'critical')
          return (
            <Marker key={mk.id} position={[mk.lat, mk.lng]} icon={icon}>
              {mk.popup && <Popup>{mk.popup}</Popup>}
            </Marker>
          )
        })}
      </MapContainer>

      {/* ---------- Top-left: search ---------- */}
      {hasSearch && (
        <div className="absolute left-3 top-3 z-[1000] w-60">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search road or area…"
            className="gov-input w-full shadow-lg"
          />
          {searchHits.length > 0 && (
            <div className="gov-card mt-1 overflow-hidden p-1">
              {searchHits.map((h) => (
                <button
                  key={h.id}
                  onClick={() => { ctrl.current?.flyTo(h.lat, h.lng); setQuery('') }}
                  className="block w-full truncate rounded px-2.5 py-1.5 text-left text-[12px] text-gov-muted transition-colors hover:bg-white/5 hover:text-gov-text"
                >
                  {h.searchText}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------- Top-right: controls + data layers ---------- */}
      <div className="absolute right-3 top-3 z-[1000] flex flex-col items-end gap-2">
        <div className="flex gap-1.5">
          <button
            onClick={() => setTileStyle((s) => (s === 'dark' ? 'streets' : 'dark'))}
            className="gov-btn gov-btn-ghost bg-gov-panel px-2.5 py-1.5 text-[11px] shadow-lg"
            title="Switch base layer"
          >
            {TILE_STYLES[tileStyle === 'dark' ? 'streets' : 'dark'].label}
          </button>
          <button
            onClick={() => setFullscreen((v) => !v)}
            className="gov-btn gov-btn-ghost bg-gov-panel px-2.5 py-1.5 shadow-lg"
            title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {fullscreen
                ? <path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5" />
                : <path d="M3 8V3h5M21 8V3h-5M3 16v5h5M21 16v5h-5" />}
            </svg>
          </button>
        </div>

        {layers && layers.length > 0 && (
          <div className="gov-card w-44 p-2 shadow-lg">
            <div className="gov-section-title px-1 pb-1">Map Layers</div>
            {layers.map((l) => (
              <label
                key={l.key}
                className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[12px] text-gov-muted transition-colors hover:bg-white/5"
              >
                <input
                  type="checkbox"
                  checked={layerState[l.key] ?? true}
                  onChange={(e) => setLayerState((s) => ({ ...s, [l.key]: e.target.checked }))}
                  className="accent-blue-500"
                />
                <span className="gov-dot" style={{ background: l.color }} />
                {l.label}
                <span className="ml-auto text-[10.5px] text-gov-faint">{l.markers.length}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen escape hint */}
      {fullscreen && (
        <button
          onClick={() => setFullscreen(false)}
          className="gov-btn gov-btn-primary absolute bottom-5 left-1/2 z-[1000] -translate-x-1/2 shadow-xl"
        >
          Exit Fullscreen
        </button>
      )}
    </div>
  )
}

/** Simple density "heat" ring for black-spot style visualization (no plugin needed). */
export function HeatCircle({
  lat,
  lng,
  intensity,
  popup,
}: {
  lat: number
  lng: number
  /** 0..1 — controls radius and opacity. */
  intensity: number
  popup?: React.ReactNode
}) {
  return (
    <>
      <CircleMarker
        center={[lat, lng]}
        radius={10 + intensity * 26}
        pathOptions={{ color: 'transparent', fillColor: '#DC2626', fillOpacity: 0.12 + intensity * 0.25 }}
      />
      <CircleMarker
        center={[lat, lng]}
        radius={5 + intensity * 10}
        pathOptions={{ color: '#DC2626', weight: 1, fillColor: '#f97316', fillOpacity: 0.5 }}
      >
        {popup && <Popup>{popup}</Popup>}
      </CircleMarker>
    </>
  )
}
