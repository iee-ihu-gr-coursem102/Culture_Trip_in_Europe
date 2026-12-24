// Endpoints του δικού σου FastAPI router (Backend/europeana_search.py)
const API_URL = "/api/search/items";
const FILTERS_URL = "/api/search/filters";

// Ανώτατο όριο της κλασικής σελιδοποίησης με start στο europeana.py
const MAX_START_RESULTS = 1000;

// Αντιστοίχιση περιόδων του dropdown σε Europeana qf φίλτρα
const PERIOD_QF = {
  "19th": "YEAR:[1801 TO 1900]",
  "20th": "YEAR:[1901 TO 2000]",
};

// Ελληνικά labels εμφάνισης για τα αγγλικά κλειδιά που γυρνάει το /api/search/filters
const TOPIC_LABELS = {
  painting: "Ζωγραφική",
  architecture: "Αρχιτεκτονική",
  portrait: "Πορτρέτο",
  war: "Πόλεμος",
  photography: "Φωτογραφία",
  history: "Ιστορία",
};

const MEDIA_TYPE_LABELS = {
  IMAGE: "Εικόνα",
  TEXT: "Κείμενο",
  VIDEO: "Βίντεο",
  SOUND: "Ήχος",
  "3D": "Τρισδιάστατο (3D)",
};

// Κατάσταση σελιδοποίησης (rows: 6 όπως στο αρχικό πλέγμα — άλλαξέ το σε 12 αν προτιμάς)
const state = {
  start: 1,
  rows: 6,
  total: 0,
  lastRequestId: 0,
};

function getEl(id) {
  return document.getElementById(id);
}

// Η Europeana γυρνάει αρκετά πεδία ως λίστες (π.χ. title, edmPreview, dataProvider)
function firstValue(value) {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

// 1. Φορτώνει δυναμικά τις επιλογές φίλτρων από το GET /api/search/filters
async function loadFilterOptions(lang = "el") {
  try {
    const response = await fetch(`${FILTERS_URL}?lang=${encodeURIComponent(lang)}`);
    if (!response.ok) return;
    const data = await response.json();

    const fillSelect = (id, items, getValue, getLabel) => {
      const select = getEl(id);
      if (!select || select.options.length > 1) return;
      items.forEach((item) => {
        const option = document.createElement("option");
        option.value = getValue(item);
        option.textContent = getLabel(item);
        select.appendChild(option);
      });
    };

    fillSelect("filter-city", data.capitals || [], (c) => c.key, (c) => c.label);
    fillSelect("filter-topic", data.topics || [], (t) => t, (t) => TOPIC_LABELS[t] || t);
    fillSelect("filter-type", data.media_types || [], (t) => t, (t) => MEDIA_TYPE_LABELS[t] || t);
  } catch {
    // Αν αποτύχει η φόρτωση φίλτρων, η σελίδα συνεχίζει χωρίς να κρασάρει
  }
}

// 2. Συγκεντρώνει όλες τις επιλογές της σελίδας και φτιάχνει τα query params
function buildSearchParams() {
  const params = new URLSearchParams({
    start: String(state.start),
    rows: String(state.rows),
    // Ζητάμε rich profile ώστε να επιστρέφονται αναλυτικά μεταδεδομένα για τη σελίδα λεπτομερειών
    profile: "rich",
  });

  const q = getEl("search-q")?.value.trim();
  const city = getEl("filter-city")?.value;
  const topic = getEl("filter-topic")?.value;
  const type = getEl("filter-type")?.value;
  const period = getEl("filter-period")?.value;
  const sort = getEl("sort-select")?.value;
  const openRights = getEl("filter-open-rights")?.checked;

  if (q) params.set("q", q);
  if (city) params.set("city", city);
  if (topic) params.set("topic", topic);
  if (type) params.set("type", type);
  if (period && PERIOD_QF[period]) params.append("qf", PERIOD_QF[period]);
  if (sort) params.set("sort", sort);
  if (openRights) params.set("reusability", "open");

  return params;
}

// Placeholder με τις υπάρχουσες CSS κλάσεις (sand / sage) όταν λείπει ή σπάει η εικόνα
function createPlaceholder(index) {
  const box = document.createElement("div");
  box.className = index % 2 === 0 ? "artifact-placeholder sand" : "artifact-placeholder sage";
  box.setAttribute("aria-label", "Χωρίς διαθέσιμη εικόνα");
  return box;
}

// Αποθηκεύει το επιλεγμένο τεκμήριο στο sessionStorage και ανοίγει το artifact_detail.html
function openDetail(item) {
  const citySelect = getEl("filter-city");
  const place = citySelect?.value
    ? citySelect.options[citySelect.selectedIndex]?.textContent?.trim() || ""
    : "";

  try {
    sessionStorage.setItem("selectedArtifact", JSON.stringify({ item, place }));
  } catch {
    // Αν δεν επιτρέπεται εγγραφή στο sessionStorage, προχωράμε χωρίς crash
  }

  window.location.href = `artifact_detail.html?id=${encodeURIComponent(item.id || "")}`;
}

// 3. Δημιουργεί κάρτα με τη δομή .artifact-card της HTML σου
function createResultCard(item, index) {
  const card = document.createElement("article");
  card.className = "artifact-card";

  const imageUrl = firstValue(item.edmPreview);
  const titleText = firstValue(item.title) || "Χωρίς τίτλο";
  const providerText = firstValue(item.dataProvider) || "Άγνωστος φορέας";
  const yearText = firstValue(item.year);

  if (imageUrl && /^https?:\/\//.test(imageUrl)) {
    const img = document.createElement("img");
    img.className = "artifact-image";
    img.src = imageUrl;
    img.alt = titleText;
    img.loading = "lazy";
    img.addEventListener("error", () => img.replaceWith(createPlaceholder(index)));
    card.appendChild(img);
  } else {
    card.appendChild(createPlaceholder(index));
  }

  // Κουμπί στον τίτλο ώστε η κάρτα να ανοίγει και με πληκτρολόγιο (Tab + Enter)
  const title = document.createElement("h3");
  const titleBtn = document.createElement("button");
  titleBtn.type = "button";
  titleBtn.className = "artifact-title-btn";
  titleBtn.textContent = titleText;
  title.appendChild(titleBtn);

  const meta = document.createElement("p");
  meta.textContent = [providerText, yearText, item.type].filter(Boolean).join(" · ");

  card.append(title, meta);

  if (item.guid && /^https?:\/\//.test(item.guid)) {
    const link = document.createElement("a");
    link.className = "artifact-link";
    link.href = item.guid;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Προβολή στην Europeana";
    card.appendChild(link);
  }

  // Κρατάει το κουμπί του design με data attributes για μελλοντική σύνδεση με διαδρομές
  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "btn-card";
  addBtn.textContent = "+ Στη διαδρομή μου";
  if (item.id) addBtn.dataset.itemId = item.id;
  addBtn.dataset.itemTitle = titleText;
  card.appendChild(addBtn);

  // Κλικ οπουδήποτε στην κάρτα (εκτός εξωτερικού link / κουμπιού διαδρομής) ανοίγει τις λεπτομέρειες
  card.addEventListener("click", (event) => {
    if (event.target.closest("a, .btn-card")) return;
    openDetail(item);
  });

  return card;
}

// Δημιουργεί τα αριθμημένα κουμπιά σελίδων (π.χ. 1 ... 4 5 6 ... 42)
function renderPageNumbers(currentPage, totalPages) {
  const container = getEl("page-numbers");
  if (!container) return;
  container.innerHTML = "";
  if (state.total <= 0) return;

  const pageSet = new Set([1, totalPages]);
  for (let p = currentPage - 1; p <= currentPage + 1; p += 1) {
    if (p >= 1 && p <= totalPages) pageSet.add(p);
  }
  const pages = Array.from(pageSet).sort((a, b) => a - b);

  pages.forEach((page, idx) => {
    if (idx > 0 && page - pages[idx - 1] > 1) {
      const dots = document.createElement("span");
      dots.className = "page-dots";
      dots.textContent = "...";
      container.appendChild(dots);
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = page === currentPage ? "page-btn active" : "page-btn";
    btn.textContent = String(page);
    if (page === currentPage) btn.setAttribute("aria-current", "page");
    btn.addEventListener("click", () => {
      state.start = (page - 1) * state.rows + 1;
      runSearch();
    });
    container.appendChild(btn);
  });
}

// 4. Ενημερώνει τα κουμπιά σελιδοποίησης και το κείμενο εύρους
function updatePagination(shownCount = 0) {
  const info = getEl("page-info");
  const prevBtn = getEl("prev-page");
  const nextBtn = getEl("next-page");

  const currentPage = Math.floor((state.start - 1) / state.rows) + 1;
  const maxPageIndex = Math.min(
    Math.floor((MAX_START_RESULTS - state.rows) / state.rows),
    Math.floor((Math.max(1, state.total) - 1) / state.rows)
  );
  const totalPages = Math.max(1, maxPageIndex + 1);
  const nextStart = state.start + state.rows;

  renderPageNumbers(currentPage, totalPages);

  if (info) {
    if (state.total > 0 && shownCount > 0) {
      const rangeEnd = Math.min(state.start + shownCount - 1, state.total);
      info.textContent = `Εμφάνιση ${state.start}–${rangeEnd} από ${state.total.toLocaleString("el-GR")} αποτελέσματα`;
    } else {
      info.textContent = "";
    }
  }
  if (prevBtn) prevBtn.disabled = state.start <= 1;
  if (nextBtn) {
    nextBtn.disabled = nextStart > state.total || nextStart + state.rows - 1 > MAX_START_RESULTS;
  }
}

// Εμφανίζει τα αποτελέσματα ή μήνυμα κενού αποτελέσματος
function renderResults(data) {
  const container = getEl("search-results");
  const status = getEl("search-status");
  if (!container) return;

  container.innerHTML = "";
  const items = Array.isArray(data.items) ? data.items : [];
  state.total = Number(data.total || 0);

  if (items.length === 0) {
    if (status) status.textContent = "Δεν βρέθηκαν αποτελέσματα για τα επιλεγμένα φίλτρα.";
    updatePagination(0);
    return;
  }

  if (status) {
    const note = state.total > MAX_START_RESULTS ? " (πρόσβαση στα πρώτα 1.000)" : "";
    status.textContent = `${state.total.toLocaleString("el-GR")} αποτελέσματα${note}`;
  }

  items.forEach((item, index) => container.appendChild(createResultCard(item, index)));
  updatePagination(items.length);
}

// 5. Εκτελεί το Fetch request με προστασία από παλιές απαντήσεις και σφάλματα
async function runSearch() {
  const requestId = ++state.lastRequestId;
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
        // Αγνοείται αν το error body δεν είναι JSON
      }
      throw new Error(detail);
    }

    const data = await response.json();
    if (requestId !== state.lastRequestId) return;
    renderResults(data);
  } catch (err) {
    if (requestId !== state.lastRequestId) return;
    state.total = 0;
    if (container) container.innerHTML = "";
    if (status) status.textContent = `Σφάλμα επικοινωνίας: ${err.message}`;
    updatePagination(0);
  }
}

// Επαναφέρει ρητά όλα τα πεδία (αφού η πλευρική μπάρα & το sort είναι εκτός <form>)
function resetFilters() {
  ["search-q", "filter-city", "filter-topic", "filter-type", "filter-period", "sort-select"].forEach((id) => {
    const el = getEl(id);
    if (el) el.value = "";
  });
  const openRights = getEl("filter-open-rights");
  if (openRights) openRights.checked = false;

  state.start = 1;
  runSearch();
}

function initSearch() {
  const form = getEl("search-form");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    state.start = 1;
    runSearch();
  });

  ["filter-city", "filter-topic", "filter-type", "filter-period", "filter-open-rights", "sort-select"].forEach((id) => {
    getEl(id)?.addEventListener("change", () => {
      state.start = 1;
      runSearch();
    });
  });

  getEl("reset-filters")?.addEventListener("click", resetFilters);

  getEl("prev-page")?.addEventListener("click", () => {
    state.start = Math.max(1, state.start - state.rows);
    runSearch();
  });

  getEl("next-page")?.addEventListener("click", () => {
    const nextStart = state.start + state.rows;
    if (nextStart <= state.total && nextStart + state.rows - 1 <= MAX_START_RESULTS) {
      state.start = nextStart;
      runSearch();
    }
  });

  loadFilterOptions("el");
  // Ξεσχολίασε την επόμενη γραμμή αν θέλεις να φορτώνει αποτελέσματα αυτόματα μόλις ανοίγει η σελίδα:
  // runSearch();
}

document.addEventListener("DOMContentLoaded", initSearch);