// Ανοίγει / κλείνει το μενού όταν πατάει ο χρήστης το κουμπί
function myFunction() {
  const dropdown = document.getElementById("myDropdown");
  if (dropdown) {
    dropdown.classList.toggle("show");
  }
}

// Κλείνει το μενού όταν ο χρήστης πατήσει έξω από αυτό
window.addEventListener("click", (event) => {
  if (!event.target.closest(".dropbtn")) {
    const dropdowns = document.getElementsByClassName("dropdown-content");
    for (let i = 0; i < dropdowns.length; i++) {
      dropdowns[i].classList.remove("show");
    }
  }
});

// Τρέχει μόλις φορτώσει η HTML (επειδή το script μπαίνει στο <head> χωρίς defer)
document.addEventListener("DOMContentLoaded", () => {
  const USER_KEY = "culturetrip_user";
  // Άλλαξε το path αν το κεντρικό index.html βρίσκεται σε άλλο φάκελο
  const LOGOUT_PAGE = "../../index.html";

  // 1. Εμφάνιση του ονόματος χρήστη στο κουμπί του dropdown
  const userBtn = document.getElementById("userBtn") || document.querySelector(".dropbtn");
  const savedUser = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);

  if (userBtn && savedUser) {
    let name = savedUser;
    try {
      const parsed = JSON.parse(savedUser);
      if (typeof parsed === "string") {
        name = parsed;
      } else if (parsed && typeof parsed === "object") {
        name = parsed.firstName || parsed.name || parsed.username || "";
      }
    } catch {
      // Αν είναι αποθηκευμένο ως απλό κείμενο (π.χ. "Μαρία"), μένει ως έχει
    }

    if (typeof name === "string" && name.trim()) {
      userBtn.textContent = name.trim();
    }
  }

  // 2. Αποσύνδεση (Logout)
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async (event) => {
      event.preventDefault();

      try {
        await fetch("/api/logout", {
          method: "POST",
          credentials: "same-origin",
        });
      } catch {
        // Αν δεν υπάρχει ακόμα endpoint /api/logout στον server, συνεχίζει κανονικά
      }

      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(USER_KEY);
      window.location.assign(LOGOUT_PAGE);
    });
  }
});