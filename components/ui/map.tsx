'use client';

import { useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';

interface MapEvent {
  geo?: { lat: number | string; lng: number | string };
  geoLocation?: { lat: number | string; lng: number | string };
  type: string;
  actorName: string;
  timestamp: string;
  notes?: string;
  metadata?: Record<string, string | undefined>;
}

interface MapProps {
  events: MapEvent[];
  className?: string;
}

interface JourneyPoint {
  event: MapEvent;
  lat: number;
  lng: number;
  step: number;
}

function toValidCoordinate(event: MapEvent): { lat: number; lng: number } | null {
  const raw = event.geoLocation || event.geo;
  if (!raw) return null;

  const lat = typeof raw.lat === 'string' ? Number.parseFloat(raw.lat) : raw.lat;
  const lng = typeof raw.lng === 'string' ? Number.parseFloat(raw.lng) : raw.lng;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { lat, lng };
}

function getJourneyPoints(events: MapEvent[]): JourneyPoint[] {
  return events
    .map((event, index) => {
      const point = toValidCoordinate(event);
      return point ? { event, lat: point.lat, lng: point.lng, step: index + 1 } : null;
    })
    .filter((point): point is JourneyPoint => point !== null);
}

function getCenter(points: JourneyPoint[]) {
  if (points.length === 0) {
    return { lat: 28.6139, lng: 77.209 };
  }

  return {
    lat: points.reduce((sum, point) => sum + point.lat, 0) / points.length,
    lng: points.reduce((sum, point) => sum + point.lng, 0) / points.length,
  };
}

function SimpleMap({ events, className = '' }: MapProps) {
  const points = getJourneyPoints(events);

  if (points.length === 0) {
    return (
      <div className={`bg-gray-100 rounded-lg flex items-center justify-center ${className}`}>
        <p className="text-gray-500">No valid location data available</p>
      </div>
    );
  }

  const center = getCenter(points);

  return (
    <div className={`bg-gray-100 rounded-lg flex flex-col items-center justify-center p-4 ${className}`}>
      <div className="text-center mb-4">
        <h3 className="font-semibold text-lg mb-2">Journey Locations</h3>
        <p className="text-sm text-gray-600">Interactive map temporarily unavailable</p>
      </div>

      <div className="space-y-2 w-full max-w-md">
        {points.map(({ event, lat, lng, step }) => (
          <div key={`${event.timestamp}-${step}`} className="bg-white rounded-lg p-3 shadow-sm">
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium text-sm">{event.type}</span>
              <span className="text-xs text-gray-500">Step {step}</span>
            </div>
            <div className="text-xs text-gray-600">
              <div>Location: {lat.toFixed(6)}, {lng.toFixed(6)}</div>
              <div>Actor: {event.actorName}</div>
              <div>Date: {new Date(event.timestamp).toLocaleDateString()}</div>
            </div>
            {(event.notes || event.metadata?.remarks) && (
              <div className="text-xs text-gray-700 mt-1">
                {event.notes || event.metadata?.remarks}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 text-center">
        <a
          href={`https://www.google.com/maps?q=${center.lat},${center.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-800 text-sm underline"
        >
          View journey center on Google Maps
        </a>
      </div>
    </div>
  );
}

const DynamicMap = dynamic(
  () =>
    Promise.all([import('react-leaflet'), import('leaflet')])
      .then(([reactLeaflet, leaflet]) => {
        const { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } = reactLeaflet;
        const { divIcon, latLngBounds } = leaflet;

        function FitJourneyBounds({ points }: { points: JourneyPoint[] }) {
          const map = useMap();

          useEffect(() => {
            window.setTimeout(() => map.invalidateSize(), 100);

            if (points.length === 1) {
              map.setView([points[0].lat, points[0].lng], 14);
              return;
            }

            if (points.length > 1) {
              const bounds = latLngBounds(points.map((point) => [point.lat, point.lng] as [number, number]));
              map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
            }
          }, [map, points]);

          return null;
        }

        return function LeafletMap({ events, className = '' }: MapProps) {
          const points = useMemo(() => getJourneyPoints(events), [events]);
          const center = getCenter(points);
          const positions = points.map((point) => [point.lat, point.lng] as [number, number]);

          if (points.length === 0) {
            return <SimpleMap events={events} className={className} />;
          }

          return (
            <div className={className}>
              <MapContainer
                center={[center.lat, center.lng]}
                zoom={points.length === 1 ? 14 : 8}
                className="h-full w-full rounded-lg"
                style={{ height: '400px', width: '100%' }}
                scrollWheelZoom={false}
              >
                <FitJourneyBounds points={points} />
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {points.map(({ event, lat, lng, step }) => {
                  const markerIcon = divIcon({
                    className: '',
                    html: `<span style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:#047857;color:white;font-size:12px;font-weight:700;border:2px solid white;box-shadow:0 2px 8px rgba(15,23,42,.25);">${step}</span>`,
                    iconSize: [28, 28],
                    iconAnchor: [14, 14],
                    popupAnchor: [0, -14],
                  });

                  return (
                    <Marker key={`${event.timestamp}-${step}`} position={[lat, lng]} icon={markerIcon}>
                      <Popup>
                        <div className="p-2">
                          <h3 className="font-semibold">{step}. {event.type}</h3>
                          <p className="text-sm text-gray-600">{event.actorName}</p>
                          <p className="text-xs text-gray-500">{lat.toFixed(6)}, {lng.toFixed(6)}</p>
                          {event.notes && <p className="text-sm">{event.notes}</p>}
                          {event.metadata?.remarks && <p className="text-sm">{event.metadata.remarks}</p>}
                          <p className="text-xs text-gray-500">
                            {new Date(event.timestamp).toLocaleDateString()}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}

                {positions.length > 1 && (
                  <Polyline
                    positions={positions}
                    color="#047857"
                    weight={4}
                    opacity={0.75}
                  />
                )}
              </MapContainer>
            </div>
          );
        };
      })
      .catch(() => function FallbackMap(props: MapProps) {
        return <SimpleMap {...props} />;
      }),
  {
    ssr: false,
    loading: () => <SimpleMap events={[]} className="h-96" />,
  },
);

export default function TraceabilityMap(props: MapProps) {
  return <DynamicMap {...props} />;
}
