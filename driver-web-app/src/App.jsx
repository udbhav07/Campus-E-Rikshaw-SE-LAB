import React, { useState, useEffect } from 'react';
import { CarTaxiFront, LogOut, User as UserIcon, Clock } from 'lucide-react';
import Login from './components/Login';
import Profile from './components/Profile';
import History from './components/History';
import DriverDashboard from './components/DriverDashboard';
import { auth, onAuthStateChanged, signOut } from './firebaseConfig';

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [view, setView] = useState('map'); // 'map', 'profile', 'history'

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
  }, []);

  const logout = () => {
    sessionStorage.clear(); // the next driver on this device must start offline
    signOut(auth);
  };

  if (authLoading) return <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center' }}>Loading...</div>;

  if (!user) return <Login />;

  return (
    <div className="app-container">
      {view === 'profile' && <Profile onClose={() => setView('map')} />}
      {view === 'history' && <History onClose={() => setView('map')} />}

      {/* Top Header Layer */}
      <div className="top-header">
        <div className="brand">
          <CarTaxiFront size={28} style={{ color: 'var(--primary)' }} />
          Driver Terminal
          <div style={{ marginLeft: 12, display: 'flex', gap: 16, borderLeft: '1px solid var(--panel-border)', paddingLeft: 16 }}>
            <Clock size={20} onClick={() => setView('history')} style={{ cursor: 'pointer', color: 'var(--text-muted)' }} />
            <UserIcon size={20} onClick={() => setView('profile')} style={{ cursor: 'pointer', color: 'var(--text-muted)' }} />
            <LogOut size={20} onClick={logout} style={{ cursor: 'pointer', color: 'var(--danger)' }} />
          </div>
        </div>
      </div>

      <DriverDashboard />
    </div>
  );
}

export default App;
