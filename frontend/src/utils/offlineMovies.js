import sampleMovie from "../data/sampleMovie.json";

let cachedMovies = null;
let loadPromise = null;

async function loadMovies() {
  if (Array.isArray(cachedMovies) && cachedMovies.length > 0) {
    return cachedMovies;
  }
  if (!loadPromise) {
    const url = `${process.env.PUBLIC_URL || ""}/movies.json`;
    loadPromise = fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          cachedMovies = data;
        }
        return cachedMovies;
      })
      .catch(() => null)
      .finally(() => {
        loadPromise = null;
      });
  }
  return loadPromise;
}

export async function getRandomOfflineMovie(difficulty = "all") {
  const list = await loadMovies();
  if (!Array.isArray(list) || list.length === 0) {
    return sampleMovie;
  }
  let pool = list;
  if (difficulty && difficulty !== "all") {
    const target = String(difficulty).toLowerCase();
    const filtered = list.filter(
      (m) => String((m && m.difficulty) || "").toLowerCase() === target
    );
    if (filtered.length > 0) pool = filtered;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
