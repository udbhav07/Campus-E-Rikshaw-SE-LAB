import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { ROUTE_UPDATE_METERS } from '../config';

const pickupIcon = L.divIcon({ className: 'dot dot-pickup', iconSize: [18, 18] });
const dropoffIcon = L.divIcon({ className: 'dot dot-dropoff', iconSize: [18, 18] });
const driverIcon = L.icon({ iconUrl: '/favicon.svg', iconSize: [30, 30] });

const CAMPUS_CENTER = [23.8149, 86.4426]; // [lat, lng] of IIT (ISM) Dhanbad, shown until we know the position

// GeoJSON stores [lng, lat]; Leaflet wants [lat, lng].
const toLatLng = ([lng, lat]) => [lat, lng];

// Moves the map whenever the position changes.
function MapFocus({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(position);
  }, [map, position]);
  return null;
}

/**
 * The driver's map: own position, plus the marker and road route to the next stop during a ride.
 */
export default function DriverMap({ location, activeRide }) {
  const [route, setRoute] = useState([]);
  const lastRequest = useRef(null); // { rideId, status, location } of the last route we asked for

  const status = activeRide?.status;
  const isDriving = status === 'ACCEPTED' || status === 'ONGOING'; // at ARRIVED the driver is waiting

  // Load the road route from our position to the pickup, then to the drop point.
  useEffect(() => {
    if (!activeRide || !isDriving || !location) return;

    // A new ride or stop needs a new route right away; otherwise wait until the driver has moved far enough.
    const last = lastRequest.current;
    const isSameStop = last?.rideId === activeRide._id && last.status === status;
    if (isSameStop && L.latLng(last.location).distanceTo(location) < ROUTE_UPDATE_METERS) return;
    lastRequest.current = { rideId: activeRide._id, status, location };

    const target = status === 'ONGOING' ? activeRide.dropLocation : activeRide.pickupLocation;
    const [targetLng, targetLat] = target.coordinates;
    fetch(`https://router.project-osrm.org/route/v1/driving/${location[1]},${location[0]};${targetLng},${targetLat}?overview=full&geometries=geojson`)
      .then((res) => res.json())
      .then((data) => {
        if (data.routes && data.routes[0]) setRoute(data.routes[0].geometry.coordinates.map(toLatLng));
      })
      .catch(console.error);
  }, [activeRide, status, isDriving, location]);

  return (
    <MapContainer center={location ?? CAMPUS_CENTER} zoom={16} className="map-container" zoomControl={false}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <MapFocus position={location} />
      {location && <Marker position={location} icon={driverIcon}><Popup>You are here</Popup></Marker>}
      {isDriving && route.length > 0 && <Polyline positions={route} color="var(--primary)" weight={5} opacity={0.8} />}
      {activeRide && status !== 'ONGOING' && (
        <Marker position={toLatLng(activeRide.pickupLocation.coordinates)} icon={pickupIcon}><Popup>Pickup</Popup></Marker>
      )}
      {status === 'ONGOING' && (
        <Marker position={toLatLng(activeRide.dropLocation.coordinates)} icon={dropoffIcon}><Popup>Destination</Popup></Marker>
      )}
    </MapContainer>
  );
}
