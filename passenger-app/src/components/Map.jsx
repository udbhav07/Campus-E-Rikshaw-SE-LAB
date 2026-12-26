import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { useSocket } from '../context/useSocket';
import { CAMPUS_CENTER, CAMPUS_ZOOM } from '../campus';

const pickupIcon = L.divIcon({ className: 'dot dot-pickup', iconSize: [18, 18] });
const dropoffIcon = L.divIcon({ className: 'dot dot-dropoff', iconSize: [18, 18] });
const userIcon = L.divIcon({ className: 'dot dot-user', iconSize: [18, 18] });
const driverIcon = L.icon({ iconUrl: '/favicon.svg', iconSize: [30, 30] });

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
            {pickup && <Marker position={pickup} icon={pickupIcon}><Popup>Pickup</Popup></Marker>}
            {dropoff && <Marker position={dropoff} icon={dropoffIcon}><Popup>Destination</Popup></Marker>}
        </React.Fragment>
    );
}

// Moves the map whenever the position changes.
function MapFocus({ position }) {
    const map = useMap();
    useEffect(() => {
        if (position) map.setView(position);
    }, [map, position]);
    return null;
}

export default function AppMap({
    userLocation, focus, pickup, setPickup, dropoff, setDropoff, selectingMode, activeRide, assignedDriver,
}) {
    const { socket, isConnected } = useSocket();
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

    // The server only sends drivers near this place. It forgets the place when the connection drops,
    // so this runs again after every reconnect.
    const watchedPosition = pickup ?? userLocation ?? CAMPUS_CENTER;
    useEffect(() => {
        if (isConnected) socket.emit('WATCH_DRIVERS', { location: [watchedPosition.lat, watchedPosition.lng] });
    }, [socket, isConnected, watchedPosition]);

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
            <MapFocus position={focus} />
            {userLocation && <Marker position={userLocation} icon={userIcon}><Popup>You are here</Popup></Marker>}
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
                          <strong>{assignedDriver?.firebaseUid === id ? "Your driver" : "E-rickshaw"}</strong>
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
