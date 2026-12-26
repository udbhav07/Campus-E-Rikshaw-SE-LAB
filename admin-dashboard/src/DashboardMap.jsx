import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { useOutletContext } from 'react-router-dom';
import { api } from './api';

const CAMPUS_CENTER = [23.8149, 86.4426]; // [lat, lng] of IIT (ISM) Dhanbad
const CAMPUS_ZOOM = 16; // the whole campus fits on screen

const STATUS_ORDER = ['REQUESTED', 'ACCEPTED', 'ARRIVED', 'ONGOING', 'COMPLETED', 'CANCELLED'];

const driverIcon = L.icon({ iconUrl: '/favicon.svg', iconSize: [30, 30] });

// Draws the road route between two points, the same route the driver sees.
function RealtimePolyline({ startLoc, endLoc, color }) {
    const [route, setRoute] = useState([]);
    const [startLat, startLng] = startLoc;
    const [endLat, endLng] = endLoc;

    // Depends on the numbers, not the arrays: new arrays arrive on every render and would reload the route each time.
    useEffect(() => {
        fetch(`https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`)
            .then(res => res.json())
            .then(data => {
                if (data.routes && data.routes[0]) {
                    const coords = data.routes[0].geometry.coordinates;
                    setRoute(coords.map(c => [c[1], c[0]]));
                }
            })
            .catch(console.error);
    }, [startLat, startLng, endLat, endLng]);

    if (route.length === 0) {
        // Fallback to straight line while loading
        return <Polyline positions={[startLoc, endLoc]} color={color} weight={5} dashArray="10, 10" opacity={0.5} />;
    }
    
    return <Polyline positions={route} color={color} weight={6} opacity={0.9} />;
}

export default function DashboardMap() {
  // Use context passed from App.jsx socket setup
  const { drivers } = useOutletContext(); 
  const [activeRides, setActiveRides] = useState([]);

  useEffect(() => {
     const fetchActive = () => {
         api('/api/rides/active')
            .then(setActiveRides)
            .catch(console.error);
     };
     fetchActive();
     const intv = setInterval(fetchActive, 5000);
     return () => clearInterval(intv);
  }, []);

  return (
    <div className="page map-page">
      <div className="page-title">
        <h1>Live map</h1>
        <p>Drivers online: {Object.keys(drivers).length}</p>
      </div>

      <div className="map-row">
        <MapContainer center={CAMPUS_CENTER} zoom={CAMPUS_ZOOM} className="map-container" zoomControl={false}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          
          {Object.entries(drivers).map(([id, loc]) => {
              const activeRideForDriver = activeRides.find(r => r.driverId && r.driverId.firebaseUid === id || r.driverId && r.driverId._id === id); 
              
              return (
                <Marker key={id} position={loc} icon={driverIcon}>
                    <Popup>
                      Driver ID: {id.substring(0,6)} <br/>
                      Status: {activeRideForDriver ? activeRideForDriver.status : 'No ride'}
                    </Popup>
                </Marker>
              );
          })}

          {/* Draw Polylines for Active Rides from driver to destination */}
          {activeRides.map(ride => {
               if (!ride.driverId) return null;
               
               if (ride.status === 'ONGOING') {
                   const matchingId = Object.keys(drivers).find(driverIdString => ride.driverId._id === driverIdString || ride.driverId.firebaseUid === driverIdString);
                   const driverLoc = drivers[matchingId];
                   if (driverLoc && ride.dropLocation) {
                       return <RealtimePolyline key={`poly_ongo_${ride._id}`} startLoc={driverLoc} endLoc={[ride.dropLocation.coordinates[1], ride.dropLocation.coordinates[0]]} color="var(--danger)" />;
                   }
               }
               if (ride.status === 'ACCEPTED' || ride.status === 'ARRIVED') {
                   const matchingId = Object.keys(drivers).find(driverIdString => ride.driverId._id === driverIdString || ride.driverId.firebaseUid === driverIdString);
                   const driverLoc = drivers[matchingId];
                   if (driverLoc && ride.pickupLocation) {
                       return <RealtimePolyline key={`poly_acc_${ride._id}`} startLoc={driverLoc} endLoc={[ride.pickupLocation.coordinates[1], ride.pickupLocation.coordinates[0]]} color="var(--primary)" />;
                   }
               }
               return null;
          })}
        </MapContainer>

        <div className="trip-list">
            <h2>Trips</h2>
            {activeRides.length === 0 && <p className="muted">No trips right now.</p>}

            {[...activeRides]
              .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
              .map((ride) => (
                <div key={ride._id} className="trip">
                   <p className={ride.status === 'CANCELLED' ? 'ride-status error' : 'ride-status'}>{ride.status}</p>
                   <p className="small">Driver: {ride.driverId ? ride.driverId.name : 'None yet'}</p>
                   <p className="small muted">Trip {ride._id.slice(-6)}</p>
                </div>
            ))}
        </div>
      </div>
    </div>
  );
}
