import React, { useState, useEffect } from 'react';
import { CarTaxiFront, LogOut, User as UserIcon, Clock } from 'lucide-react';
import Login from './components/Login';
import Profile from './components/Profile';
import History from './components/History';
import RideBooking from './components/RideBooking';
import { useSocket } from './context/useSocket';
import { auth, onAuthStateChanged, signOut } from './firebaseConfig';

function App() {
  const { isConnected } = useSocket();
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [view, setView] = useState('map'); // 'map', 'profile', 'history'

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
  }, []);

  if (authLoading) return <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center' }}>Loading...</div>;

  if (!user) return <Login />;

  return (
    <div className="app-container">
      {view === 'profile' && <Profile onClose={() => setView('map')} />}
      {view === 'history' && <History onClose={() => setView('map')} />}

      {/* Top Header Floating Pill Layers */}
      <div className="top-header">
        <div className="brand">
          <CarTaxiFront className="brand-icon" size={24} strokeWidth={2.5} />
          <span>Campus Rides</span>
        </div>
        <div className="connection-status">
          <div className="glass-panel" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '8px', borderRadius: '100px', border: '1px solid rgba(255,255,255,0.1)' }}>
             <Clock size={18} style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setView('history')} />
             <UserIcon size={18} style={{ cursor: 'pointer', color: 'var(--text-muted)', marginLeft: 4 }} onClick={() => setView('profile')} />
             <div style={{ width: '1px', height: '16px', background: 'var(--panel-border)', margin: '0 8px' }}></div>
             <div className="pulsing-dot" style={{ backgroundColor: isConnected ? '#00d2ff' : '#ff0055', boxShadow: isConnected ? '0 0 0 rgba(0, 210, 255, 0.4)' : 'none', animation: isConnected ? 'pulse 2s infinite' : 'none' }}></div>
             <span style={{ fontSize: '14px', fontWeight: '700', color: isConnected ? '#fff' : 'var(--text-muted)' }}>{isConnected ? 'Live' : 'Offline'}</span>
             <LogOut size={16} style={{ marginLeft: '12px', cursor: 'pointer', color: 'var(--danger)' }} onClick={() => signOut(auth)} />
          </div>
        </div>
      </div>

      <RideBooking />
    </div>
  );
}

export default App;
