const TMDB_API = "https://api.themoviedb.org/3";
const TMDB_IMG = "https://image.tmdb.org/t/p/";
const STORAGE_KEY = "posterhouse.tmdbApiKey";

const state = {
  apiKey: localStorage.getItem(STORAGE_KEY) || "",
  mode: "movie",
  step: "search",
  query: "",
  collectionId: "",
  results: [],
  posters: [],
  loading: false,
  error: "",
  selected: null,
  posterContextTitle: "poster",
};

const elements = {
  apiKey: document.getElementById("apiKey"),
  query: document.getElementById("query"),
  collectionId: document.getElementById("collectionId"),
  content: document.getElementById("content"),
  error: document.getElementById("error"),
  resultsMeta: document.getElementById("resultsMeta"),
  movieControls: document.getElementById("movieControls"),
  collectionControls: document.getElementById("collectionControls"),
  movieTab: document.getElementById("movieTab"),
  collectionTab: document.getElementById("collectionTab"),
  searchBtn: document.getElementById("searchBtn"),
  collectionBtn: document.getElementById("collectionBtn"),
  backBtn: document.getElementById("backBtn"),
  modalBg: document.getElementById("modalBg"),
  modalImg: document.getElementById("modalImg"),
  modalMeta: document.getElementById("modalMeta"),
  downloadSelectedBtn: document.getElementById("downloadSelectedBtn"),
  closeModalBtn: document.getElementById("closeModalBtn"),
};

elements.apiKey.value = state.apiKey;

function setError(message = "") {
  state.error = message;
  elements.error.textContent = message;
  elements.error.classList.toggle("hidden", !message);
}

function setLoading(loading) {
  state.loading = loading;
  elements.searchBtn.disabled = loading;
  elements.collectionBtn.disabled = loading;
  render();
}

function setMode(mode) {
  state.mode = mode;
  state.step = "search";
  state.results = [];
  state.posters = [];
  state.selected = null;
  setError("");

  elements.movieTab.classList.toggle("active", mode === "movie");
  elements.collectionTab.classList.toggle("active", mode === "collection");
  elements.movieControls.classList.toggle("hidden", mode !== "movie");
  elements.collectionControls.classList.toggle("hidden", mode !== "collection");
  elements.backBtn.classList.add("hidden");
  render();
}

function updateBackButton() {
  const shouldShow = state.mode === "movie" && state.step !== "search";
  elements.backBtn.classList.toggle("hidden", !shouldShow);
}

function updateMeta() {
  let text = "";

  if (state.step === "results" && state.results.length > 0) {
    text = `${state.results.length} resultados · click en una película para ver sus posters`;
  } else if (state.step === "posters" && state.posters.length > 0) {
    text = `${state.posters.length} posters · click para ampliar o descargar`;
  }

  elements.resultsMeta.textContent = text;
  elements.resultsMeta.classList.toggle("hidden", !text);
}

function renderStatus(icon, message) {
  elements.content.innerHTML = `
    <div class="status">
      <div class="status-icon">${icon}</div>
      ${message}
    </div>
  `;
}

function renderLoading() {
  elements.content.innerHTML = `
    <div class="loading-grid">
      ${Array.from({ length: 12 }, () => '<div class="skeleton"></div>').join("")}
    </div>
  `;
}

function renderResults() {
  if (!state.results.length) {
    renderStatus("◻", `Sin resultados para "${escapeHtml(state.query)}"`);
    return;
  }

  const cards = state.results
    .map((movie) => {
      const imageHtml = movie.poster_path
        ? `<img src="${TMDB_IMG}w500${movie.poster_path}" alt="${escapeHtml(movie.title)}" loading="lazy" />`
        : `<div class="no-poster"><div class="no-poster-icon">◻</div><span>Sin poster</span></div>`;

      return `
        <article class="poster-card clickable" data-movie-id="${movie.id}">
          ${imageHtml}
          <div class="poster-overlay">
            <div class="poster-title">${escapeHtml(movie.title)}</div>
            <div class="poster-year">${movie.release_date ? movie.release_date.slice(0, 4) : "—"}</div>
          </div>
        </article>
      `;
    })
    .join("");

  elements.content.innerHTML = `<section class="grid">${cards}</section>`;

  for (const card of elements.content.querySelectorAll("[data-movie-id]")) {
    card.addEventListener("click", () => {
      const movieId = Number(card.getAttribute("data-movie-id"));
      const movie = state.results.find((item) => item.id === movieId);
      if (movie) {
        loadMoviePosters(movie);
      }
    });
  }
}

function renderPosters() {
  if (!state.posters.length) {
    renderStatus("◻", "No hay posters disponibles para esta selección.");
    return;
  }

  const cards = state.posters
    .map((poster, index) => {
      const lang = poster.iso_639_1 ? poster.iso_639_1.toUpperCase() : "INTL";
      const rating = typeof poster.vote_average === "number" ? poster.vote_average.toFixed(1) : "—";

      return `
        <article class="poster-card">
          <img
            src="${TMDB_IMG}w500${poster.file_path}"
            alt="Poster ${index + 1}"
            loading="lazy"
            data-poster-index="${index}"
            class="poster-image"
          />
          <div class="poster-overlay">
            <div class="poster-title">${lang} · ${poster.width}×${poster.height}</div>
            <div class="poster-year">Rating: ${rating}</div>
            <button class="dl-btn" type="button" data-download-index="${index}">↓ Descargar</button>
          </div>
        </article>
      `;
    })
    .join("");

  elements.content.innerHTML = `<section class="grid">${cards}</section>`;

  for (const image of elements.content.querySelectorAll("[data-poster-index]")) {
    image.addEventListener("click", () => {
      const index = Number(image.getAttribute("data-poster-index"));
      openModal(index);
    });
  }

  for (const button of elements.content.querySelectorAll("[data-download-index]")) {
    button.addEventListener("click", async (event) => {
      event.stopPropagation();
      const index = Number(button.getAttribute("data-download-index"));
      const poster = state.posters[index];
      await downloadPoster(poster.file_path, `${state.posterContextTitle}_${index + 1}`);
    });
  }
}

function render() {
  updateBackButton();
  updateMeta();

  if (state.loading) {
    renderLoading();
    return;
  }

  if (state.step === "search") {
    const message =
      state.mode === "movie"
        ? "Buscá una película para explorar sus posters."
        : "Ingresá el ID de una colección de TMDb.";
    renderStatus("◻", message);
    return;
  }

  if (state.step === "results") {
    renderResults();
    return;
  }

  if (state.step === "posters") {
    renderPosters();
  }
}

async function tmdbFetch(path, params = {}) {
  const apiKey = elements.apiKey.value.trim();
  if (!apiKey) {
    throw new Error("Ingresá tu API key de TMDb primero.");
  }

  state.apiKey = apiKey;
  localStorage.setItem(STORAGE_KEY, apiKey);

  const url = new URL(`${TMDB_API}${path}`);
  url.searchParams.set("api_key", apiKey);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok || data.success === false) {
    throw new Error(data.status_message || "La solicitud a TMDb falló.");
  }

  return data;
}

async function searchMovies() {
  state.query = elements.query.value.trim();

  if (!state.query) {
    setError("Ingresá un título para buscar.");
    return;
  }

  setError("");
  state.results = [];
  state.posters = [];
  state.step = "results";
  setLoading(true);

  try {
    const data = await tmdbFetch("/search/movie", {
      query: state.query,
      language: "es-US",
      page: "1",
      include_adult: "false",
    });

    state.results = data.results || [];
  } catch (error) {
    setError(error.message || "Error al buscar. Verificá tu API key.");
  } finally {
    setLoading(false);
  }
}

async function fetchCollectionImages() {
  state.collectionId = elements.collectionId.value.trim();

  if (!state.collectionId) {
    setError("Ingresá un ID de colección.");
    return;
  }

  setError("");
  state.posters = [];
  state.step = "posters";
  state.posterContextTitle = `collection_${state.collectionId}`;
  setLoading(true);

  try {
    const data = await tmdbFetch(`/collection/${state.collectionId}/images`);
    state.posters = data.posters || [];
  } catch (error) {
    setError(error.message || "Error al cargar la colección.");
  } finally {
    setLoading(false);
  }
}

async function loadMoviePosters(movie) {
  setError("");
  state.posters = [];
  state.step = "posters";
  state.posterContextTitle = slugify(movie.title || `movie_${movie.id}`);
  setLoading(true);

  try {
    const data = await tmdbFetch(`/movie/${movie.id}/images`);
    state.posters = data.posters || [];
  } catch (error) {
    setError(error.message || "No se pudieron cargar los posters.");
  } finally {
    setLoading(false);
  }
}

function openModal(index) {
  const poster = state.posters[index];
  if (!poster) {
    return;
  }

  state.selected = { ...poster, index };
  elements.modalImg.src = `${TMDB_IMG}w780${poster.file_path}`;
  elements.modalMeta.textContent = `${poster.width}×${poster.height} · ${poster.iso_639_1 ? poster.iso_639_1.toUpperCase() : "Internacional"}`;
  elements.modalBg.classList.remove("hidden");
  elements.modalBg.setAttribute("aria-hidden", "false");
}

function closeModal() {
  state.selected = null;
  elements.modalBg.classList.add("hidden");
  elements.modalBg.setAttribute("aria-hidden", "true");
  elements.modalImg.removeAttribute("src");
}

async function downloadPoster(filePath, baseName) {
  const url = `${TMDB_IMG}original${filePath}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("No se pudo descargar la imagen.");
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `${slugify(baseName)}.jpg`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  } catch (error) {
    setError(error.message || "No se pudo descargar el poster.");
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function slugify(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase() || "poster";
}

elements.movieTab.addEventListener("click", () => setMode("movie"));
elements.collectionTab.addEventListener("click", () => setMode("collection"));
elements.searchBtn.addEventListener("click", searchMovies);
elements.collectionBtn.addEventListener("click", fetchCollectionImages);
elements.backBtn.addEventListener("click", () => {
  state.step = "search";
  state.results = [];
  state.posters = [];
  setError("");
  render();
});

elements.query.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    searchMovies();
  }
});

elements.collectionId.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    fetchCollectionImages();
  }
});

elements.downloadSelectedBtn.addEventListener("click", async () => {
  if (!state.selected) {
    return;
  }

  await downloadPoster(
    state.selected.file_path,
    `${state.posterContextTitle}_${state.selected.index + 1}`,
  );
});

elements.closeModalBtn.addEventListener("click", closeModal);
elements.modalBg.addEventListener("click", (event) => {
  if (event.target === elements.modalBg) {
    closeModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.selected) {
    closeModal();
  }
});

render();
