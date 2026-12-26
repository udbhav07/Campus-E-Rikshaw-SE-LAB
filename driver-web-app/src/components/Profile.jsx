import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { api } from '../api';

export default function Profile({ onClose }) {
  const [profileData, setProfileData] = useState({ name: '', email: '', vehicle: '' });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api('/api/user/me')
      .then((data) => setProfileData({ name: data.name, email: data.email, vehicle: data.campusId || '' }))
      .catch((err) => setMessage(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api('/api/user/me', {
        method: 'PUT',
        body: {
          name: profileData.name,
          campusId: profileData.vehicle, // for drivers, campusId holds the vehicle details
        },
      });
      setMessage('Profile saved.');
    } catch (err) {
      setMessage(err.message);
    }
  };

  return (
    <div className="page">
      <header className="header">
        <h1 className="app-name">Profile</h1>
        <button className="header-button" aria-label="Close" onClick={onClose}>
          <X size={20} />
        </button>
      </header>

      <div className="page-content">
        {loading ? <p>Loading profile...</p> : (
          <form className="form" onSubmit={handleSave}>
            {message && <p role="status">{message}</p>}
            <label className="field">
              Email (can't be changed)
              <input className="input" type="email" value={profileData.email} disabled />
            </label>
            <label className="field">
              Full name
              <input
                className="input" type="text" value={profileData.name}
                onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
              />
            </label>
            <label className="field">
              Vehicle
              <input
                className="input" type="text" placeholder="e.g. Green rickshaw, JH-10-1234" value={profileData.vehicle}
                onChange={(e) => setProfileData({ ...profileData, vehicle: e.target.value })}
              />
            </label>
            <button type="submit" className="button">Save</button>
          </form>
        )}
      </div>
    </div>
  );
}
