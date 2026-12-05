
function registerUser(event) {
    event.preventDefault();

    let name = document.getElementById("name").value.trim();
    let email = document.getElementById("email").value.trim().toLowerCase();
    let phone = document.getElementById("phone").value.trim();
    let password = document.getElementById("password").value;

    const adminEmail = "admin@foodshare.com";

    if (!name || !email || !phone || !password) {
        showToast("Please fill all the details.");
        return;
    }

    if (!/^[A-Za-z ]{3,30}$/.test(name)) {
        showToast("Please enter a valid name.");
        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showToast("Please enter a valid email.");
        return;
    }

    if (!/^[6-9][0-9]{9}$/.test(phone)) {
        showToast("Please enter a valid 10 digit phone number.");
        return;
    }

    if (password.length < 8) {
        showToast("Password must contain at least 8 characters.");
        return;
    }

    if (email === adminEmail) {
        showToast("This email is reserved for Admin.");
        return;
    }

    let users = JSON.parse(localStorage.getItem("users") || "[]");

    let existingUser = users.find(
        user => String(user.email || "").trim().toLowerCase() === email
    );

    if (existingUser) {
        showToast("This email is already registered. Please login.");
        return;
    }

    let newUser = {
        name: name,
        email: email,
        phone: phone,
        password: password,
        role: "user"
    };

    users.push(newUser);

    localStorage.setItem("users", JSON.stringify(users));

    localStorage.setItem("username", name);
    localStorage.setItem("registeredEmail", email);

    showToast("Registration successful!");

    setTimeout(() => {
        window.location.href = "login.html";
    }, 1500);
}

function showToast(message) {
    const toast = document.getElementById("toast");
    const toastMessage = document.getElementById("toastMessage");

    if (!toast || !toastMessage) {
        let fallback = document.getElementById("fallbackToast");
        if (!fallback) {
            fallback = document.createElement("div");
            fallback.id = "fallbackToast";
            fallback.style.cssText = "position:fixed;bottom:24px;right:24px;z-index:9999;background:#168A5B;color:#fff;padding:12px 18px;border-radius:10px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,0.2);";
            document.body.appendChild(fallback);
        }
        fallback.innerText = message;
        fallback.style.display = "block";
        setTimeout(() => { fallback.style.display = "none"; }, 3000);
        return;
    }

    toastMessage.innerText = message;
    toast.classList.add("show");

    setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}
