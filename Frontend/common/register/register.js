const USER_KEY = "culturetrip_user";
const email = document.querySelector("#email");
const password = document.querySelector("#password");
const loginButton = document.querySelector(".btn-login");
const loginError = document.querySelector(".login-error");

async function login() {
  if (loginButton.disabled || !email.reportValidity() || !password.reportValidity()) return;

  loginButton.disabled = true;
  loginError.hidden = true;
  loginError.textContent = "";

  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ email: email.value.trim(), password: password.value }),
    });
    const data = await response.json();
    if (response.ok) {
      const savedName = data.firstName || data.name || data.user?.firstName;
      if (typeof savedName === "string" && savedName.trim()) {
        localStorage.setItem(USER_KEY, savedName.trim());
      }
      window.location.assign(data.redirect);
      return;
    }
    loginError.textContent = data.error || "Η σύνδεση απέτυχε. Δοκίμασε ξανά.";
  } catch {
    loginError.textContent = "Δεν ήταν δυνατή η επικοινωνία με τον διακομιστή. Δοκίμασε ξανά.";
  } finally {
    loginButton.disabled = false;
  }
  loginError.hidden = false;
}

loginButton.addEventListener("click", login);
for (const input of [email, password]) {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      login();
    }
  });
}