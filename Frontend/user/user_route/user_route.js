// Endpoint του backend που επιστρέφει μόνο τις διαδρομές του συνδεδεμένου χρήστη
const ROUTES_API_URL = "/api/routes";

// Άλλαξέ το προσωρινά σε true μόνο για να δεις την κενή οθόνη πριν φτιαχτεί το /api/routes στο backend
const PREVIEW_EMPTY_WITHOUT_BACKEND = false;

const getEl = (id) => document.getElementById(id);

function setView(mode, message = "") {
  const statusEl = getEl("routes-status");
  const emptyEl = getEl("routes-empty");
  const listEl = getEl("routes-list");

  if (emptyEl) emptyEl.hidden = mode !== "empty";
  if (listEl) listEl.hidden = mode !== "list";

  if (statusEl) {
    statusEl.textContent = message;
    statusEl.hidden = !message;
  }
}

// Δημιουργία καρτών όταν το backend αρχίσει να επιστρέφει αποθηκευμένες διαδρομές
function renderRoutesList(routes) {
  const listEl = getEl("routes-list");
  if (!listEl) return;
  listEl.innerHTML = "";

  routes.forEach((route) => {
    const card = document.createElement("article");
    card.className = "route-card";

    const title = document.createElement("h3");
    title.textContent = route.title || "Χωρίς τίτλο";

    const desc = document.createElement("p");
    desc.textContent = route.description || "Χωρίς περιγραφή";

    card.append(title, desc);

    if (typeof route.items_count === "number") {
      const count = document.createElement("p");
      count.textContent = `${route.items_count} τεκμήρια`;
      card.appendChild(count);
    }

    listEl.appendChild(card);
  });
}

async function loadUserRoutes() {
  if (PREVIEW_EMPTY_WITHOUT_BACKEND) {
    setView("empty");
    return;
  }

  setView("loading", "Φόρτωση διαδρομών...");

  try {
    const response = await fetch(ROUTES_API_URL, { credentials: "same-origin" });

    // Αν ο χρήστης δεν είναι συνδεδεμένος, δεν εμφανίζουμε το empty state
    if (response.status === 401) {
      setView("error", "Πρέπει να συνδεθείς για να δεις τις προσωπικές σου διαδρομές.");
      return;
    }

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errBody = await response.json();
        if (typeof errBody?.detail === "string") detail = errBody.detail;
      } catch {
        // Αγνοείται αν το error body δεν είναι JSON
      }
      throw new Error(detail);
    }

    const data = await response.json();
    const routes = Array.isArray(data) ? data : (data.routes || data.items || []);

    if (routes.length === 0) {
      setView("empty");
    } else {
      renderRoutesList(routes);
      setView("list");
    }
  } catch (err) {
    setView("error", `Δεν ήταν δυνατή η φόρτωση των διαδρομών: ${err.message}`);
  }
}

function initRoutesPage() {
  const createBtn = getEl("create-first-route-btn");
  const notice = getEl("create-route-notice");

  createBtn?.addEventListener("click", () => {
    // Εδώ θα ανοίξει το modal ή η σελίδα δημιουργίας διαδρομής μόλις υλοποιηθεί το POST /api/routes
    if (notice) {
      notice.textContent = "Η φόρμα δημιουργίας διαδρομής θα συνδεθεί με το backend (POST /api/routes).";
      notice.hidden = false;
    }
  });

  loadUserRoutes();
}

document.addEventListener("DOMContentLoaded", initRoutesPage);