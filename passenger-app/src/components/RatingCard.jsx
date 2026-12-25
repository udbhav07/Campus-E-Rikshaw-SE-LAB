import React, { useState } from 'react';

const STARS = [1, 2, 3, 4, 5];

/**
 * Asks the passenger to rate the completed ride.
 */
export default function RatingCard({ driverName, onSubmit }) {
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');

  return (
    <div className="animate-fade-in" style={{ textAlign: 'center', padding: '16px 0' }}>
      <h2 style={{ color: 'var(--primary)', marginBottom: '12px', fontSize: '28px' }}>You have arrived!</h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '16px' }}>How was your trip with {driverName}?</p>

      <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginBottom: '28px' }}>
        {STARS.map((star) => (
          <span key={star} onClick={() => setRating(star)} style={{ fontSize: '40px', cursor: 'pointer', color: star <= rating ? '#ffcc00' : 'var(--panel-border)', textShadow: star <= rating ? '0 0 16px rgba(255, 204, 0, 0.4)' : 'none', transition: 'all 0.2s' }}>
            ★
          </span>
        ))}
      </div>
      <div className="input-group" style={{ marginBottom: '24px' }}>
        <input
          type="text"
          placeholder="Leave a comment (optional)"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
        />
      </div>
      <button className="btn-primary" onClick={() => onSubmit({ rating, feedback })}>Submit Feedback</button>
    </div>
  );
}
