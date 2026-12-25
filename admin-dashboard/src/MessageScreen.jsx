import React from 'react';
import { auth, signOut } from './firebaseConfig';

/**
 * A full-page message with a sign-out button, for people who can't use the dashboard.
 */
export default function MessageScreen({ title, message }) {
  return (
    <div className="login-page">
      <div className="login-card">
        <h1>{title}</h1>
        <p style={{ color: 'var(--text-muted)' }}>{message}</p>
        <button className="login-button" onClick={() => signOut(auth)}>Sign Out</button>
      </div>
    </div>
  );
}
