# Campus E-Rickshaw Ride Booking

[![CI](https://github.com/udbhav07/Campus-E-Rikshaw-SE-LAB/actions/workflows/ci.yml/badge.svg)](https://github.com/udbhav07/Campus-E-Rikshaw-SE-LAB/actions/workflows/ci.yml)

A ride-booking system for the electric rickshaws on a college campus. Students and staff book a ride from a map, nearby drivers get the request in real time, and campus admins manage drivers and watch rides live.

Built for the Software Engineering lab.

## Stack

| Layer | Technologies |
| :--- | :--- |
| Backend | Node.js, Express, MongoDB (Mongoose), Socket.IO, Firebase Admin |
| Web apps | React, Vite, Leaflet, Recharts, Lucide icons |
| Auth | Firebase Auth (email and password) |
| Maps | OpenStreetMap tiles, Nominatim for place search, OSRM for routes |

## Project structure

```bash
├── backend            # REST API and Socket.IO server
├── passenger-app      # web app for students and staff
├── driver-web-app     # web app for drivers
└── admin-dashboard    # web app for campus admins
```

## Features

Passengers set pickup and drop points by tapping the map or searching for a place, request a ride, see the fare (₹10 plus ₹8 per km), and follow the assigned driver on the map. After the trip they rate the driver. Each passenger also has a profile page and a ride history.

Drivers go online to receive requests from passengers within 2 km. If no driver is that close, the request goes to every online driver. A driver who comes online later sees the requests that are still waiting. A driver can accept or decline, then follows an OSRM route to the pickup and on to the destination, marking the ride as arrived, started and completed along the way.

Admins see live driver positions and recent rides on a map, register and suspend drivers, and view a chart of rides per day.

## How it works

- Every API request and live connection carries a Firebase login token. The backend checks it and looks up the user's role in MongoDB: `PASSENGER`, `DRIVER` or `ADMIN`.
- A ride moves through `REQUESTED → ACCEPTED → ARRIVED → ONGOING → COMPLETED`, or is `CANCELLED`. The passenger can cancel until the ride is completed, the driver until the trip starts. Only the backend decides which steps are allowed and what the fare is.
- After saving a change, the backend sends it over Socket.IO to the passenger and driver of that ride.

## Setup

You need Node.js 22, MongoDB 6 or newer (local or Atlas), and a Firebase project.

1. Clone the repository:
   ```bash
   git clone https://github.com/udbhav07/Campus-E-Rikshaw-SE-LAB.git
   cd Campus-E-Rikshaw-SE-LAB
   ```
2. Set up Firebase in the [Firebase Console](https://console.firebase.google.com/):
   - Under Authentication > Sign-in method, enable **Email/Password**.
   - Under Project settings > Service accounts, generate a private key. Keep the file outside this repository.
   - Under Project settings > General, register one web app. All three web apps share it.
3. Create the env file at the repo root and fill in the values from MongoDB and Firebase. Every app reads this one file.
   ```bash
   cp .env.example .env
   ```
4. Start the backend (port 5000). It stops with an error if the Firebase or MongoDB settings are wrong.
   ```bash
   cd backend
   npm install
   npm run dev
   ```
5. Start each web app (`passenger-app`, `driver-web-app`, `admin-dashboard`) in its own terminal:
   ```bash
   cd <app-folder>
   npm install
   npm run dev
   ```

### Create the first admin

Sign up in the passenger app, then run this once in the MongoDB shell or the Atlas query editor:

```js
db.users.updateOne({ email: "<your email>" }, { $set: { role: "ADMIN" } })
```

You can now log in to the admin dashboard. Drivers don't sign up themselves: an admin registers them there.

## Tests

```bash
cd backend
npm test
```

The tests use a temporary in-memory MongoDB and a fake Firebase, so they need no `.env`. CI runs them on every push, along with lint and build for each web app.

## Deployment

- Set the variables from `.env.example` in your hosting platform. Never upload `.env`.
- Set `CLIENT_ORIGINS` to the URLs of the three web apps, separated by commas, so other sites can't call the API from a browser.
- Set `VITE_API_URL` to the backend's HTTPS URL before building the web apps.
- Run a single backend process: online drivers are kept in its memory.

## Design

All three web apps use a dark theme with translucent panels. The passenger and driver apps work in phone and desktop browsers; the admin dashboard is made for desktop screens.
