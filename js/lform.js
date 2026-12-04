
let loginToastTimer;
let adminRedirecting = false;

function loginUser(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }

    if (adminRedirecting) return;

    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const selectedRole = document.querySelector('input[name="role"]:checked');

    if (!emailInput || !passwordInput) {
        showToast("Login form fields not found!");
        return;
    }

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
        showToast("Please enter email and password.");
        return;
    }

    if (!selectedRole) {
        showToast("Please select your role.");
        return;
    }

    const role = selectedRole.value.trim().toLowerCase();

    const adminEmail = "admin@foodshare.com";
    const adminPassword = "admin12345";

    if (role === "user") {
        if (email === adminEmail) {
            showToast("Admin credentials cannot be used for User Login!");
            return;
        }

        let users = [];

        try {
            users = JSON.parse(localStorage.getItem("users") || "[]");
        } catch (error) {
            users = [];
        }

        const user = users.find(u =>
            String(u.email || "").trim().toLowerCase() === email &&
            String(u.password || "") === password &&
            (!u.role || String(u.role).toLowerCase() === "user")
        );

        if (!user) {
            showToast("Invalid user email or password!");
            return;
        }

        sessionStorage.removeItem("isAdminLoggedIn");
        localStorage.removeItem("isAdminLoggedIn");

        localStorage.setItem("isLoggedIn", "true");

        localStorage.setItem("loggedInUser", JSON.stringify({
            name: user.name,
            email: user.email,
            phone: user.phone
        }));

        localStorage.setItem("username", user.name);
        localStorage.setItem("registeredEmail", user.email);

        showToast("Login successful! Welcome to FoodShare!");

        setTimeout(() => {
            window.location.assign(new URL("index.html", window.location.href).href);
        }, 500);

        return;
    }

    if (role === "admin") {
        if (email !== adminEmail || password !== adminPassword) {
            showToast("Invalid admin email or password!");
            return;
        }

        adminRedirecting = true;

        sessionStorage.setItem("isAdminLoggedIn", "true");
        localStorage.removeItem("isAdminLoggedIn");

        localStorage.removeItem("isLoggedIn");
        localStorage.removeItem("loggedInUser");
        localStorage.removeItem("username");
        localStorage.removeItem("registeredEmail");

        showToast("Admin login successful!");

        const dashboardURL = new URL("admin.html", window.location.href).href;

        window.setTimeout(() => {
            window.location.assign(dashboardURL);
        }, 500);

        return;
    }

    showToast("Invalid login role!");
}

function showToast(message) {
    let toast = document.getElementById("toast");
    let toastMessage = document.getElementById("toastMessage");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "toast";
        toast.className = "toast";

        toastMessage = document.createElement("span");
        toastMessage.id = "toastMessage";

        toast.appendChild(toastMessage);
        document.body.appendChild(toast);
    }

    if (!toastMessage) {
        toastMessage = document.createElement("span");
        toastMessage.id = "toastMessage";
        toast.appendChild(toastMessage);
    }

    toastMessage.textContent = message;
    toast.classList.add("show");

    clearTimeout(loginToastTimer);

    loginToastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

window.loginUser = loginUser;
window.showToast = showToast;

document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("form");

    if (form) {
        form.addEventListener("submit", loginUser);
    }
});
