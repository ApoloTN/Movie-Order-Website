<<<<<<< HEAD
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
=======

HOW TO RUN

1. Install Node.js if not already installed: https://nodejs.org

2. Unzip the submission file:
   101346405-COMP2406-A3.zip

3. Open a terminal and navigate to the project folder:

4. Install dependencies (Express and Pug):
   npm install

5. Start the server:
   node server.js

6. Open a browser and go to:
   http://localhost:3000 or in the terminal, hover over the link and click "follow link"

---

PROJECT STRUCTURE

  server.js              - Express server (all routes and logic)
  package.json           - Dependencies (express, pug)
  public/
    interact.js          - Client-side JS for the order form
    style.css            - Shared stylesheet
    images/              - Logo, SVG icons
  views/
    home.pug             - Home page
    orderForm.pug        - Order form page
    stats.pug            - Statistics page
    services.pug         - Admin: list/add/remove services
    serviceInfo.pug      - Admin: edit a specific service
    partials/
      header.pug         - Shared header with nav (included on all pages)
  streamingServices/     - JSON files, one per streaming service

---

PAGES AND ROUTES

  GET  /               -> Home page
  GET  /order          -> Order form (services pre-populated by server)
  GET  /stats          -> Statistics page (data pre-populated by server)
  POST /submit-order   -> Submit order, redirects to /stats
  GET  /services       -> Admin: list all services (HTML or JSON)
  POST /services       -> Add a new service
  DELETE /services/:id -> Delete a service
  GET  /services/:id   -> View/edit a service (HTML or JSON)
  PUT  /services/:id   -> Update service name, fee, minimum order
  POST /services/:id/genres        -> Add a genre to a service
  POST /services/:id/movies        -> Add a movie to a service
  DELETE /services/:id/movies/:mid -> Delete a movie from a service

---

DESIGN DECISIONS

1. EXPRESS + PUG
   Converted from raw http module to Express. All three original pages
   (home, order, stats) are now rendered as Pug templates. Static files
   (CSS, JS, images) are served from the public/ folder via express.static.

2. SHARED HEADER PARTIAL
   A single partials/header.pug is included on all pages. It receives an
   `activePage` variable set at the top of each page to highlight the
   correct nav link. The Admin nav link points to /services.

3. SERVER-SIDE RENDERING
   - orderForm.pug receives basic service data (id, name, fee, minOrder)
     at render time. No client-side fetch is needed on page load.
     The data is injected as a JS variable (allServicesData) so interact.js
     can still use it for order logic.
   - stats.pug receives the full stats array at render time. The /stats-data
     route from A2 is no longer needed.

4. ADMIN PAGES
   services.pug lists all services with add/delete functionality.
   serviceInfo.pug allows editing a service's name, fee, and minimum order,
   adding/removing genres, and adding/removing movies. All changes are made
   via fetch() calls to the appropriate REST routes and the page reloads to
   reflect changes.

5. UNIQUE MOVIE IDS
   A global nextMovieId counter is initialized at startup by scanning all
   loaded movie ids. New movies are always assigned a unique id across all
   services.

6. DELETED MOVIES IN STATS
   When computing the top movie, the code checks whether the movie still
   exists before counting it, so deleted movies are safely ignored.

---

AI DISCLOSURE

AI tools (ChatGPT) were used for:
- Assistance converting the server from raw http to Express
-(Suggestions and sytax related bugs)
-CSS (Color, Margin, and animation) Suggestions
-Formatting README Contents for easy readability
- Debugging Pug template syntax and partial includes
>>>>>>> c9a767a4f06cb5a26d536e78bd6d610f3740a3c7
