import React, { useState } from 'react';

const STARS = [1, 2, 3, 4, 5];

/**
 * Asks the passenger to rate the completed ride.
 */
export default function RatingCard({ driverName, onSubmit }) {
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');

  return (
    <>
      <h2>You have arrived</h2>
      <p>How was your trip with {driverName}?</p>
      <div>
        {STARS.map((star) => (
          <button
            key={star} aria-label={`${star} out of 5`} aria-pressed={star === rating}
            className={star <= rating ? 'star star-selected' : 'star'} onClick={() => setRating(star)}
          >
            ★
          </button>
        ))}
      </div>
      <input
        className="input" type="text" placeholder="Comment (optional)" aria-label="Comment (optional)"
        value={feedback} onChange={(e) => setFeedback(e.target.value)}
      />
      <button className="button" onClick={() => onSubmit({ rating, feedback })}>Submit rating</button>
    </>
  );
}
