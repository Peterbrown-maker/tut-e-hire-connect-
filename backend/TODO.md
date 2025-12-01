# Migration to Firebase Firestore and Firebase Auth - TODO

## Completed Tasks
- [x] Update package.json dependencies (remove pg, add firebase-admin, firebase)
- [x] Update middleware/auth.js to use Firebase ID tokens
- [x] Update server.js to import db instead of pool
- [x] Update config/database.js to initialize Firebase Admin SDK
- [x] Update routes/auth.js imports and some endpoints
- [x] Update routes/users.js imports

## Pending Tasks
- [ ] Update routes/auth.js register endpoint to use Firebase Auth
- [ ] Update routes/users.js to use Firestore operations
- [ ] Update routes/jobs.js to use Firestore
- [ ] Update routes/applications.js to use Firestore
- [ ] Update routes/academic.js to use Firestore
- [ ] Update routes/ranking.js to use Firestore
- [ ] Update routes/interviews.js to use Firestore
- [ ] Update routes/notifications.js to use Firestore
- [ ] Create data migration script from PostgreSQL to Firestore
- [ ] Update environment variables (.env)
- [ ] Test all endpoints
- [ ] Update Docker configuration if needed
- [ ] Update scripts/init.sql (obsolete) and scripts/migrate.js

## Followup Steps
- Install new dependencies
- Set up Firebase project and credentials
- Run data migration script
- Test authentication and API endpoints
