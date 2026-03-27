Movie Weekend Planner - COMP2406 Assignment 3

STUDENT ID: 101346405
COURSE: COMP2406
ASSIGNMENT: Assignment 3 - Express + Pug

---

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
