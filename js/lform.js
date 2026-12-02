
function loginUser(event) {
    if (event) {
        event.preventDefault();
    }

    let email = document.getElementById("email").value.trim().toLowerCase();
    let password = document.getElementById("password").value;

    let selectedRole = document.querySelector('input[name="role"]:checked');

    if (!selectedRole) {
        showToast("Please select your role.");
        return;
    }

    let role = selectedRole.value;

    const adminEmail = "admin@foodshare.com";
    const adminPassword = "admin12345";

    // USER LOGIN
    if (role === "user") {

        // Block Admin credentials
        if (email === adminEmail || password === adminPassword) {
            showToast("Admin credentials cannot be used for User Login!");
            return;
        }

        let users = JSON.parse(localStorage.getItem("users") || "[]");

        let user = users.find(
            u => u.email.toLowerCase() === email &&
                 u.password === password &&
                 u.role === "user"
        );

        if (user) {
            localStorage.setItem("isLoggedIn", "true");

            localStorage.setItem("loggedInUser", JSON.stringify({
                name: user.name,
                email: user.email,
                phone: user.phone
            }));

            localStorage.setItem("username", user.name);
            localStorage.setItem("registeredEmail", user.email);

            localStorage.removeItem("isAdminLoggedIn");

            showToast("Login successful! Welcome to FoodShare 🌱");

            setTimeout(() => {
                window.location.href = "index.html";
            }, 1000);

        } else {
            showToast("Invalid user email or password! ❌");
        }
    }

    // ADMIN LOGIN
    else if (role === "admin") {

        if (email !== adminEmail || password !== adminPassword) {
            showToast("Invalid admin email or password! ❌");
            return;
        }

        localStorage.setItem("isAdminLoggedIn", "true");

        localStorage.removeItem("isLoggedIn");
        localStorage.removeItem("loggedInUser");
        localStorage.removeItem("username");
        localStorage.removeItem("registeredEmail");

        showToast("Admin login successful! 🛡️");

        setTimeout(() => {
            window.location.href = "admin.html";
        }, 1000);
    }
}


// TOAST MESSAGE
function showToast(message) {
    const toast = document.getElementById("toast");
    const toastMessage = document.getElementById("toastMessage");

    if (!toast || !toastMessage) {
        console.error("Toast elements not found!");
        return;
    }

    toastMessage.innerText = message;
    toast.classList.add("show");

    setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}
