import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import DriverMap from './DriverMap';
import RideRequestModal from './RideRequestModal';
import ActiveRidePanel from './ActiveRidePanel';
import { useSocket } from '../context/useSocket';
import { api } from '../api';

const MIN_MOVE_METERS = 20; // smaller moves are mostly GPS noise
const REQUEST_VISIBLE_MS = 25 * 1000;
const ONLINE_KEY = 'isOnline'; // kept in sessionStorage so a page reload doesn't take the driver offline

/**
 * The driver's main screen: going online, answering ride requests and running the active ride.
 */
export default function DriverDashboard() {
  const { socket, isConnected } = useSocket();
  const [isOnline, setIsOnline] = useState(sessionStorage.getItem(ONLINE_KEY) === 'true');
  const [location, setLocation] = useState(null); // [lat, lng], unknown until the browser reports it
  const [rideRequests, setRideRequests] = useState([]); // waiting requests; the driver sees the first one
  const [activeRide, setActiveRide] = useState(null);

  const rideCancelledHere = useRef(null); // id of the ride this tab cancelled, so we don't announce it to ourselves
  const [accountError, setAccountError] = useState('');
  const [locationError, setLocationError] = useState('');

  // Tell suspended drivers and people without a driver account why nothing works.
  useEffect(() => {
    api('/api/user/me')
      .then((profile) => {
        if (profile.role !== 'DRIVER') setAccountError('This is not a driver account');
      })
      .catch((err) => setAccountError(err.message));
  }, []);

  const changeOnline = (online) => {
    setIsOnline(online);
    sessionStorage.setItem(ONLINE_KEY, online);
    if (!online) {
      socket?.emit('DRIVER_OFFLINE');
      setRideRequests([]);
    }
  };

  const removeRequest = (rideId) => {
    setRideRequests((requests) => requests.filter((request) => request.rideId !== rideId));
  };

  // Load the ride after a page reload, and after a reconnect because we may have missed updates.
  useEffect(() => {
    if (!isConnected) return;

    api('/api/rides/current')
      .then(setActiveRide)
      .catch((err) => alert(`Could not load your ride: ${err.message}. Please reload the page.`));
  }, [isConnected]);

  // Follow our position from login on. This only shows it to the driver; sharing it is done below.
  useEffect(() => {
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const position = [coords.latitude, coords.longitude];
        // Every new location is sent to the server and loads a new route, so skip moves too small to matter.
        setLocation((current) => {
          const hasMoved = !current || L.latLng(current).distanceTo(position) >= MIN_MOVE_METERS;
          return hasMoved ? position : current;
        });
        setLocationError('');
      },
      (err) => setLocationError(err.message),
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // The server forgets us when the connection drops, so this runs again after every reconnect.
  useEffect(() => {
    if (isOnline && isConnected) socket.emit('DRIVER_ONLINE');
  }, [isOnline, isConnected, socket]);

  // Share our position only while online. Must stay below the effect above: the server expects DRIVER_ONLINE first.
  useEffect(() => {
    if (isOnline && isConnected && location) socket.emit('DRIVER_LOCATION_UPDATE', { location });
  }, [isOnline, isConnected, socket, location]);

  // Live events from the server
  useEffect(() => {
    if (!socket) return;

    const handleNewRequest = (newRequest) => {
      setRideRequests((requests) => {
        // The server may send a request again after a reconnect.
        const isKnown = requests.some((request) => request.rideId === newRequest.rideId);
        return isKnown ? requests : [...requests, newRequest];
      });
    };

    const handleRideUpdate = ({ ride }) => {
      // Someone took or cancelled the request we are looking at.
      if (ride.status !== 'REQUESTED') removeRequest(ride._id);
      if (ride.status === 'CANCELLED' && ride._id === activeRide?._id) {
        setActiveRide(null);
        if (ride._id !== rideCancelledHere.current) alert('The ride was cancelled.');
      }
    };

    const handleDisconnect = (reason) => {
      if (reason !== 'io server disconnect') return; // connection problems fix themselves
      setIsOnline(false);
      sessionStorage.removeItem(ONLINE_KEY);
      alert('The server disconnected you. Your account may be suspended; contact the campus admin.');
    };

    socket.on('NEW_RIDE_REQUEST', handleNewRequest);
    socket.on('RIDE_STATUS_UPDATED', handleRideUpdate);
    socket.on('disconnect', handleDisconnect);
    return () => {
      socket.off('NEW_RIDE_REQUEST', handleNewRequest);
      socket.off('RIDE_STATUS_UPDATED', handleRideUpdate);
      socket.off('disconnect', handleDisconnect);
    };
  }, [socket, activeRide]);

  // Hide a request the driver doesn't answer in time.
  const rideRequest = rideRequests[0];
  useEffect(() => {
    if (!rideRequest) return;

    const timer = setTimeout(() => removeRequest(rideRequest.rideId), REQUEST_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [rideRequest]);

  const setRideStatus = (rideId, status) =>
    api(`/api/rides/${rideId}/status`, { method: 'PUT', body: { status } });

  const acceptRide = async () => {
    try {
      const { ride } = await setRideStatus(rideRequest.rideId, 'ACCEPTED');
      setActiveRide(ride);
      setRideRequests([]);
    } catch (err) {
      alert(err.message);
    }
  };

  const advanceRide = async (status) => {
    try {
      const { ride } = await setRideStatus(activeRide._id, status);
      if (status === 'COMPLETED') {
        setActiveRide(null);
        alert('Ride completed.');
      } else {
        setActiveRide(ride);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const cancelRide = async () => {
    if (!confirm('Cancel this ride? The passenger will have to book again.')) return;

    rideCancelledHere.current = activeRide._id;
    try {
      await setRideStatus(activeRide._id, 'CANCELLED');
      setActiveRide(null);
    } catch (err) {
      rideCancelledHere.current = null;
      alert(err.message);
    }
  };

  return (
    <>
      <div className="online-box">
        <label className="online-label">
          <input
            type="checkbox" className="online-checkbox"
            checked={isOnline} onChange={(e) => changeOnline(e.target.checked)}
          />
          {isOnline ? 'You are online' : 'Go online'}
        </label>
        {isOnline && !isConnected && !accountError && <p className="error">Reconnecting...</p>}
        {accountError && <p className="error" role="alert">{accountError}</p>}
        {locationError && (
          <p className="error" role="alert">
            {isOnline ? "Passengers can't see you" : "We can't find your location"}: {locationError}
          </p>
        )}
      </div>

      <DriverMap location={location} activeRide={activeRide} />

      {rideRequest && !activeRide && (
        <RideRequestModal fare={rideRequest.fare} onAccept={acceptRide} onDecline={() => removeRequest(rideRequest.rideId)} />
      )}
      {activeRide && <ActiveRidePanel ride={activeRide} onAdvance={advanceRide} onCancel={cancelRide} />}
    </>
  );
}
