const admin = require('firebase-admin');

// Tests replace admin.auth() with a stub, so they need no real credentials.
// Everywhere else a bad key must crash startup instead of failing on the first login.
if (process.env.NODE_ENV !== 'test') {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // The key is stored on one line in .env, so turn each literal \n back into a line break.
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  });
}

module.exports = admin;
