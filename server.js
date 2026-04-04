const express = require("express");
const path = require("path");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const { ObjectId } = require("mongodb");
const { connectToDatabase, disconnectFromDatabase } = require("./mwpDB");

const app = express();

// --- Middleware ---
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // Parse HTML form submissions
app.use(express.static(path.join(__dirname, "public")));
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));

// --- Session Setup ---
// Sessions are stored in MongoDB via connect-mongo
app.use(
  session({
    secret: "mwp-secret-key-2025",
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: "mongodb://localhost:27017/mwp",
      collectionName: "sessions",
    }),
    cookie: { maxAge: 1000 * 60 * 60 * 2 }, // 2 hour session
  }),
);

// --- Database ---
let db;

// ============================================================
//  HELPER: fetch all services from the database
// ============================================================
async function getAllServices() {
  const col = db.collection("services");
  return await col.find({}).toArray();
}

// ============================================================
//  HELPER: fetch one service by numeric id
// ============================================================
async function getServiceById(id) {
  const col = db.collection("services");
  return await col.findOne({ id: parseInt(id) });
}

// ============================================================
//  HELPER: persist an updated service back to the database
// ============================================================
async function saveService(service) {
  const col = db.collection("services");
  await col.replaceOne({ id: service.id }, service);
}

// ============================================================
//  HELPER: build stats array for the stats page
// ============================================================
async function buildStatsData() {
  const ordersCol = db.collection("orders");
  const allOrders = await ordersCol.find({}).toArray();
  const services = await getAllServices();

  // Aggregate per service
  const statMap = {};
  for (const svc of services) {
    statMap[svc.name] = {
      serviceName: svc.name,
      totalMoviesOrdered: 0,
      totalRevenue: 0,
      totalOrders: 0,
      movieOrderCounts: {},
    };
  }

  for (const order of allOrders) {
    if (!order.movies) continue;
    for (const [serviceName, movies] of Object.entries(order.movies)) {
      if (!statMap[serviceName]) continue;
      const s = statMap[serviceName];
      s.totalOrders++;
      s.totalMoviesOrdered += movies.length;
      const movieSubtotal = movies.reduce((sum, m) => sum + m.price, 0);
      const serviceFee = (order.fees && order.fees[serviceName]) || 0;
      s.totalRevenue += movieSubtotal + serviceFee;
      for (const movie of movies) {
        s.movieOrderCounts[movie.id] = (s.movieOrderCounts[movie.id] || 0) + 1;
      }
    }
  }

  return Object.values(statMap).map((s) => {
    let topMovieTitle = "N/A";
    let topCount = 0;

    for (const [movieId, count] of Object.entries(s.movieOrderCounts)) {
      if (count > topCount) {
        // Find movie across services
        for (const svc of services) {
          if (svc.name !== s.serviceName) continue;
          for (const genre of Object.values(svc.genres)) {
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

// ============================================================
//  HELPER: get the next available numeric movie id
// ============================================================
async function getNextMovieId() {
  const services = await getAllServices();
  let max = 0;
  for (const svc of services) {
    for (const movies of Object.values(svc.genres || {})) {
      for (const movie of movies) {
        if (movie.id > max) max = movie.id;
      }
    }
  }
  return max + 1;
}

// ============================================================
//  AUTH MIDDLEWARE
// ============================================================

// Any logged-in user
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect("/login");
  next();
}

// Admin only
function requireAdmin(req, res, next) {
  if (!req.session.user) return res.redirect("/login");
  if (!req.session.user.admin) return res.status(403).send("Forbidden");
  next();
}

// ============================================================
//  ROUTES — Public (no auth required)
// ============================================================

// GET / — Home page
app.get("/", (req, res) => {
  res.render("home", { user: req.session.user || null });
});

// GET /login
app.get("/login", (req, res) => {
  if (req.session.user) return res.redirect("/");
  res.render("login", { user: null, error: null });
});

// POST /login
app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  try {
    const usersCol = db.collection("users");
    const user = await usersCol.findOne({ username, password });
    if (!user) {
      return res.render("login", {
        user: null,
        error: "Invalid username or password.",
      });
    }
    req.session.user = {
      _id: user._id.toString(),
      username: user.username,
      admin: user.admin,
      privacy: user.privacy,
    };
    res.redirect("/");
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).send("Server error");
  }
});

// GET /register
app.get("/register", (req, res) => {
  if (req.session.user) return res.redirect("/");
  res.render("register", { user: null, error: null });
});

// POST /register
app.post("/register", async (req, res) => {
  const { username, password, privacy } = req.body;
  if (!username || !username.trim() || !password) {
    return res.render("register", {
      user: null,
      error: "Username and password are required.",
    });
  }
  try {
    const usersCol = db.collection("users");
    const existing = await usersCol.findOne({ username: username.trim() });
    if (existing) {
      return res.render("register", {
        user: null,
        error: "That username is already taken. Please choose another.",
      });
    }
    const newUser = {
      username: username.trim(),
      password,
      admin: false,
      privacy: privacy === "on" || privacy === true,
    };
    const result = await usersCol.insertOne(newUser);
    req.session.user = {
      _id: result.insertedId.toString(),
      username: newUser.username,
      admin: false,
      privacy: newUser.privacy,
    };
    res.redirect("/");
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).send("Server error");
  }
});

// GET /logout
app.get("/logout", requireLogin, (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

// ============================================================
//  ROUTES — Logged-in users
// ============================================================

// GET /order
app.get("/order", requireLogin, async (req, res) => {
  const services = await getAllServices();
  const serviceList = services.map((s) => ({
    id: s.id,
    name: s.name,
    minOrder: s.minOrder,
    serviceFee: s.serviceFee,
  }));
  res.render("orderForm", { services: serviceList, user: req.session.user });
});

// GET /stats
app.get("/stats", requireLogin, async (req, res) => {
  const statsData = await buildStatsData();
  res.render("stats", { statsData, user: req.session.user });
});

// POST /submit-order — store order with user._id in DB
app.post("/submit-order", requireLogin, async (req, res) => {
  const order = req.body;
  if (!order || !order.movies)
    return res.status(400).send("Invalid order data");

  // Attach the logged-in user's MongoDB _id
  order.user = req.session.user._id;
  order.timestamp = new Date();

  const ordersCol = db.collection("orders");
  await ordersCol.insertOne(order);

  const statsData = await buildStatsData();
  res.render("stats", { statsData, user: req.session.user });
});

// GET /services/:sID — service info page or JSON
app.get("/services/:sID", requireLogin, async (req, res) => {
  const service = await getServiceById(req.params.sID);
  if (!service) return res.status(404).send("Service not found");

  if (req.accepts("html")) {
    return res.render("serviceInfo", { service, user: req.session.user });
  }
  res.json(service);
});

// GET /users/:uID — user profile page
app.get("/users/:uID", requireLogin, async (req, res) => {
  let targetId;
  try {
    targetId = new ObjectId(req.params.uID);
  } catch {
    return res.status(400).send("Invalid user ID");
  }

  const usersCol = db.collection("users");
  const targetUser = await usersCol.findOne({ _id: targetId });
  if (!targetUser) return res.status(404).send("User not found");

  // Fetch all orders for this user
  const ordersCol = db.collection("orders");
  const userOrders = await ordersCol.find({ user: req.params.uID }).toArray();

  if (req.accepts("html")) {
    return res.render("userProfile", {
      user: req.session.user,
      profileUser: {
        _id: targetUser._id.toString(),
        username: targetUser.username,
        password: targetUser.password,
        privacy: targetUser.privacy,
        admin: targetUser.admin,
      },
      orders: userOrders,
    });
  }

  res.json({
    id: targetUser._id,
    username: targetUser.username,
    privacy: targetUser.privacy,
  });
});

// PUT /users/:uID — update profile (username, password, privacy)
app.put("/users/:uID", requireLogin, async (req, res) => {
  let targetId;
  try {
    targetId = new ObjectId(req.params.uID);
  } catch {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  const { username, password, privacy } = req.body;
  if (!username || !username.trim() || !password) {
    return res
      .status(400)
      .json({ message: "Username and password are required." });
  }

  const usersCol = db.collection("users");

  // Check username uniqueness (excluding self)
  const existing = await usersCol.findOne({
    username: username.trim(),
    _id: { $ne: targetId },
  });
  if (existing) {
    return res.status(400).json({ message: "Username already taken." });
  }

  await usersCol.updateOne(
    { _id: targetId },
    {
      $set: {
        username: username.trim(),
        password,
        privacy: privacy === true || privacy === "true",
      },
    },
  );

  // If the updated user is the currently logged-in user, refresh session
  if (req.session.user._id === req.params.uID) {
    req.session.user.username = username.trim();
    req.session.user.privacy = privacy === true || privacy === "true";
  }

  res.json({ message: "Profile updated successfully." });
});

// ============================================================
//  ROUTES — Admin only
// ============================================================

// GET /users — user directory
app.get("/users", requireAdmin, async (req, res) => {
  const usersCol = db.collection("users");
  const allUsers = await usersCol.find({}).toArray();

  const userList = allUsers.map((u) => ({
    _id: u._id.toString(),
    username: u.username,
    privacy: u.privacy,
  }));

  if (req.accepts("html")) {
    return res.render("users", { users: userList, user: req.session.user });
  }
  res.json(userList);
});

// DELETE /users/:uID
app.delete("/users/:uID", requireAdmin, async (req, res) => {
  let targetId;
  try {
    targetId = new ObjectId(req.params.uID);
  } catch {
    return res.status(400).json({ message: "Invalid user ID" });
  }
  const usersCol = db.collection("users");
  const result = await usersCol.deleteOne({ _id: targetId });
  if (result.deletedCount === 0) {
    return res.status(404).json({ message: "User not found." });
  }
  res.json({ message: "User deleted successfully." });
});

// GET /services — admin page (HTML) or service list (JSON)
app.get("/services", requireAdmin, async (req, res) => {
  const services = await getAllServices();
  const serviceList = services.map((s) => ({ id: s.id, name: s.name }));

  if (req.accepts("html")) {
    return res.render("services", {
      services: serviceList,
      user: req.session.user,
    });
  }
  res.json({ count: serviceList.length, services: serviceList });
});

// POST /services — add a new service
app.post("/services", requireAdmin, async (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: "Service name must not be blank." });
  }

  const services = await getAllServices();
  const newId =
    services.length > 0 ? Math.max(...services.map((s) => s.id)) + 1 : 1;

  const newService = {
    id: newId,
    name: name.trim(),
    minOrder: 0,
    serviceFee: 0,
    genres: {},
  };

  await db.collection("services").insertOne(newService);
  res.json({ message: `Service "${newService.name}" added successfully.` });
});

// DELETE /services/:sID
app.delete("/services/:sID", requireAdmin, async (req, res) => {
  const id = parseInt(req.params.sID);
  const col = db.collection("services");
  const result = await col.deleteOne({ id });
  if (result.deletedCount === 0) {
    return res.status(404).json({ message: "Service not found." });
  }
  res.json({ message: "Service deleted successfully." });
});

// PUT /services/:sID — update name, fee, minOrder
app.put("/services/:sID", requireAdmin, async (req, res) => {
  const id = parseInt(req.params.sID);
  const service = await getServiceById(id);
  if (!service) return res.status(404).json({ message: "Service not found." });

  const { name, serviceFee, minOrder } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: "Name cannot be blank." });
  }

  service.name = name.trim();
  service.serviceFee = parseFloat(serviceFee) || 0;
  service.minOrder = parseFloat(minOrder) || 0;

  await saveService(service);
  res.json({ message: "Service updated successfully." });
});

// POST /services/:sID/genres
app.post("/services/:sID/genres", requireAdmin, async (req, res) => {
  const id = parseInt(req.params.sID);
  const service = await getServiceById(id);
  if (!service) return res.status(404).json({ message: "Service not found." });

  const { genre } = req.body;
  if (!genre || !genre.trim()) {
    return res.status(400).json({ message: "Genre name cannot be blank." });
  }
  if (service.genres[genre.trim()]) {
    return res.status(400).json({ message: "Genre already exists." });
  }

  service.genres[genre.trim()] = [];
  await saveService(service);
  res.json({ message: `Genre "${genre.trim()}" added.` });
});

// POST /services/:sID/movies
app.post("/services/:sID/movies", requireAdmin, async (req, res) => {
  const id = parseInt(req.params.sID);
  const service = await getServiceById(id);
  if (!service) return res.status(404).json({ message: "Service not found." });

  const { genre, movie } = req.body;
  if (!genre || !movie)
    return res.status(400).send("Missing genre or movie data.");
  if (!service.genres[genre])
    return res.status(400).send("Genre does not exist in this service.");

  const nextId = await getNextMovieId();
  const newMovie = {
    id: nextId,
    title: movie.title,
    description: movie.description,
    year: movie.year,
    price: parseFloat(movie.price),
  };

  service.genres[genre].push(newMovie);
  await saveService(service);
  res.json({ message: `Movie "${newMovie.title}" added.` });
});

// DELETE /services/:sID/movies/:mID
app.delete("/services/:sID/movies/:mID", requireAdmin, async (req, res) => {
  const sID = parseInt(req.params.sID);
  const mID = parseInt(req.params.mID);
  const service = await getServiceById(sID);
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
  await saveService(service);
  res.json({ message: "Movie deleted successfully." });
});

// ============================================================
//  START SERVER
// ============================================================
async function startServer() {
  db = await connectToDatabase();

  // Debug output at startup
  let c = await db.collection("services").find().toArray();
  console.log(`Loaded ${c.length} services from database.`);
  c = await db.collection("users").find().toArray();
  console.log(`Found ${c.length} users in database.`);
  c = await db.collection("orders").find().toArray();
  console.log(`Found ${c.length} orders in database.`);

  app.listen(3000, () => {
    console.log(
      '"Weekend Movie" Planner Server running on http://localhost:3000',
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
