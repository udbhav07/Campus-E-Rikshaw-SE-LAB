import React, { useState, useEffect } from 'react';
import { Clock, LogOut, User } from 'lucide-react';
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

  if (authLoading) return <div className="loading">Loading...</div>;

  if (!user) return <Login />;

  return (
    <div className="app-container">
      {view === 'profile' && <Profile onClose={() => setView('map')} />}
      {view === 'history' && <History onClose={() => setView('map')} />}

      <header className="header">
        <span className="app-name">E-Rickshaw Driver</span>
        <button className="header-button" aria-label="History" onClick={() => setView('history')}>
          <Clock size={18} /> <span>History</span>
        </button>
        <button className="header-button" aria-label="Profile" onClick={() => setView('profile')}>
          <User size={18} /> <span>Profile</span>
        </button>
        <button className="header-button" aria-label="Log out" onClick={logout}>
          <LogOut size={18} /> <span>Log out</span>
        </button>
      </header>

      <main className="main">
        <DriverDashboard />
      </main>
    </div>
  );
}

export default App;
