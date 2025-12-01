const admin = require('firebase-admin');
require('dotenv').config();

// Initialize Firebase Admin SDK
let db = null;
try {
  const serviceAccount = require('../tutehire-de4d7-firebase-adminsdk-fbsvc-60e1f44c4a.json');

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });

  db = admin.firestore();
  console.log('Firebase Admin SDK initialized successfully');
} catch (error) {
  console.error('Error initializing Firebase Admin SDK:', error);
}

module.exports = { db };
