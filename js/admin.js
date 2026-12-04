if (role === "admin") {
    const adminEmail = "admin@foodshare.com";
    const adminPassword = "admin12345";

    if (email !== adminEmail || password !== adminPassword) {
        showToast("Invalid admin email or password!");
        return;
    }

    sessionStorage.setItem("isAdminLoggedIn", "true");
    localStorage.removeItem("isAdminLoggedIn");

    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("loggedInUser");
    localStorage.removeItem("username");
    localStorage.removeItem("registeredEmail");

    showToast("Admin login successful!");

    setTimeout(() => {
        window.location.replace(
            new URL("admin.html", document.baseURI).href
        );
    }, 1000);
}