====================================================
  Movie Weekend Planner 
====================================================

HOW TO RUN
----------
1. START MongoDB daemon
   Open a terminal and run:
     mongod --dbpath=C:\data\db
   (Replace C:\data\db with your actual MongoDB data directory.)
   Leave this terminal open the entire time.

2. INSTALL dependencies (first time only, or after unzipping)
   Open a second terminal in the project folder and run:
     npm install

3. INITIALIZE the database (first time, or to reset to a clean state)
   In the same terminal, run:
     node initializeDatabase.js
   

4. START the server
     node server.js
   The server runs at http://localhost:3000

5. OPEN a browser and navigate to http://localhost:3000


LOGIN CREDENTIALS
-----------------
All usernames and passwords are the same (e.g., username "Jen", password "Jen").
Admin account: username = admin, password = admin


DESIGN DECISIONS
----------------

Database:
- Services, users, and orders are all stored in MongoDB (mwp database).
- The in-memory `services` and `stats` variables from A3 have been removed.
- Helper functions (getAllServices, getServiceById, saveService) are used throughout
  server.js to keep database access clean and modular.

Sessions:
- Sessions are stored in MongoDB via the connect-mongo package (in the "sessions"
  collection of the mwp database). This means sessions survive server restarts.
- Sessions expire after 2 hours of inactivity.

Orders:
- Each order stored in the orders collection includes a `user` field containing
  the string form of the placing user's MongoDB _id, and a `timestamp` field.

Authorization:
- Two middleware functions (requireLogin, requireAdmin) are used to guard routes.
- All routes follow the access table in the assignment spec exactly.
- Unauthenticated users accessing protected routes are redirected to /login.
- Non-admin users accessing admin-only routes receive a 403 Forbidden response.

Navigation:
- The header partial (views/partials/header.pug) renders conditionally based on
  the `user` object passed from each route.
  - Not logged in:  Home | Login
  - Logged in (non-admin): Home | Order Form | Statistics | Profile | Logout
  - Logged in (admin):     Home | Order Form | Statistics | Services | Users | Profile | Logout

User Profile:
- Passwords are shown as an empty password input (not displayed as plain text).
  The user must type a new password to update; the confirm field must match.
- Order history lists all orders associated with the user's MongoDB _id.

User Directory:
- Private users are shown with a lock icon and faded/italic style; their names
  are not clickable links.
- Public users are clickable links to their profile page.

Registration:
- Registered users are automatically logged in and redirected to the home page.
- Duplicate username check is performed before inserting.
