import React, { useState, useEffect, useRef, useCallback } from 'react';
import AppMap from './Map';
import BookingForm from './BookingForm';
import SearchingCard from './SearchingCard';
import DriverCard from './DriverCard';
import RatingCard from './RatingCard';
import { useSocket } from '../context/useSocket';
import { api } from '../api';

const NO_DRIVER_TIMEOUT_MS = 3 * 60 * 1000;
const DRIVER_ASSIGNED_STATUSES = ['ACCEPTED', 'ARRIVED', 'ONGOING'];

// GeoJSON stores [lng, lat]; the map needs { lat, lng }.
const toLatLng = ({ coordinates: [lng, lat] }) => ({ lat, lng });
const toPoint = ({ lat, lng }) => ({ type: 'Point', coordinates: [lng, lat] });

// /api/rides/current returns the driver as a user; give it the same shape as driverInfo in ride updates.
const toDriverInfo = (driver) => driver && {
  name: driver.name,
  vehicle: driver.campusId,
  firebaseUid: driver.firebaseUid,
};

/**
 * The map and the card below it: choosing places, requesting a ride, following it and rating it.
 */
export default function RideBooking() {
  const { socket, isConnected } = useSocket();
  const [pickup, setPickup] = useState(null);
  const [pickupText, setPickupText] = useState('');
  const [dropoff, setDropoff] = useState(null);
  const [dropoffText, setDropoffText] = useState('');
  const [selectingMode, setSelectingMode] = useState('pickup');
  const [isSending, setIsSending] = useState(false);
  const [activeRide, setActiveRide] = useState(null);
  const [assignedDriver, setAssignedDriver] = useState(null);
  const rideCancelledHere = useRef(null); // id of the ride this tab cancelled, so we don't announce it to ourselves

  const choosePickup = (position, label) => {
    if (activeRide) return; // the route can't change during a ride
    setPickup(position);
    setPickupText(label);
  };

  const chooseDropoff = (position, label) => {
    if (activeRide) return;
    setDropoff(position);
    setDropoffText(label);
  };

  const resetBooking = () => {
    setActiveRide(null);
    setAssignedDriver(null);
    setPickup(null);
    setPickupText('');
    setDropoff(null);
    setDropoffText('');
    setSelectingMode('pickup');
  };

  // Lets restoreRide see which ride is on screen without running again on every change.
  const shownRide = useRef(null);
  useEffect(() => {
    shownRide.current = activeRide;
  }, [activeRide]);

  // Asks the server what happened to our ride and shows it.
  const restoreRide = useCallback(async () => {
    const showRide = (ride) => {
      setActiveRide(ride);
      setAssignedDriver(toDriverInfo(ride.driverId));
      setPickup(toLatLng(ride.pickupLocation));
      setDropoff(toLatLng(ride.dropLocation));
    };

    try {
      const currentRide = await api('/api/rides/current');
      if (currentRide) return showRide(currentRide);

      // A completed ride stays on screen: it is waiting for a rating.
      if (!shownRide.current || shownRide.current.status === 'COMPLETED') return;

      // The ride on screen ended while we were disconnected. Find out how.
      const history = await api('/api/rides/history');
      const endedRide = history.find((ride) => ride._id === shownRide.current?._id);
      if (endedRide && endedRide.status !== 'CANCELLED') return showRide(endedRide);
      resetBooking();
      alert('Ride was cancelled.');
    } catch (err) {
      alert(`Could not load your ride: ${err.message}. Please reload the page.`);
    }
  }, []);

  // Runs after a page reload, and after a reconnect because we may have missed updates.
  useEffect(() => {
    if (isConnected) restoreRide();
  }, [isConnected, restoreRide]);

  // Live updates about our ride
  useEffect(() => {
    if (!socket) return;

    const handleRideUpdate = ({ ride, driverInfo }) => {
      if (ride.status !== 'CANCELLED') {
        setActiveRide(ride);
        setAssignedDriver(driverInfo);
        return;
      }
      if (ride._id === rideCancelledHere.current) return;
      resetBooking();
      alert('Ride was cancelled.');
    };

    socket.on('RIDE_STATUS_UPDATED', handleRideUpdate);
    return () => socket.off('RIDE_STATUS_UPDATED', handleRideUpdate);
  }, [socket]);

  // useCallback keeps this the same function on every render, so the timer effect below doesn't restart.
  const cancelRide = useCallback(async (rideId) => {
    rideCancelledHere.current = rideId;
    try {
      await api(`/api/rides/${rideId}/status`, { method: 'PUT', body: { status: 'CANCELLED' } });
      resetBooking();
      return true;
    } catch (err) {
      rideCancelledHere.current = null;
      console.error('Could not cancel the ride:', err);
      return false;
    }
  }, []);

  const handleCancelClick = async () => {
    if (activeRide.status === 'ONGOING' && !confirm('Your trip has already started. Cancel it anyway?')) return;

    const wasCancelled = await cancelRide(activeRide._id);
    if (!wasCancelled) alert('Could not cancel the ride. Please try again.');
  };

  // Give up when no driver accepts in time. The timer is cleared as soon as the ride changes.
  const waitingRideId = activeRide?.status === 'REQUESTED' ? activeRide._id : null;
  useEffect(() => {
    if (!waitingRideId) return;

    const giveUp = async () => {
      try {
        // Without a connection we may not know that a driver accepted, so ask before cancelling.
        const ride = await api('/api/rides/current');
        if (ride?.status !== 'REQUESTED') return restoreRide();
      } catch (err) {
        console.error('Could not check the ride:', err);
        return alert('No driver has accepted yet. Please check your connection.');
      }
      const wasCancelled = await cancelRide(waitingRideId);
      if (wasCancelled) {
        alert('No drivers are currently available. Please try again later.');
      } else {
        restoreRide(); // a driver accepted at the last moment
      }
    };
    const timer = setTimeout(giveUp, NO_DRIVER_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [waitingRideId, cancelRide, restoreRide]);

  const requestRide = async () => {
    if (!pickup || !dropoff) return alert('Select pickup and dropoff on the map!');

    setIsSending(true);
    try {
      const ride = await api('/api/rides/request', {
        method: 'POST',
        body: { pickupLocation: toPoint(pickup), dropLocation: toPoint(dropoff) },
      });
      // A fast driver may have accepted before this response arrived; don't overwrite that newer update.
      setActiveRide((shownRide) => shownRide ?? ride);
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSending(false);
    }
  };

  const submitRating = async (ratingInput) => {
    try {
      await api(`/api/rides/${activeRide._id}/rating`, { method: 'PUT', body: ratingInput });
      resetBooking();
      alert('Thanks for your feedback!');
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <>
      <AppMap
        pickup={pickup} setPickup={(position) => choosePickup(position, 'Pickup selected on map')}
        dropoff={dropoff} setDropoff={(position) => chooseDropoff(position, 'Destination selected on map')}
        selectingMode={selectingMode}
        activeRide={activeRide}
        assignedDriver={assignedDriver}
      />

      <div className="booking-card glass-panel">
        {!activeRide && (
          <BookingForm
            pickupText={pickupText} setPickupText={setPickupText} choosePickup={choosePickup}
            dropoffText={dropoffText} setDropoffText={setDropoffText} chooseDropoff={chooseDropoff}
            selectingMode={selectingMode} setSelectingMode={setSelectingMode}
            isSending={isSending}
            onRequest={requestRide}
          />
        )}
        {activeRide?.status === 'REQUESTED' && (
          <SearchingCard fare={activeRide.fare} onCancel={handleCancelClick} />
        )}
        {DRIVER_ASSIGNED_STATUSES.includes(activeRide?.status) && assignedDriver && (
          <DriverCard ride={activeRide} driver={assignedDriver} onCancel={handleCancelClick} />
        )}
        {activeRide?.status === 'COMPLETED' && (
          <RatingCard driverName={assignedDriver?.name} onSubmit={submitRating} />
        )}
      </div>
    </>
  );
}
