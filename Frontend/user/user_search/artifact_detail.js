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

// Διαβάζει καθαρό κείμενο από strings, λίστες ή lang-aware objects (παραλείπει URLs & διπλότυπα)
function extractReadableText(value, preferredLangs = ["el", "en", "def"]) {
  if (typeof value === "number") return String(value);
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed && !/^https?:\/\//i.test(trimmed) ? trimmed : null;
  }
  if (Array.isArray(value)) {
    const parts = value.map((v) => extractReadableText(v, preferredLangs)).filter(Boolean);
    return parts.length ? [...new Set(parts)].join(", ") : null;
  }
  if (value && typeof value === "object") {
    for (const lang of preferredLangs) {
      if (value[lang]) {
        const text = extractReadableText(value[lang], preferredLangs);
        if (text) return text;
      }
    }
    const parts = Object.values(value)
      .map((v) => extractReadableText(v, preferredLangs))
      .filter(Boolean);
    return parts.length ? [...new Set(parts)].join(", ") : null;
  }
  return null;
}

// Βρίσκει την καλύτερη διαθέσιμη χρονολογία, δίνοντας προτεραιότητα στο zxx για εύρη όπως "1889/1910"
function formatYear(item) {
  const direct =
    extractReadableText(item.year) ||
    extractReadableText(item.dcDate) ||
    extractReadableText(item.dctermsCreated) ||
    extractReadableText(item.dctermsIssued);
  if (direct) return direct;

  const tsLang = item.edmTimespanLabelLangAware;
  if (tsLang && typeof tsLang === "object") {
    const exactDates = extractReadableText(tsLang.zxx, []);
    const labelDates =
      extractReadableText(tsLang.el, []) ||
      extractReadableText(tsLang.en, []) ||
      extractReadableText(tsLang.def, []);

    if (exactDates && labelDates && exactDates.toLowerCase() !== labelDates.toLowerCase()) {
      return `${exactDates} (${labelDates})`;
    }
    if (exactDates || labelDates) return exactDates || labelDates;
  }

  // Έσχατη λύση: μόνο αριθμητικές χρονολογίες ή εύρη από το edmTimespanLabel
  if (Array.isArray(item.edmTimespanLabel)) {
    const numeric = item.edmTimespanLabel
      .map((entry) => (typeof entry === "string" ? entry : entry?.def))
      .filter((v) => typeof v === "string" && /^\d{3,4}(\s*[/-]\s*\d{3,4})?$/.test(v.trim()));
    if (numeric.length) return [...new Set(numeric.map((v) => v.trim()))].join(", ");
  }

  return MISSING;
}

// Συνδυάζει τον γενικό τύπο (π.χ. Εικόνα) με τον ειδικό αν υπάρχει (π.χ. Albumblatt (Papier))
function formatType(item) {
  const base = TYPE_LABELS[item.type] || item.type || "";
  const specific = extractReadableText(item.dcTypeLangAware, ["el", "en", "de", "def"]);
  if (base && specific && specific.toLowerCase() !== base.toLowerCase()) {
    return `${base} · ${specific}`;
  }
  return base || specific || MISSING;
}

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
  const title =
    String(first(item.title) || "").trim() ||
    extractReadableText(item.dcTitleLangAware) ||
    "Χωρίς τίτλο";
  const typeLabel = TYPE_LABELS[item.type] || item.type || "";
  const provider = extractReadableText(item.dataProvider) || first(item.dataProvider) || MISSING;
  const creator =
    extractReadableText(item.dcCreatorLangAware) ||
    extractReadableText(item.dcCreator) ||
    extractReadableText(item.edmAgentLabelLangAware) ||
    extractReadableText(item.edmAgentLabel) ||
    extractReadableText(item.dcContributor);
  const place =
    saved.place ||
    extractReadableText(item.edmPlaceAltLabelLangAware?.el) ||
    extractReadableText(item.edmPlaceLabelLangAware, ["el", "en", "de", "def"]) ||
    extractReadableText(item.country) ||
    "";

  document.title = `${title} - CultureTrip Europe`;
  getEl("detail-title").textContent = title;
  getEl("detail-subtitle").textContent = [place, typeLabel].filter(Boolean).join(" · ");
  getEl("detail-type").textContent = formatType(item);
  getEl("detail-creator").textContent = creator || MISSING;
  getEl("detail-year").textContent = formatYear(item);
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