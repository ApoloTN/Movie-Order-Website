const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

// --- Middleware ---
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));

// --- In-memory data stores ---

// All streaming service data loaded from .json files, keyed by service id
const services = {};

// Order stats per service id
const stats = {};

// Global counter for assigning unique movie IDs across all services
let nextMovieId = 1;

// --- Load all .json files from streamingServices/ on startup ---

function loadServices(callback) {
  const dirPath = path.join(__dirname, "streamingServices");
  fs.readdir(dirPath, (err, files) => {
    if (err) {
      console.error("Could not read streamingServices directory:", err);
      process.exit(1);
    }

    let pending = files.length;
    if (pending === 0) return callback();

    files.forEach((file) => {
      const filePath = path.join(dirPath, file);
      fs.readFile(filePath, "utf8", (err, data) => {
        if (err) {
          console.error("Error reading file:", filePath, err);
          process.exit(1);
        }
        const service = JSON.parse(data);
        services[service.id] = service;

        // Track highest existing movie id so new ones are always unique
        for (const movies of Object.values(service.genres || {})) {
          for (const movie of movies) {
            if (movie.id >= nextMovieId) nextMovieId = movie.id + 1;
          }
        }

        stats[service.id] = {
          serviceName: service.name,
          totalMoviesOrdered: 0,
          totalRevenue: 0,
          totalOrders: 0,
          movieOrderCounts: {},
        };

        pending--;
        if (pending === 0) callback();
      });
    });
  });
}

// --- Stats helper: build stats array for rendering ---

function buildStatsData() {
  return Object.values(stats).map((s) => {
    let topMovieTitle = "N/A";
    let topCount = 0;

    for (const [movieId, count] of Object.entries(s.movieOrderCounts)) {
      if (count > topCount) {
        // Only use this movie if it still exists (handles deleted movies)
        const service = Object.values(services).find(
          (sv) => sv.name === s.serviceName,
        );
        if (service) {
          for (const genre of Object.values(service.genres)) {
            const movie = genre.find((m) => m.id === parseInt(movieId));
            if (movie) {
              topCount = count;
              topMovieTitle = movie.title;
              break;
            }
          }
        }
      }
    }

    const avgOrderCost =
      s.totalOrders > 0 ? (s.totalRevenue / s.totalOrders).toFixed(2) : "0.00";

    return {
      serviceName: s.serviceName,
      totalMoviesOrdered: s.totalMoviesOrdered,
      totalRevenue: s.totalRevenue.toFixed(2),
      avgOrderCost,
      topMovie: topMovieTitle,
    };
  });
}

// --- Routes ---

// GET / — Home page
app.get("/", (req, res) => {
  res.render("home");
});

// GET /order — Order form, services injected at render time (no client fetch on load)
app.get("/order", (req, res) => {
  const serviceList = Object.values(services).map((s) => ({
    id: s.id,
    name: s.name,
    minOrder: s.minOrder,
    serviceFee: s.serviceFee,
  }));
  res.render("orderForm", { services: serviceList });
});

// GET /stats — Stats page rendered server-side with current data
app.get("/stats", (req, res) => {
  res.render("stats", { statsData: buildStatsData() });
});

// POST /submit-order — Accept order, update stats, redirect to stats page
app.post("/submit-order", (req, res) => {
  const order = req.body;
  if (!order || !order.movies) {
    return res.status(400).send("Invalid order data");
  }

  for (const [serviceName, movies] of Object.entries(order.movies)) {
    const stat = Object.values(stats).find(
      (s) => s.serviceName === serviceName,
    );
    if (!stat) continue;

    stat.totalOrders++;
    stat.totalMoviesOrdered += movies.length;

    const movieSubtotal = movies.reduce((sum, m) => sum + m.price, 0);
    const serviceFee = order.fees[serviceName] || 0;
    stat.totalRevenue += movieSubtotal + serviceFee;

    for (const movie of movies) {
      stat.movieOrderCounts[movie.id] =
        (stat.movieOrderCounts[movie.id] || 0) + 1;
    }
  }

  res.render("stats", { statsData: buildStatsData() });
});

// GET /services — Admin page (HTML) or service list (JSON)
app.get("/services", (req, res) => {
  const serviceList = Object.values(services).map((s) => ({
    id: s.id,
    name: s.name,
  }));

  if (req.accepts("html")) {
    return res.render("services", {
      services: Object.values(services).map((s) => ({
        id: s.id,
        name: s.name,
      })),
    });
  }

  res.json({ count: serviceList.length, services: serviceList });
});

// POST /services — Add a new streaming service
app.post("/services", (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: "Service name must not be blank." });
  }

  // Assign next available id
  const newId =
    Object.keys(services).length > 0
      ? Math.max(...Object.keys(services).map(Number)) + 1
      : 1;

  const newService = {
    id: newId,
    name: name.trim(),
    minOrder: 0,
    serviceFee: 0,
    genres: {},
  };

  services[newId] = newService;
  stats[newId] = {
    serviceName: newService.name,
    totalMoviesOrdered: 0,
    totalRevenue: 0,
    totalOrders: 0,
    movieOrderCounts: {},
  };

  res.json({ message: `Service "${newService.name}" added successfully.` });
});

// DELETE /services/:sID — Remove a streaming service
app.delete("/services/:sID", (req, res) => {
  const id = parseInt(req.params.sID);
  if (!services[id]) {
    return res.status(404).json({ message: "Service not found." });
  }

  delete services[id];
  delete stats[id];

  res.json({ message: "Service deleted successfully." });
});

// GET /services/:sID — Service info page (HTML) or full service data (JSON)
app.get("/services/:sID", (req, res) => {
  const id = parseInt(req.params.sID);
  const service = services[id];

  if (!service) {
    return res.status(404).send("Service not found");
  }

  if (req.accepts("html")) {
    return res.render("serviceInfo", { service });
  }

  res.json(service);
});

// PUT /services/:sID — Update service name, fee, and minimum order
app.put("/services/:sID", (req, res) => {
  const id = parseInt(req.params.sID);
  const service = services[id];
  if (!service) return res.status(404).json({ message: "Service not found." });

  const { name, serviceFee, minOrder } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: "Name cannot be blank." });
  }

  // Update stats service name to stay in sync
  if (stats[id]) stats[id].serviceName = name.trim();

  service.name = name.trim();
  service.serviceFee = parseFloat(serviceFee) || 0;
  service.minOrder = parseFloat(minOrder) || 0;

  res.json({ message: "Service updated successfully." });
});

// POST /services/:sID/genres — Add a genre to a service
app.post("/services/:sID/genres", (req, res) => {
  const id = parseInt(req.params.sID);
  const service = services[id];
  if (!service) return res.status(404).json({ message: "Service not found." });

  const { genre } = req.body;
  if (!genre || !genre.trim()) {
    return res.status(400).json({ message: "Genre name cannot be blank." });
  }
  if (service.genres[genre.trim()]) {
    return res.status(400).json({ message: "Genre already exists." });
  }

  service.genres[genre.trim()] = [];
  res.json({ message: `Genre "${genre.trim()}" added.` });
});

// POST /services/:sID/movies — Add a movie to a service genre
app.post("/services/:sID/movies", (req, res) => {
  const id = parseInt(req.params.sID);
  const service = services[id];
  if (!service) return res.status(404).json({ message: "Service not found." });

  const { genre, movie } = req.body;
  if (!genre || !movie) {
    return res.status(400).send("Missing genre or movie data.");
  }
  if (!service.genres[genre]) {
    return res.status(400).send("Genre does not exist in this service.");
  }

  const newMovie = {
    id: nextMovieId++,
    title: movie.title,
    description: movie.description,
    year: movie.year,
    price: parseFloat(movie.price),
  };

  service.genres[genre].push(newMovie);
  res.json({ message: `Movie "${newMovie.title}" added.` });
});

// DELETE /services/:sID/movies/:mID — Remove a movie from a service
app.delete("/services/:sID/movies/:mID", (req, res) => {
  const sID = parseInt(req.params.sID);
  const mID = parseInt(req.params.mID);
  const service = services[sID];

  if (!service) return res.status(404).json({ message: "Service not found." });

  let removed = false;
  for (const genre of Object.keys(service.genres)) {
    const idx = service.genres[genre].findIndex((m) => m.id === mID);
    if (idx !== -1) {
      service.genres[genre].splice(idx, 1);
      removed = true;
      break;
    }
  }

  if (!removed) return res.status(404).json({ message: "Movie not found." });

  res.json({ message: "Movie deleted successfully." });
});

// --- Start server ---

loadServices(() => {
  app.listen(3000);
  console.log(
    '"Weekend Movie" Planner Server running on http://localhost:3000',
  );
  console.log(`Loaded ${Object.keys(services).length} streaming services.`);
});
