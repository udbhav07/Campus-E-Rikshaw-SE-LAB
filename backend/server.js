// Load env vars first: the modules below read them as soon as they are required.
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const { setupSocketManager } = require('./sockets/socketManager');
const authRoutes = require('./routes/authRoutes');
const rideRoutes = require('./routes/rideRoutes');
const adminRoutes = require('./routes/adminRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors());
app.use(express.json());

// Real-time sockets
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
setupSocketManager(io);

// Make io accessible to controllers through req.app.get('io')
app.set('io', io);

// Routes
app.get('/', (req, res) => res.json({ message: 'E-Rickshaw API is running' }));
app.use('/api/auth', authRoutes);
app.use('/api/rides', rideRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/user', userRoutes);

// Global error handler. Express recognises it by its four arguments.
app.use((err, req, res, next) => {
  const status = err.status || 500;
  console.error(`[Error] ${err.message}`);
  res.status(status).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

/**
 * Connects to the database, then starts accepting requests.
 */
async function start() {
  await connectDB();
  const port = process.env.PORT || 5000;
  server.listen(port, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${port}`);
  });
}

// Tests import this file without starting it; only `node server.js` starts it.
if (require.main === module) {
  start();
}

module.exports = { app, server, io };
