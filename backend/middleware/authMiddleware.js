const admin = require('../firebaseAdmin');
const User = require('../models/User');
const { httpError } = require('../utils/httpError');
const { MONGO_DUPLICATE_KEY } = require('../utils/mongoErrors');

async function verifyFirebaseToken(token) {
  try {
    return await admin.auth().verifyIdToken(token);
  } catch (err) {
    console.warn(`Token rejected: ${err.message}`);
    throw httpError(401, 'Invalid or expired token');
  }
}

async function createPassenger({ uid, email, name }) {
  if (!email) throw httpError(403, 'Your account needs an email address');

  try {
    return await User.create({
      firebaseUid: uid,
      email,
      name: name || email.split('@')[0],
      role: 'PASSENGER',
    });
  } catch (err) {
    if (err.code !== MONGO_DUPLICATE_KEY) throw err;

    // A new user's first HTTP request and socket connection often arrive together.
    // If the other one created this user first, use that user.
    const existingUser = await User.findOne({ firebaseUid: uid });
    if (!existingUser) throw httpError(409, 'This email is already used by another account');
    return existingUser;
  }
}

/**
 * Turns a Firebase ID token into our User, creating a PASSENGER the first time we see someone.
 * Shared by HTTP requests and socket connections.
 */
async function userFromToken(token) {
  const decodedToken = await verifyFirebaseToken(token);

  let user = await User.findOne({ firebaseUid: decodedToken.uid });
  if (!user) {
    user = await createPassenger(decodedToken);
  }

  if (!user.isActive) throw httpError(403, 'Account suspended');
  return user;
}

/**
 * Middleware: requires a valid "Authorization: Bearer <token>" header and sets req.user.
 */
async function authenticate(req, res, next) {
  try {
    const token = req.headers.authorization?.split('Bearer ')[1];
    if (!token) throw httpError(401, 'No authorization token provided');

    req.user = await userFromToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Creates middleware that only lets users with one of the given roles through.
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return next(httpError(403, 'Forbidden'));
    next();
  };
}

module.exports = { userFromToken, authenticate, requireRole };
