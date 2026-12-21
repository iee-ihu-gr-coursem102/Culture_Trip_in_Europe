// Endpoints του δικού μας FastAPI router (Backend/europeana_search.py)
const API_URL = "/api/search/items";
const FILTERS_URL = "/api/search/filters";

// Ανώτατο όριο αποτελεσμάτων στην κλασική σελιδοποίηση με start (όπως στο europeana.py)
const MAX_START_RESULTS = 1000;

// Τρέχουσα κατάσταση σελιδοποίησης
const state = {
  start: 1,
  rows: 12,
  total: 0,
};

// Σύντομη βοηθητική συνάρτηση για ασφαλή αναζήτηση στοιχείων στο DOM
function getEl(id) {
  return document.getElementById(id);
}

// Η Europeana επιστρέφει αρκετά πεδία ως λίστες (π.χ. title, edmPreview, dataProvider)
function firstValue(value) {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

// 1. Φορτώνει δυναμικά τις επιλογές φίλτρων από το capitals.json μέσω του backend
async function loadFilterOptions(lang = "el") {
  try {
    const response = await fetch(`${FILTERS_URL}?lang=${encodeURIComponent(lang)}`);
    if (!response.ok) return;
    const data = await response.json();

    const fillSelect = (id, items, getValue, getLabel) => {
      const select = getEl(id);
      // Αν δεν υπάρχει το στοιχείο στη σελίδα ή έχει ήδη επιλογές από HTML, δεν το πειράζουμε
      if (!select || select.options.length > 1) return;
      items.forEach((item) => {
        const option = document.createElement("option");
        option.value = getValue(item);
        option.textContent = getLabel(item);
        select.appendChild(option);
      });
    };

    fillSelect("filter-city", data.capitals || [], (c) => c.key, (c) => c.label);
    fillSelect("filter-topic", data.topics || [], (t) => t, (t) => t);
    fillSelect("filter-type", data.media_types || [], (t) => t, (t) => t);
  } catch {
    // Αν αποτύχει η φόρτωση φίλτρων, η σελίδα παραμένει λειτουργική χωρίς να κρασάρει
  }
}

// 2. Συγκεντρώνει τα επιλεγμένα φίλτρα από τη φόρμα και φτιάχνει τα query params
function buildSearchParams() {
  const params = new URLSearchParams({
    start: String(state.start),
    rows: String(state.rows),
  });

  const q = getEl("search-q")?.value.trim();
  const city = getEl("filter-city")?.value;
  const topic = getEl("filter-topic")?.value;
  const type = getEl("filter-type")?.value;
  const openRights = getEl("filter-open-rights")?.checked;

  if (q) params.set("q", q);
  if (city) params.set("city", city);
  if (topic) params.set("topic", topic);
  if (type) params.set("type", type);
  // Το reusability στέλνεται ξεχωριστά (όχι μέσα στο q)
  if (openRights) params.set("reusability", "open");

  return params;
}

// Εναλλακτικό πλαίσιο όταν λείπει εικόνα ή δεν φορτώνει από τον πάροχο
function createNoImagePlaceholder() {
  const box = document.createElement("div");
  box.className = "no-image";
  box.textContent = "Χωρίς διαθέσιμη εικόνα";
  return box;
}

// 3. Φτιάχνει δυναμικά μια κάρτα αποτελέσματος (DOM manipulation με ασφαλές textContent)
function createResultCard(item) {
  const card = document.createElement("article");
  card.className = "result-card";

  // Τα ονόματα πεδίων ακολουθούν την αυθεντική απάντηση της Europeana από το europeana.py
  const imageUrl = firstValue(item.edmPreview);
  const titleText = firstValue(item.title) || "Untitled";
  const providerText = firstValue(item.dataProvider) || "Unknown provider";
  const yearText = firstValue(item.year);

  if (imageUrl && /^https?:\/\//.test(imageUrl)) {
    const img = document.createElement("img");
    img.src = imageUrl;
    img.alt = titleText;
    img.loading = "lazy";
    // Αν το εξωτερικό URL εικόνας σπάσει, αντικαθίσταται με το placeholder
    img.addEventListener("error", () => img.replaceWith(createNoImagePlaceholder()));
    card.appendChild(img);
  } else {
    card.appendChild(createNoImagePlaceholder());
  }

  const title = document.createElement("h3");
  title.textContent = titleText;

  const meta = document.createElement("p");
  meta.className = "result-meta";
  meta.textContent = [providerText, yearText, item.type].filter(Boolean).join(" · ");

  card.append(title, meta);

  // Εξωτερικός σύνδεσμος μόνο αν είναι έγκυρο http/https URL
  if (item.guid && /^https?:\/\//.test(item.guid)) {
    const link = document.createElement("a");
    link.href = item.guid;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Προβολή στην Europeana";
    card.appendChild(link);
  }

  return card;
}

// 4. Ενημερώνει τα κουμπιά και το κείμενο σελιδοποίησης (σεβόμενο το όριο των 1.000 αποτελεσμάτων)
function updatePagination() {
  const info = getEl("page-info");
  const prevBtn = getEl("prev-page");
  const nextBtn = getEl("next-page");

  const currentPage = Math.floor((state.start - 1) / state.rows) + 1;
  // Μέγιστη προσβάσιμη σελίδα ώστε να ισχύει πάντα start + rows - 1 <= 1000 και start <= total
  const maxPageIndex = Math.min(
    Math.floor((MAX_START_RESULTS - state.rows) / state.rows),
    Math.floor((Math.max(1, state.total) - 1) / state.rows)
  );
  const totalPages = Math.max(1, maxPageIndex + 1);
  const nextStart = state.start + state.rows;

  if (info) {
    info.textContent = state.total > 0 ? `Σελίδα ${currentPage} από ${totalPages}` : "";
  }
  if (prevBtn) {
    prevBtn.disabled = state.start <= 1;
  }
  if (nextBtn) {
    nextBtn.disabled = nextStart > state.total || nextStart + state.rows - 1 > MAX_START_RESULTS;
  }
}

// Εμφανίζει τα αποτελέσματα ή μήνυμα κενού αποτελέσματος
function renderResults(data) {
  const container = getEl("search-results");
  const status = getEl("search-status");
  if (!container) return;

  // Καθαρισμός των προηγούμενων αποτελεσμάτων
  container.innerHTML = "";
  const items = Array.isArray(data.items) ? data.items : [];
  state.total = Number(data.total || 0);

  if (items.length === 0) {
    if (status) status.textContent = "Δεν βρέθηκαν αποτελέσματα για τα επιλεγμένα φίλτρα.";
    updatePagination();
    return;
  }

  if (status) {
    const note = state.total > MAX_START_RESULTS ? " (πρόσβαση στα πρώτα 1.000)" : "";
    status.textContent = `Βρέθηκαν ${state.total.toLocaleString("el-GR")} αποτελέσματα${note}.`;
  }

  items.forEach((item) => container.appendChild(createResultCard(item)));
  updatePagination();
}

// 5. Εκτελεί το Fetch request και διαχειρίζεται τυχόν σφάλματα δικτύου ή API
async function runSearch() {
  const status = getEl("search-status");
  const container = getEl("search-results");
  if (status) status.textContent = "Φόρτωση αποτελεσμάτων...";

  try {
    const params = buildSearchParams();
    const response = await fetch(`${API_URL}?${params}`);

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errBody = await response.json();
        if (typeof errBody?.detail === "string") {
          detail = errBody.detail;
        } else if (errBody?.detail) {
          detail = JSON.stringify(errBody.detail);
        }
      } catch {
        // Αγνοείται αν το σώμα του σφάλματος δεν είναι έγκυρο JSON
      }
      throw new Error(detail);
    }

    const data = await response.json();
    renderResults(data);
  } catch (err) {
    state.total = 0;
    if (container) container.innerHTML = "";
    if (status) status.textContent = `Σφάλμα επικοινωνίας: ${err.message}`;
    updatePagination();
  }
}

// Αρχικοποίηση listeners όταν φορτώσει πλήρως το DOM
function initSearch() {
  const form = getEl("search-form");
  if (!form) return;

  // Υποβολή φόρμας (κουμπί Search ή Enter) -> νέα αναζήτηση από την 1η σελίδα
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    state.start = 1;
    runSearch();
  });

  // Άμεση επαναφόρτωση αποτελεσμάτων όταν αλλάζει κάποιο φίλτρο
  ["filter-city", "filter-topic", "filter-type", "filter-open-rights"].forEach((id) => {
    getEl(id)?.addEventListener("change", () => {
      state.start = 1;
      runSearch();
    });
  });

  // Προαιρετικό κουμπί καθαρισμού όλων των φίλτρων
  getEl("reset-filters")?.addEventListener("click", () => {
    form.reset();
    state.start = 1;
    runSearch();
  });

  // Κουμπί προηγούμενης σελίδας
  getEl("prev-page")?.addEventListener("click", () => {
    state.start = Math.max(1, state.start - state.rows);
    runSearch();
  });

  // Κουμπί επόμενης σελίδας
  getEl("next-page")?.addEventListener("click", () => {
    const nextStart = state.start + state.rows;
    if (nextStart <= state.total && nextStart + state.rows - 1 <= MAX_START_RESULTS) {
      state.start = nextStart;
      runSearch();
    }
  });

  // Φόρτωση των επιλογών φίλτρων από το backend (άλλαξε σε "en" για αγγλικά labels)
  loadFilterOptions("el");
  // Αν θέλεις να φέρνει αποτελέσματα αυτόματα μόλις ανοίγει η σελίδα, ξεσχολίασε την επόμενη γραμμή:
  // runSearch();
}

document.addEventListener("DOMContentLoaded", initSearch);