import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Ban, ChartColumn, LogOut, Map, Users } from 'lucide-react';
import { auth, signOut } from './firebaseConfig';

export default function Layout({ isConnected, drivers }) {
  return (
    <div className="dashboard-container">
      <nav className="sidebar">
        <p className="app-name">E-Rickshaw Admin</p>
        <NavLink to="/" className="nav-link" end><Map size={18} /> Live map</NavLink>
        <NavLink to="/analytics" className="nav-link"><ChartColumn size={18} /> Analytics</NavLink>
        <NavLink to="/drivers" className="nav-link"><Users size={18} /> Drivers</NavLink>
        <NavLink to="/suspensions" className="nav-link"><Ban size={18} /> Suspensions</NavLink>

        <div className="sidebar-bottom">
          <p className={isConnected ? 'small muted' : 'small error'}>{isConnected ? 'Connected' : 'Offline'}</p>
          <button className="nav-link" onClick={() => signOut(auth)}><LogOut size={18} /> Sign out</button>
        </div>
      </nav>

      <main className="main-content">
        <Outlet context={{ drivers }} />
      </main>
    </div>
  );
}
