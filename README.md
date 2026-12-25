# Campus E-Rickshaw Ride Booking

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
├── admin-dashboard    # web app for campus admins
└── docs               # SRS, HLD, testing plan, Firebase setup
```

## Features

Passengers set pickup and drop points by tapping the map or searching for a place, request a ride, and see the assigned driver on the map. After the trip they rate the driver. Each passenger also has a profile page and a ride history.

Drivers go online to receive requests from passengers within 2 km. If no driver is that close, the request goes to every online driver. A driver can accept or decline, then follows an OSRM route to the pickup and on to the destination, marking the ride as arrived, started and completed along the way.

Admins see live driver positions and recent rides on a map, register and suspend drivers, and view a chart of rides per day.

## Setup

You need Node.js 18 or newer, MongoDB (local or Atlas), and a Firebase project. [docs/firebase-setup.md](docs/firebase-setup.md) covers the Firebase part.

1. Clone the repository:
   ```bash
   git clone https://github.com/udbhav07/Campus-E-Rikshaw-SE-LAB.git
   cd Campus-E-Rikshaw-SE-LAB
   ```
2. Create the env file at the repo root and fill in the values. Every app reads this one file.
   ```bash
   cp .env.example .env
   ```
3. Start the backend (port 5000):
   ```bash
   cd backend
   npm install
   npm run dev
   ```
4. Start each web app (`passenger-app`, `driver-web-app`, `admin-dashboard`) in its own terminal:
   ```bash
   cd <app-folder>
   npm install
   npm run dev
   ```

## Design

All three web apps use a dark theme with translucent panels. Live states, such as the connection indicator and a ride being searched for, use a pulsing dot. The layouts work in both phone and desktop browsers.
