const MISSING = "Μη διαθέσιμη πληροφορία";

const TYPE_LABELS = {
  IMAGE: "Εικόνα",
  TEXT: "Κείμενο",
  VIDEO: "Βίντεο",
  SOUND: "Ήχος",
  "3D": "Τρισδιάστατο (3D)",
};

const RIGHTS_LABELS = {
  InC: "In Copyright (Προστατεύεται από πνευματικά δικαιώματα)",
  "InC-EDU": "In Copyright – Επιτρέπεται εκπαιδευτική χρήση",
  "InC-NC": "In Copyright – Μόνο μη εμπορική χρήση",
  "NoC-OKLR": "No Copyright – Άλλοι νομικοί περιορισμοί",
  "NoC-NC": "No Copyright – Μόνο μη εμπορική χρήση",
  CNE: "Copyright Not Evaluated (Δεν έχει αξιολογηθεί)",
  UND: "Copyright Undetermined (Απροσδιόριστα δικαιώματα)",
  NKC: "No Known Copyright (Χωρίς γνωστά δικαιώματα)",
};

const getEl = (id) => document.getElementById(id);
const first = (v) => (Array.isArray(v) ? v[0] : v) ?? null;
const isHttp = (u) => typeof u === "string" && /^https?:\/\//.test(u);

// Εμφανίζει placeholder αν λείπει ή αποτύχει να φορτώσει η εικόνα
function showPlaceholder(container, caption) {
  container.innerHTML = "";
  const box = document.createElement("div");
  box.className = "artifact-placeholder sand detail-placeholder";
  box.textContent = "Χωρίς διαθέσιμη εικόνα";
  container.appendChild(box);
  caption.textContent = "";
  caption.hidden = true;
}

// Μετατρέπει γνωστά URL αδειών σε ευανάγνωστη περιγραφή
function formatRights(url) {
  if (typeof url !== "string" || !url.trim()) return MISSING;
  if (/creativecommons\.org\/publicdomain\/mark/i.test(url)) {
    return "Public Domain Mark (Ελεύθερη χρήση)";
  }
  if (/creativecommons\.org\/publicdomain\/zero/i.test(url)) {
    return "CC0 (Κοινό κτήμα)";
  }
  const cc = url.match(/creativecommons\.org\/licenses\/([^/]+)\/([^/]+)/i);
  if (cc) return `Creative Commons ${cc[1].toUpperCase()} ${cc[2]}`;
  const rs = url.match(/rightsstatements\.org\/vocab\/([^/]+)/i);
  if (rs && RIGHTS_LABELS[rs[1]]) return RIGHTS_LABELS[rs[1]];
  return url;
}

document.addEventListener("DOMContentLoaded", () => {
  // Επιστροφή στα αποτελέσματα αναζήτησης
  getEl("back-to-results")?.addEventListener("click", () => {
    if (window.history.length > 1 && document.referrer.includes("user_search.html")) {
      window.history.back();
    } else {
      window.location.href = "user_search.html";
    }
  });

  // Ανάγνωση του επιλεγμένου τεκμηρίου που αποθήκευσε το user_search.js
  const requestedId = new URLSearchParams(window.location.search).get("id");
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem("selectedArtifact") || "null");
  } catch {
    saved = null;
  }

  const item = saved?.item;
  if (!item || (requestedId && item.id && item.id !== requestedId)) {
    getEl("detail-error").hidden = false;
    return;
  }

  // Συμπλήρωση τίτλου, υπότιτλου και μεταδεδομένων
  const title = first(item.title) || "Χωρίς τίτλο";
  const typeLabel = TYPE_LABELS[item.type] || item.type || "";
  const provider = first(item.dataProvider) || MISSING;
  const creator = Array.isArray(item.dcCreator)
    ? item.dcCreator.map((v) => String(v || "").trim()).filter(Boolean).join(", ")
    : String(item.dcCreator || "").trim();
  const place = saved.place || first(item.country) || "";

  document.title = `${title} - CultureTrip Europe`;
  getEl("detail-title").textContent = title;
  getEl("detail-subtitle").textContent = [place, typeLabel].filter(Boolean).join(" · ");
  getEl("detail-type").textContent = typeLabel || MISSING;
  getEl("detail-creator").textContent = creator || MISSING;
  getEl("detail-year").textContent = first(item.year) || first(item.dcDate) || MISSING;
  getEl("detail-provider").textContent = provider;

  // Δικαιώματα χρήσης (με σύνδεσμο αν είναι http/https URL)
  const rightsUrl = first(item.rights);
  const rightsEl = getEl("detail-rights");
  rightsEl.textContent = "";
  if (isHttp(rightsUrl)) {
    const a = document.createElement("a");
    a.href = rightsUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = formatRights(rightsUrl);
    rightsEl.appendChild(a);
  } else {
    rightsEl.textContent = formatRights(rightsUrl);
  }

  // Εικόνα τεκμηρίου & λεζάντα πηγής
  const media = getEl("detail-media");
  const caption = getEl("detail-caption");
  const imgUrl = first(item.edmPreview);
  if (isHttp(imgUrl)) {
    const img = document.createElement("img");
    img.className = "detail-image";
    img.src = imgUrl;
    img.alt = title;
    img.addEventListener("error", () => showPlaceholder(media, caption));
    media.appendChild(img);
    if (provider !== MISSING) {
      caption.textContent = `Πηγή εικόνας: ${provider}`;
      caption.hidden = false;
    }
  } else {
    showPlaceholder(media, caption);
  }

  // Κουμπιά ενέργειας (data attributes για μελλοντική σύνδεση με διαδρομές)
  const addBtn = getEl("detail-add-btn");
  addBtn.dataset.itemId = item.id || "";
  addBtn.dataset.itemTitle = title;

  const extLink = getEl("detail-europeana-link");
  if (isHttp(item.guid)) {
    extLink.href = item.guid;
    extLink.hidden = false;
  }

  getEl("detail-content").hidden = false;
});