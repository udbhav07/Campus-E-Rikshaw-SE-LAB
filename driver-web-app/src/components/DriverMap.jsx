import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';

const rickshawIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-gold.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});

// GeoJSON stores [lng, lat]; Leaflet wants [lat, lng].
const toLatLng = ([lng, lat]) => [lat, lng];

/**
 * The driver's map: own position, plus the marker and road route to the next stop during a ride.
 */
export default function DriverMap({ location, activeRide }) {
  const [route, setRoute] = useState([]);

  const status = activeRide?.status;
  const isDriving = status === 'ACCEPTED' || status === 'ONGOING'; // at ARRIVED the driver is waiting

  // Load the road route from our position to the pickup, then to the drop point.
  useEffect(() => {
    if (!activeRide || !isDriving) return;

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
    // Changing the key redraws the map, which keeps it centred on the driver.
    <MapContainer key={location.toString()} center={location} zoom={16} className="map-container" zoomControl={false}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Marker position={location} icon={rickshawIcon}>
        <Popup>You are here</Popup>
      </Marker>
      {isDriving && route.length > 0 && <Polyline positions={route} color="#00df82" weight={6} opacity={0.9} />}
      {activeRide && status !== 'ONGOING' && (
        <Marker position={toLatLng(activeRide.pickupLocation.coordinates)}><Popup>Pickup</Popup></Marker>
      )}
      {status === 'ONGOING' && (
        <Marker position={toLatLng(activeRide.dropLocation.coordinates)}><Popup>Dropoff</Popup></Marker>
      )}
    </MapContainer>
  );
}
