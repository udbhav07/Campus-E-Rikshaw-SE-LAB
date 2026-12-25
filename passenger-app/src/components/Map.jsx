import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { useSocket } from '../context/useSocket';

const CAMPUS_CENTER = [23.8149, 86.4426]; // [lat, lng] of IIT (ISM) Dhanbad
const CAMPUS_ZOOM = 16; // the whole campus fits on screen

// Custom icons
const customIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const driverIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-gold.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

// Component to handle map clicks for pickup/dropoff
function LocationMarker({ pickup, setPickup, dropoff, setDropoff, selectingMode }) {
    useMapEvents({
        click(e) {
            if (selectingMode === 'pickup') {
                setPickup(e.latlng);
            } else if (selectingMode === 'dropoff') {
                setDropoff(e.latlng);
            }
        },
    });

    return (
        <React.Fragment>
            {pickup && <Marker position={pickup} icon={customIcon}><Popup>Pickup Location</Popup></Marker>}
            {dropoff && <Marker position={dropoff} icon={customIcon}><Popup>Dropoff Location</Popup></Marker>}
        </React.Fragment>
    );
}

export default function AppMap({ pickup, setPickup, dropoff, setDropoff, selectingMode, activeRide, assignedDriver }) {
    const { socket } = useSocket();
    const [drivers, setDrivers] = useState({});

    // Listen to real-time driver locations
    useEffect(() => {
        if (!socket) return;

        const clearDrivers = () => setDrivers({}); // the server sends the full list again after every connect
        const handleLocation = ({ driverId, location }) => {
            setDrivers((current) => ({ ...current, [driverId]: location })); // location is [lat, lng]
        };
        const handleOffline = ({ driverId }) => {
            setDrivers((current) => {
                const remaining = { ...current };
                delete remaining[driverId];
                return remaining;
            });
        };

        socket.on('connect', clearDrivers);
        socket.on('DRIVER_LOCATION_UPDATE', handleLocation);
        socket.on('DRIVER_OFFLINE', handleOffline);
        return () => {
            socket.off('connect', clearDrivers);
            socket.off('DRIVER_LOCATION_UPDATE', handleLocation);
            socket.off('DRIVER_OFFLINE', handleOffline);
        };
    }, [socket]);

    const [route, setRoute] = useState([]);

    useEffect(() => {
        if (!pickup || !dropoff) return;

        fetch(`https://router.project-osrm.org/route/v1/driving/${pickup.lng},${pickup.lat};${dropoff.lng},${dropoff.lat}?overview=full&geometries=geojson`)
            .then(res => res.json())
            .then(data => {
                if (data.routes && data.routes[0]) {
                    const coords = data.routes[0].geometry.coordinates;
                    // OSRM returns [lng, lat], Leaflet wants [lat, lng]
                    setRoute(coords.map(c => [c[1], c[0]]));
                }
            })
            .catch(console.error);
    }, [pickup, dropoff]);

    // The last route stays in state, so only draw it while both points are chosen.
    const showRoute = pickup && dropoff && route.length > 0;

    return (
        <MapContainer center={CAMPUS_CENTER} zoom={CAMPUS_ZOOM} className="map-container" zoomControl={false}>
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <LocationMarker 
               pickup={pickup} setPickup={setPickup} 
               dropoff={dropoff} setDropoff={setDropoff} 
               selectingMode={selectingMode} 
            />
            
            {/* Render online drivers */}
            {Object.entries(drivers).map(([id, loc]) => {
                // If ride gets assigned, hide all drivers EXCEPT our driver
                if (activeRide && assignedDriver) {
                    if (assignedDriver.firebaseUid !== id) return null;
                }
                return (
                  <Marker key={id} position={loc} icon={driverIcon}>
                      <Popup>
                          <strong>{assignedDriver?.firebaseUid === id ? "Your Driver" : "Rickshaw"}</strong>
                          {assignedDriver?.firebaseUid === id && <br/>}
                          {assignedDriver?.firebaseUid === id && assignedDriver.name}
                      </Popup>
                  </Marker>
                )
            })}

            {showRoute && <Polyline positions={route} color="var(--primary)" weight={5} opacity={0.8} />}
        </MapContainer>
    );
}
