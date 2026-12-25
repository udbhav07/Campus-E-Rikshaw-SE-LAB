import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './Layout';
import DashboardMap from './DashboardMap';
import Analytics from './Analytics';
import Drivers from './Drivers';
import { useSocket } from './context/useSocket';

/**
 * The dashboard pages. Collects live driver positions here so they survive switching pages.
 */
export default function Dashboard() {
  const { socket, isConnected } = useSocket();
  const [drivers, setDrivers] = useState({}); // driver's Firebase uid -> [lat, lng]

  useEffect(() => {
    if (!socket) return;

    const clearDrivers = () => setDrivers({}); // the server sends the full list again after every connect
    const handleLocation = ({ driverId, location }) => {
      setDrivers((current) => ({ ...current, [driverId]: location }));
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

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout isConnected={isConnected} drivers={drivers} />}>
          <Route index element={<DashboardMap />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="drivers" element={<Drivers />} />
          <Route path="suspensions" element={<Drivers suspensionsOnly={true} />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
