import React, { useState, useEffect } from 'react';
import { User as UserIcon, Save, X } from 'lucide-react';
import { api } from '../api';

export default function Profile({ onClose }) {
  const [profileData, setProfileData] = useState({ name: '', email: '', campusId: '' });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api('/api/user/me')
      .then((data) => setProfileData({ name: data.name, email: data.email, campusId: data.campusId || '' }))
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
          campusId: profileData.campusId,
        },
      });
      setMessage('Profile updated successfully!');
    } catch (err) {
      setMessage(err.message);
    }
  };

  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'var(--bg-color)', zIndex: 2000, display: 'flex', flexDirection: 'column' }}>
        <div className="top-header" style={{ position: 'relative', top: 0, left: 0, right: 0, padding: '20px', background: 'var(--panel-bg)', borderBottom: '1px solid var(--panel-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '20px', fontWeight: 'bold' }}>
                <UserIcon color="var(--primary)" /> My Profile
            </div>
            <X size={24} style={{ cursor: 'pointer' }} onClick={onClose} />
        </div>

        <div style={{ padding: '32px', maxWidth: '500px', margin: '0 auto', width: '100%' }}>
            {loading ? <p>Loading profile...</p> : (
                <form onSubmit={handleSave} className="glass-panel" style={{ padding: '32px', borderRadius: '16px' }}>
                    {message && <p style={{ color: 'var(--primary)', marginBottom: '16px', fontWeight: 'bold' }}>{message}</p>}
                    
                    <div className="input-group">
                        <label style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '8px', display: 'block' }}>Email (Read Only)</label>
                        <input type="email" value={profileData.email} disabled style={{ opacity: 0.6 }} />
                    </div>

                    <div className="input-group">
                        <label style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '8px', display: 'block' }}>Full Name</label>
                        <input type="text" value={profileData.name} onChange={e => setProfileData({...profileData, name: e.target.value})} />
                    </div>

                    <div className="input-group" style={{ marginBottom: '24px' }}>
                        <label style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '8px', display: 'block' }}>Campus ID (Roll Number)</label>
                        <input type="text" value={profileData.campusId} onChange={e => setProfileData({...profileData, campusId: e.target.value})} placeholder="e.g., 2021BCS001" />
                    </div>

                    <button type="submit" className="btn-primary" style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                        <Save size={20} /> Save Changes
                    </button>
                </form>
            )}
        </div>
    </div>
  );
}
