const USER_KEY = "culturetrip_user";
const FAVOURITES_KEY = "culturetrip_favourites";
const LOGOUT_PAGE = "../../index.html";
const MIN_PASSWORD_LENGTH = 8;

// Σύνοψη προφίλ
const avatarInitials = document.querySelector("#avatarInitials");
const summaryName = document.querySelector("#summaryName");
const summaryEmail = document.querySelector("#summaryEmail");
const favouritesCount = document.querySelector("#favouritesCount");
const routesCount = document.querySelector("#routesCount");

// Φόρμα προσωπικών στοιχείων
const profileForm = document.querySelector("#profileForm");
const firstNameInput = document.querySelector("#firstName");
const lastNameInput = document.querySelector("#lastName");
const emailInput = document.querySelector("#email");
const saveProfileBtn = document.querySelector("#saveProfileBtn");
const profileMessage = document.querySelector("#profileMessage");

// Φόρμα αλλαγής κωδικού
const passwordForm = document.querySelector("#passwordForm");
const currentPasswordInput = document.querySelector("#currentPassword");
const newPasswordInput = document.querySelector("#newPassword");
const confirmPasswordInput = document.querySelector("#confirmPassword");
const savePasswordBtn = document.querySelector("#savePasswordBtn");
const passwordMessage = document.querySelector("#passwordMessage");

// Διαγραφή λογαριασμού
const deleteAccountBtn = document.querySelector("#deleteAccountBtn");
const deleteMessage = document.querySelector("#deleteMessage");

const toggleButtons = document.querySelectorAll(".toggle-password");

function showMessage(element, text, type, focusField) {
  element.textContent = text;
  element.classList.remove("is-error", "is-success");
  element.classList.add(type === "success" ? "is-success" : "is-error");
  element.hidden = false;
  if (focusField) focusField.focus();
}

function clearMessage(element) {
  element.textContent = "";
  element.classList.remove("is-error", "is-success");
  element.hidden = true;
}

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

function getInitials(first, last) {
  const f = (first || "").trim().charAt(0);
  const l = (last || "").trim().charAt(0);
  const initials = (f + l).toLocaleUpperCase("el-GR");
  return initials || "U";
}

function updateSummary({ firstName, lastName, email }) {
  const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
  avatarInitials.textContent = getInitials(firstName, lastName);
  summaryName.textContent = fullName || "Χρήστης";
  summaryEmail.textContent = email && email.trim() ? email.trim() : "—";
}

function updateNavbarName(firstName) {
  const cleanName = (firstName || "").trim();
  if (!cleanName) return;

  localStorage.setItem(USER_KEY, cleanName);
  const userBtn = document.getElementById("userBtn") || document.querySelector(".dropbtn");
  if (userBtn) {
    userBtn.textContent = cleanName;
  }
}

function getLocalFavouritesCount() {
  try {
    const raw = localStorage.getItem(FAVOURITES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function setPasswordVisibility(button, show) {
  const input = document.getElementById(button.dataset.target);
  if (!input) return;

  input.type = show ? "text" : "password";
  button.setAttribute("aria-pressed", String(show));

  const eye = button.querySelector(".icon-eye");
  const eyeOff = button.querySelector(".icon-eye-off");
  if (eye && eyeOff) {
    eye.hidden = show;
    eyeOff.hidden = !show;
  }
}

// Εμφάνιση / απόκρυψη κωδικών
for (const button of toggleButtons) {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.target);
    if (!input) return;
    setPasswordVisibility(button, input.type === "password");
  });
}

// Φόρτωση στοιχείων προφίλ
async function loadProfile() {
  // Άμεση προεπισκόπηση από το localStorage μέχρι να απαντήσει ο server
  favouritesCount.textContent = String(getLocalFavouritesCount());

  const savedName = (localStorage.getItem(USER_KEY) || "").trim();
  if (savedName) {
    firstNameInput.value = savedName;
    updateSummary({ firstName: savedName, lastName: "", email: "" });
  }

  try {
    const response = await fetch("/api/profile", {
      credentials: "same-origin",
    });

    if (!response.ok) return;

    const data = await parseJsonSafe(response);
    const first = (data.firstName || data.name || savedName || "").trim();
    const last = (data.lastName || "").trim();
    const mail = (data.email || "").trim();

    firstNameInput.value = first;
    lastNameInput.value = last;
    emailInput.value = mail;

    updateSummary({ firstName: first, lastName: last, email: mail });
    updateNavbarName(first);

    if (typeof data.favouritesCount === "number") {
      favouritesCount.textContent = String(data.favouritesCount);
    }
    if (typeof data.routesCount === "number") {
      routesCount.textContent = String(data.routesCount);
    }
  } catch {
    // Αν δεν τρέχει ακόμη ο server, μένουν τα τοπικά στοιχεία χωρίς σφάλμα
  }
}

// Αποθήκευση προσωπικών στοιχείων
profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (saveProfileBtn.disabled) return;

  clearMessage(profileMessage);

  const first = firstNameInput.value.trim();
  const last = lastNameInput.value.trim();
  const mail = emailInput.value.trim();

  if (!first) {
    showMessage(profileMessage, "Συμπλήρωσε το όνομά σου.", "error", firstNameInput);
    return;
  }

  if (!last) {
    showMessage(profileMessage, "Συμπλήρωσε το επίθετό σου.", "error", lastNameInput);
    return;
  }

  if (!mail || !emailInput.checkValidity()) {
    showMessage(profileMessage, "Συμπλήρωσε μια έγκυρη διεύθυνση email.", "error", emailInput);
    return;
  }

  saveProfileBtn.disabled = true;

  try {
    const response = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        firstName: first,
        lastName: last,
        email: mail,
      }),
    });

    const data = await parseJsonSafe(response);

    if (response.ok) {
      updateSummary({ firstName: first, lastName: last, email: mail });
      updateNavbarName(first);
      showMessage(profileMessage, "Οι αλλαγές αποθηκεύτηκαν επιτυχώς.", "success");
      return;
    }

    showMessage(
      profileMessage,
      data.error || "Δεν ήταν δυνατή η αποθήκευση των αλλαγών. Δοκίμασε ξανά.",
      "error"
    );
  } catch {
    showMessage(
      profileMessage,
      "Δεν ήταν δυνατή η επικοινωνία με τον διακομιστή. Δοκίμασε ξανά.",
      "error"
    );
  } finally {
    saveProfileBtn.disabled = false;
  }
});

// Αλλαγή κωδικού πρόσβασης
passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (savePasswordBtn.disabled) return;

  clearMessage(passwordMessage);

  const currentPassword = currentPasswordInput.value;
  const newPassword = newPasswordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  if (!currentPassword) {
    showMessage(passwordMessage, "Συμπλήρωσε τον τρέχοντα κωδικό σου.", "error", currentPasswordInput);
    return;
  }

  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    showMessage(
      passwordMessage,
      `Ο νέος κωδικός πρέπει να έχει τουλάχιστον ${MIN_PASSWORD_LENGTH} χαρακτήρες.`,
      "error",
      newPasswordInput
    );
    return;
  }

  if (newPassword === currentPassword) {
    showMessage(
      passwordMessage,
      "Ο νέος κωδικός πρέπει να διαφέρει από τον τρέχοντα.",
      "error",
      newPasswordInput
    );
    return;
  }

  if (newPassword !== confirmPassword) {
    showMessage(passwordMessage, "Οι νέοι κωδικοί δεν ταιριάζουν.", "error", confirmPasswordInput);
    return;
  }

  savePasswordBtn.disabled = true;

  try {
    const response = await fetch("/api/profile/password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        currentPassword,
        newPassword,
        confirmPassword,
      }),
    });

    const data = await parseJsonSafe(response);

    if (response.ok) {
      passwordForm.reset();
      for (const button of toggleButtons) {
        setPasswordVisibility(button, false);
      }
      showMessage(passwordMessage, "Ο κωδικός πρόσβασης ενημερώθηκε επιτυχώς.", "success");
      return;
    }

    showMessage(
      passwordMessage,
      data.error || "Δεν ήταν δυνατή η αλλαγή κωδικού. Έλεγξε τον τρέχοντα κωδικό σου.",
      "error"
    );
  } catch {
    showMessage(
      passwordMessage,
      "Δεν ήταν δυνατή η επικοινωνία με τον διακομιστή. Δοκίμασε ξανά.",
      "error"
    );
  } finally {
    savePasswordBtn.disabled = false;
  }
});

// Διαγραφή λογαριασμού
deleteAccountBtn.addEventListener("click", async () => {
  if (deleteAccountBtn.disabled) return;

  clearMessage(deleteMessage);

  const confirmed = window.confirm(
    "Θέλεις σίγουρα να διαγράψεις μόνιμα τον λογαριασμό σου; Η ενέργεια αυτή δεν μπορεί να αναιρεθεί."
  );
  if (!confirmed) return;

  deleteAccountBtn.disabled = true;

  try {
    const response = await fetch("/api/profile", {
      method: "DELETE",
      credentials: "same-origin",
    });

    const data = await parseJsonSafe(response);

    if (response.ok) {
      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(USER_KEY);
      localStorage.removeItem(FAVOURITES_KEY);
      window.location.assign(LOGOUT_PAGE);
      return;
    }

    showMessage(
      deleteMessage,
      data.error || "Δεν ήταν δυνατή η διαγραφή του λογαριασμού. Δοκίμασε ξανά.",
      "error"
    );
  } catch {
    showMessage(
      deleteMessage,
      "Δεν ήταν δυνατή η επικοινωνία με τον διακομιστή. Δοκίμασε ξανά.",
      "error"
    );
  } finally {
    deleteAccountBtn.disabled = false;
  }
});

// Αρχικοποίηση κατά το φόρτωμα
loadProfile();