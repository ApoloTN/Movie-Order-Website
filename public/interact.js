// Global variables
let allServices = []; // Basic service data (id, name, minOrder, serviceFee) injected by server
let currentService = null; // Full data for the currently selected service
let currentGenre = "All";
let order = {}; // Keyed by service name, holds arrays of selected movies

// Initialize the page when DOM is loaded
// Services are injected into `allServicesData` by the server at render time —
// no fetch needed for the initial service list.
document.addEventListener("DOMContentLoaded", function () {
  initializePage();
});

/**
 * Initialize page using the service data injected by the server (allServicesData).
 * This replaces the GET /services fetch from A2.
 */
function initializePage() {
  allServices = allServicesData; // Injected by server into orderForm.pug

  // Initialize order object with an empty array per service
  allServices.forEach((s) => {
    order[s.name] = [];
  });

  // Listen for dropdown changes (options are already rendered by Pug)
  const select = document.getElementById("streaming-select");
  select.addEventListener("change", handleServiceChange);
}

/**
 * Handle streaming service selection change.
 * Fetches full service data (movies, genres) from GET /services/:id.
 * Uses fetch().then().catch() as required.
 */
function handleServiceChange(event) {
  const serviceId = event.target.value;

  if (!serviceId) {
    hideServiceContent();
    return;
  }

  fetch(`/services/${serviceId}`, {
    headers: { Accept: "application/json" },
  })
    .then((response) => {
      if (!response.ok) throw new Error("Service not found");
      return response.json();
    })
    .then((serviceData) => {
      currentService = serviceData;
      currentGenre = "All";

      displayServiceInfo();
      displayGenreFilter();
      displayContent();
    })
    .catch((err) => console.error("Failed to load service data:", err));
}

/**
 * Hide all service-related content and reset current service
 */
function hideServiceContent() {
  document.getElementById("service-info").classList.add("hidden");
  document.getElementById("genre-filter").classList.add("hidden");
  document.getElementById("content-area").classList.add("hidden");
  currentService = null;
}

/**
 * Display service info panel (name, min order, service fee)
 */
function displayServiceInfo() {
  document.getElementById("service-name").textContent = currentService.name;
  document.getElementById("min-order").textContent =
    `$${currentService.minOrder.toFixed(2)}`;
  document.getElementById("service-fee").textContent =
    `$${currentService.serviceFee.toFixed(2)}`;
  document.getElementById("service-info").classList.remove("hidden");
}

/**
 * Display genre filter buttons for the current service
 */
function displayGenreFilter() {
  const genreFilter = document.getElementById("genre-filter");
  genreFilter.innerHTML = "";

  const allBtn = createGenreButton("All");
  genreFilter.appendChild(allBtn);

  Object.keys(currentService.genres).forEach((genre) => {
    genreFilter.appendChild(createGenreButton(genre));
  });

  genreFilter.classList.remove("hidden");
}

/**
 * Create a genre filter button
 */
function createGenreButton(genre) {
  const btn = document.createElement("button");
  btn.textContent = genre;
  btn.className = "genre-btn";
  if (genre === currentGenre) btn.classList.add("active");
  btn.addEventListener("click", () => handleGenreClick(genre));
  return btn;
}

/**
 * Handle genre button click - update current genre and refresh movie list
 */
function handleGenreClick(genre) {
  currentGenre = genre;
  document.querySelectorAll(".genre-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.textContent === genre);
  });
  displayMovies();
}

/**
 * Show the two-column content area and populate it
 */
function displayContent() {
  document.getElementById("content-area").classList.remove("hidden");
  displayMovies();
  displayOrderSummary();
}

/**
 * Display movies filtered by the currently selected genre
 */
function displayMovies() {
  const moviesList = document.getElementById("movies-list");
  const heading = document.getElementById("movies-heading");

  heading.textContent =
    currentGenre === "All" ? "All Movies" : `${currentGenre} Movies`;
  moviesList.innerHTML = "";

  getMoviesForGenre().forEach((movie) => {
    moviesList.appendChild(createMovieElement(movie));
  });
}

/**
 * Get movies to display based on current genre selection
 */
function getMoviesForGenre() {
  if (currentGenre === "All") {
    const allMovies = [];
    Object.values(currentService.genres).forEach((g) => allMovies.push(...g));
    return allMovies;
  }
  return currentService.genres[currentGenre] || [];
}

/**
 * Create a movie card element with select/deselect toggle
 */
function createMovieElement(movie) {
  const div = document.createElement("div");
  div.className = "movie-item";

  const isSelected = isMovieInOrder(movie);
  const imgSrc = isSelected ? "images/selected.svg" : "images/unselected.svg";

  div.innerHTML = `
        <img src="${imgSrc}" alt="Select" class="select-icon" data-movie-id="${movie.id}">
        <div class="movie-details">
            <h3>${movie.title} (${movie.year})</h3>
            <p class="description">${movie.description}</p>
            <p class="price">$${movie.price.toFixed(2)}</p>
        </div>
    `;

  div
    .querySelector(".select-icon")
    .addEventListener("click", () => handleMovieToggle(movie));
  return div;
}

/**
 * Check if a movie is already in the order for the current service
 */
function isMovieInOrder(movie) {
  return (
    order[currentService.name] &&
    order[currentService.name].some((m) => m.id === movie.id)
  );
}

/**
 * Toggle a movie in/out of the order for the current service
 */
function handleMovieToggle(movie) {
  const serviceOrders = order[currentService.name];
  const index = serviceOrders.findIndex((m) => m.id === movie.id);

  if (index === -1) {
    serviceOrders.push({ ...movie, serviceName: currentService.name });
  } else {
    serviceOrders.splice(index, 1);
  }

  displayMovies();
  displayOrderSummary();
}

/**
 * Display the order summary panel with all selected movies and financials
 */
function displayOrderSummary() {
  const orderSummary = document.getElementById("order-summary");
  orderSummary.innerHTML = "";

  const totalMovies = Object.values(order).reduce(
    (sum, arr) => sum + arr.length,
    0,
  );

  if (totalMovies === 0) {
    orderSummary.innerHTML =
      '<p class="empty-order">No movies selected yet</p>';
    return;
  }

  const movieList = document.createElement("div");
  movieList.className = "order-movies";

  allServices.forEach((service) => {
    if (order[service.name] && order[service.name].length > 0) {
      order[service.name].forEach((movie) => {
        movieList.appendChild(createOrderMovieElement(movie));
      });
    }
  });

  orderSummary.appendChild(movieList);
  displayOrderFinancials(orderSummary);
}

/**
 * Create an order summary movie element with remove button
 */
function createOrderMovieElement(movie) {
  const div = document.createElement("div");
  div.className = "order-movie-item";

  div.innerHTML = `
        <img src="images/unselected.svg" alt="Remove" class="remove-icon">
        <div class="order-movie-details">
            <strong>${movie.title} (${movie.year})</strong>
            <span class="order-price">$${movie.price.toFixed(2)}</span>
        </div>
    `;

  const removeBtn = div.querySelector(".remove-icon");
  removeBtn.addEventListener("click", () => {
    removeBtn.src = "images/remove.svg";
    setTimeout(() => {
      const wasRemoved = handleRemoveMovie(movie);
      if (!wasRemoved) removeBtn.src = "images/unselected.svg";
    }, 200);
  });

  return div;
}

/**
 * Remove a movie from the order after confirmation
 */
function handleRemoveMovie(movie) {
  if (
    !confirm(
      `Are you sure you want to remove "${movie.title}" from your order?`,
    )
  ) {
    return false;
  }

  const serviceOrders = order[movie.serviceName];
  const index = serviceOrders.findIndex((m) => m.id === movie.id);
  if (index !== -1) serviceOrders.splice(index, 1);

  displayMovies();
  displayOrderSummary();
  return true;
}

/**
 * Calculate and display order financials (fees, subtotal, tax, total)
 */
function displayOrderFinancials(container) {
  const financials = document.createElement("div");
  financials.className = "order-financials";

  const feesObj = {};
  let totalServiceFee = 0;
  let movieSubtotal = 0;

  allServices.forEach((service) => {
    if (order[service.name] && order[service.name].length > 0) {
      feesObj[service.name] = service.serviceFee;
      totalServiceFee += service.serviceFee;
      order[service.name].forEach((movie) => {
        movieSubtotal += movie.price;
      });
    }
  });

  const subtotal = movieSubtotal + totalServiceFee;
  const tax = subtotal * 0.13;
  const total = subtotal + tax;

  const feesList = Object.entries(feesObj)
    .map(([name, fee]) => `${name}: $${fee.toFixed(2)}`)
    .join(", ");

  financials.innerHTML = `
        <p>Service Fees: ${feesList} = $${totalServiceFee.toFixed(2)}</p>
        <p>Subtotal: $${subtotal.toFixed(2)}</p>
        <p>Tax (13%): $${tax.toFixed(2)}</p>
        <p class="total"><strong>Total: $${total.toFixed(2)}</strong></p>
    `;
  container.appendChild(financials);

  displayMinimumOrderWarnings(container, feesObj, movieSubtotal, tax, total);
}

/**
 * Show minimum order warnings per service, or the Place Order button if all met
 */
function displayMinimumOrderWarnings(
  container,
  feesObj,
  movieSubtotal,
  tax,
  total,
) {
  const warnings = [];

  allServices.forEach((service) => {
    if (order[service.name] && order[service.name].length > 0) {
      const serviceTotal = order[service.name].reduce(
        (sum, m) => sum + m.price,
        0,
      );
      if (serviceTotal < service.minOrder) {
        warnings.push(
          `Add $${(service.minOrder - serviceTotal).toFixed(2)} more from ${service.name} to meet minimum order.`,
        );
      }
    }
  });

  const actionsDiv = document.createElement("div");
  actionsDiv.className = "order-actions";

  if (warnings.length > 0) {
    warnings.forEach((w) => {
      const p = document.createElement("p");
      p.className = "warning";
      p.textContent = w;
      actionsDiv.appendChild(p);
    });
  } else {
    const submitBtn = document.createElement("button");
    submitBtn.textContent = "Place Order";
    submitBtn.className = "submit-btn";
    submitBtn.addEventListener("click", () =>
      handleSubmitOrder(feesObj, movieSubtotal, tax, total),
    );
    actionsDiv.appendChild(submitBtn);
  }

  container.appendChild(actionsDiv);
}

/**
 * Submit the order to the server via POST /submit-order.
 * Uses fetch().then().catch() as required.
 */
function handleSubmitOrder(feesObj, movieSubtotal, tax, total) {
  const moviesObj = {};
  allServices.forEach((service) => {
    if (order[service.name] && order[service.name].length > 0) {
      moviesObj[service.name] = order[service.name].map(
        ({ serviceName, ...movie }) => movie,
      );
    }
  });

  const orderPayload = {
    fees: feesObj,
    subtotal: parseFloat(movieSubtotal.toFixed(2)),
    tax: parseFloat(tax.toFixed(2)),
    total: parseFloat(total.toFixed(2)),
    movies: moviesObj,
  };

  fetch("/submit-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(orderPayload),
  })
    .then((response) => {
      if (!response.ok) throw new Error("Order submission failed");
      return response.text();
    })
    .then(() => {
      alert("Order submitted successfully!");
      window.location.href = "/stats";
    })
    .catch((err) => {
      console.error("Failed to submit order:", err);
      alert("There was an error submitting your order. Please try again.");
    });
}

/**
 * Reset the page to its initial state after order submission
 */
function resetPage() {
  allServices.forEach((s) => {
    order[s.name] = [];
  });

  currentService = null;
  currentGenre = "All";

  document.getElementById("streaming-select").value = "";
  document.getElementById("movies-list").innerHTML = "";
  document.getElementById("order-summary").innerHTML =
    '<p class="empty-order">No movies selected yet</p>';

  hideServiceContent();
}
