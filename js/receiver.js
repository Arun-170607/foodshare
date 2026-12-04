
document.addEventListener("DOMContentLoaded", () => {

    const $ = id => document.getElementById(id);

    const readData = key => {
        try {
            return JSON.parse(localStorage.getItem(key) || "[]");
        } catch {
            return [];
        }
    };

    const saveData = (key, data) => {
        localStorage.setItem(key, JSON.stringify(data));
    };

    const getUsers = () => readData("users");
    const getReceivers = () => readData("receiverUsers");
    const getDonations = () => readData("foodDonations");
    const getRequests = () => readData("foodRequests");

    let toastTimer;

    function showToast(message) {
        const toast = $("toast");
        const toastMessage = $("toastMessage");

        if (!toast || !toastMessage) return;

        toastMessage.textContent = message;
        toast.classList.add("show");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 3000);
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function switchForm(type) {
        const login = type === "login";

        $("receiverLoginForm").style.display = login ? "block" : "none";
        $("receiverRegisterForm").style.display = login ? "none" : "block";

        $("showReceiverLogin").classList.toggle("active", login);
        $("showReceiverRegister").classList.toggle("active", !login);
    }

    $("showReceiverLogin").addEventListener("click", () => switchForm("login"));
    $("showReceiverRegister").addEventListener("click", () => switchForm("register"));
    $("goToReceiverLogin").addEventListener("click", () => switchForm("login"));
    $("goToReceiverRegister").addEventListener("click", () => switchForm("register"));

    function isAdminEmail(email) {
        return email === "admin@foodshare.com";
    }

    function isUserEmail(email) {
        return getUsers().some(user =>
            String(user.email || "").trim().toLowerCase() === email
        );
    }

    function isReceiverSessionValid() {
        return sessionStorage.getItem("isReceiverLoggedIn") === "true" &&
            Boolean(sessionStorage.getItem("loggedInReceiver"));
    }

    function getCurrentReceiver() {
        try {
            return JSON.parse(sessionStorage.getItem("loggedInReceiver") || "null");
        } catch {
            return null;
        }
    }

    function getReceiverNotifications() {
        return readData("receiverNotifications");
    }

    function getStatusCache() {
        try {
            return JSON.parse(localStorage.getItem("receiverRequestStatusCache") || "{}");
        } catch {
            return {};
        }
    }

    function saveStatusCache(cache) {
        localStorage.setItem("receiverRequestStatusCache", JSON.stringify(cache));
    }

    function loadNotificationPanel() {
        const receiver = getCurrentReceiver();

        if (!receiver) return;

        const notifications = getReceiverNotifications();

        const myNotifications = notifications.filter(notification =>
            String(notification.receiverEmail || "").toLowerCase() ===
            String(receiver.email || "").toLowerCase()
        );

        const list = $("notificationList");
        const count = $("notificationCount");

        if (!list || !count) return;

        const unread = myNotifications.filter(item => !item.read).length;

        count.textContent = unread;
        count.style.display = unread > 0 ? "flex" : "none";

        list.innerHTML = "";

        if (myNotifications.length === 0) {
            list.innerHTML = `
                <p class="no-notifications">No notifications yet.</p>
            `;
            return;
        }

        myNotifications.slice().reverse().forEach(notification => {

            const item = document.createElement("div");

            item.className = `notification-item ${notification.read ? "read" : "unread"}`;

            const approved = notification.status.toLowerCase() === "approved";

            item.innerHTML = `
                <div class="notification-icon ${approved ? "approved-icon" : "rejected-icon"}">
                    <i class="bi ${approved ? "bi-check-circle-fill" : "bi-x-circle-fill"}"></i>
                </div>

                <div class="notification-content">
                    <strong>${approved ? "Request Approved!" : "Request Rejected!"}</strong>

                    <p>${escapeHTML(notification.message)}</p>

                    <small>
                        ${escapeHTML(notification.date || "")}
                    </small>
                </div>
            `;

            list.appendChild(item);
        });
    }

    function syncRequestNotifications(showAlert = true) {

        const receiver = getCurrentReceiver();

        if (!receiver) return;

        const requests = getRequests();

        const cache = getStatusCache();

        const notifications = getReceiverNotifications();

        let cacheChanged = false;
        let notificationsChanged = false;

        const myRequests = requests.filter(request =>
            String(request.receiverEmail || "").trim().toLowerCase() ===
            String(receiver.email || "").trim().toLowerCase()
        );

        myRequests.forEach(request => {

            const requestId = String(request.id);
            const currentStatus = String(request.status || "Pending").toLowerCase();

            const previousStatus = cache[requestId];

            if (previousStatus === undefined) {

                cache[requestId] = currentStatus;
                cacheChanged = true;
                return;
            }

            if (
                previousStatus === "pending" &&
                ["approved", "rejected"].includes(currentStatus)
            ) {

                const notificationId = `${requestId}_${currentStatus}`;

                const alreadyExists = notifications.some(notification =>
                    String(notification.id) === notificationId
                );

                if (!alreadyExists) {

                    const approved = currentStatus === "approved";

                    notifications.push({
                        id: notificationId,
                        requestId: request.id,
                        receiverEmail: receiver.email,
                        foodName: request.foodName || "Food",
                        status: approved ? "Approved" : "Rejected",
                        message: approved
                            ? `Your food request for ${request.foodName || "Food"} has been approved by Admin!`
                            : `Sorry! Your food request for ${request.foodName || "Food"} has been rejected by Admin.`,
                        date: new Date().toLocaleString(),
                        read: false
                    });

                    notificationsChanged = true;

                    if (showAlert) {
                        showToast(
                            approved
                                ? `Your ${request.foodName || "food"} request has been approved!`
                                : `Your ${request.foodName || "food"} request has been rejected!`
                        );
                    }
                }
            }

            if (cache[requestId] !== currentStatus) {
                cache[requestId] = currentStatus;
                cacheChanged = true;
            }
        });

        if (cacheChanged) {
            saveStatusCache(cache);
        }

        if (notificationsChanged) {
            saveData("receiverNotifications", notifications);
        }

        loadNotificationPanel();
    }

    function updateNotificationVisibility(show) {
        const wrapper = $("notificationWrapper");

        if (wrapper) {
            wrapper.style.display = show ? "inline-block" : "none";
        }
    }

    $("notificationBtn").addEventListener("click", () => {

        const panel = $("notificationPanel");

        if (!panel) return;

        panel.style.display =
            panel.style.display === "block" ? "none" : "block";

        loadNotificationPanel();
    });

    $("markAllReadBtn").addEventListener("click", () => {

        const receiver = getCurrentReceiver();

        if (!receiver) return;

        const notifications = getReceiverNotifications();

        notifications.forEach(notification => {

            if (
                String(notification.receiverEmail || "").toLowerCase() ===
                String(receiver.email || "").toLowerCase()
            ) {
                notification.read = true;
            }
        });

        saveData("receiverNotifications", notifications);

        loadNotificationPanel();

        showToast("All notifications marked as read.");
    });

    $("receiverRegisterForm").addEventListener("submit", event => {

        event.preventDefault();

        const name = $("receiverName").value.trim();
        const email = $("receiverEmail").value.trim().toLowerCase();
        const phone = $("receiverPhone").value.trim();
        const password = $("receiverPassword").value;
        const confirmPassword = $("receiverConfirmPassword").value;

        if (name.length < 3) {
            showToast("Organization name must contain at least 3 characters.");
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showToast("Please enter a valid email address.");
            return;
        }

        if (!/^[6-9]\d{9}$/.test(phone)) {
            showToast("Enter a valid 10-digit mobile number.");
            return;
        }

        if (password.length < 8) {
            showToast("Password must contain at least 8 characters.");
            return;
        }

        if (password !== confirmPassword) {
            showToast("Passwords do not match.");
            return;
        }

        if (isAdminEmail(email)) {
            showToast("Admin credentials cannot be used for NGO registration.");
            return;
        }

        if (isUserEmail(email)) {
            showToast("This email is already registered as a user account.");
            return;
        }

        const receivers = getReceivers();

        if (receivers.some(receiver =>
            String(receiver.email || "").trim().toLowerCase() === email
        )) {
            showToast("This NGO email is already registered.");
            return;
        }

        receivers.push({
            id: Date.now(),
            name,
            email,
            phone,
            password,
            role: "receiver",
            registeredAt: new Date().toISOString()
        });

        saveData("receiverUsers", receivers);

        $("receiverRegisterForm").reset();

        showToast("NGO registration successful! Please login.");

        setTimeout(() => {
            switchForm("login");
        }, 1000);
    });

    $("receiverLoginForm").addEventListener("submit", event => {

        event.preventDefault();

        const email = $("receiverLoginEmail").value.trim().toLowerCase();
        const password = $("receiverLoginPassword").value;

        if (!email || !password) {
            showToast("Please enter email and password.");
            return;
        }

        if (isAdminEmail(email)) {
            showToast("Admin credentials cannot be used for NGO login.");
            return;
        }

        if (isUserEmail(email)) {
            showToast("User credentials cannot be used for NGO login.");
            return;
        }

        const receivers = getReceivers();

        const receiver = receivers.find(item =>
            String(item.email || "").trim().toLowerCase() === email &&
            String(item.password || "") === password &&
            String(item.role || "receiver").toLowerCase() === "receiver"
        );

        if (!receiver) {
            showToast("Invalid NGO email or password.");
            return;
        }

        sessionStorage.setItem("isReceiverLoggedIn", "true");

        sessionStorage.setItem("loggedInReceiver", JSON.stringify({
            name: receiver.name,
            email: receiver.email,
            phone: receiver.phone
        }));

        localStorage.removeItem("isLoggedIn");
        localStorage.removeItem("loggedInUser");
        localStorage.removeItem("isAdminLoggedIn");

        showToast("NGO login successful!");

        setTimeout(() => {
            loadDashboard();
        }, 700);
    });

    function loadDashboard() {

        const receiver = getCurrentReceiver();

        if (!receiver || !isReceiverSessionValid()) {

            $("receiverAuth").style.display = "block";
            $("receiverDashboard").style.display = "none";
            $("receiverLogoutBtn").style.display = "none";

            updateNotificationVisibility(false);

            return;
        }

        $("receiverAuth").style.display = "none";
        $("receiverDashboard").style.display = "block";
        $("receiverLogoutBtn").style.display = "inline-block";

        updateNotificationVisibility(true);

        $("receiverWelcomeName").textContent = receiver.name;

        syncRequestNotifications(false);

        loadFood();
        loadMyRequests();
    }

    function loadFood() {

        const donations = getDonations();

        const approvedDonations = donations
            .map((donation, index) => ({
                ...donation,
                originalIndex: index
            }))
            .filter(donation =>
                String(donation.status || "").toLowerCase() === "approved"
            );

        const foodList = $("foodList");
        const emptyMessage = $("emptyMessage");

        foodList.innerHTML = "";

        if (approvedDonations.length === 0) {
            emptyMessage.style.display = "block";
            return;
        }

        emptyMessage.style.display = "none";

        const receiver = getCurrentReceiver();
        const requests = getRequests();

        approvedDonations.forEach(donation => {

            const foodName = donation.foodName || donation.food || donation.name || "Food";
            const quantity = donation.quantity || "Not specified";
            const donor = donation.donorName || donation.hotelName || donation.restaurantName || "Food Donor";
            const location = donation.location || donation.address || "Not specified";
            const bestBefore = donation.bestBefore || donation.expiryDate || donation.expiry || "Not specified";

            const alreadyRequested = requests.some(request =>
                String(request.receiverEmail || "").trim().toLowerCase() ===
                String(receiver.email || "").trim().toLowerCase() &&
                String(request.donationId) === String(donation.originalIndex)
            );

            const card = document.createElement("div");

            card.className = "food-card";

            card.innerHTML = `
                <h2>${escapeHTML(foodName)}</h2>

                <p><strong>Quantity:</strong> ${escapeHTML(quantity)}</p>

                <p><strong>Donor:</strong> ${escapeHTML(donor)}</p>

                <p><strong>Location:</strong> ${escapeHTML(location)}</p>

                <p><strong>Best Before:</strong> ${escapeHTML(bestBefore)}</p>

                ${
                    alreadyRequested
                    ? `<div class="request-already-sent">
                        <i class="bi bi-check-circle-fill"></i>
                        Request Sent
                       </div>`
                    : `<button type="button" class="request-food-btn">
                        Request Food
                       </button>`
                }
            `;

            const requestButton = card.querySelector(".request-food-btn");

            if (requestButton) {
                requestButton.addEventListener("click", () => {
                    requestFood(donation.originalIndex);
                });
            }

            foodList.appendChild(card);
        });
    }

    function requestFood(donationIndex) {

        const receiver = getCurrentReceiver();
        const donations = getDonations();
        const donation = donations[donationIndex];

        if (!receiver || !donation) {
            showToast("Unable to process your request.");
            return;
        }

        if (String(donation.status || "").toLowerCase() !== "approved") {
            showToast("This food donation is no longer available.");
            loadFood();
            return;
        }

        const requests = getRequests();

        const existingRequest = requests.some(request =>
            String(request.receiverEmail || "").trim().toLowerCase() ===
            String(receiver.email || "").trim().toLowerCase() &&
            String(request.donationId) === String(donationIndex)
        );

        if (existingRequest) {
            showToast("You have already requested this food.");
            loadFood();
            return;
        }

        const newRequest = {
            id: Date.now(),
            donationId: donationIndex,
            foodName: donation.foodName || donation.food || donation.name || "Food",
            quantity: donation.quantity || "Not specified",
            receiverName: receiver.name,
            receiverEmail: receiver.email,
            receiverPhone: receiver.phone,
            requesterName: receiver.name,
            requesterEmail: receiver.email,
            status: "Pending",
            requestDate: new Date().toISOString()
        };

        requests.push(newRequest);

        saveData("foodRequests", requests);

        const cache = getStatusCache();

        cache[String(newRequest.id)] = "pending";

        saveStatusCache(cache);

        showToast("Food request submitted successfully!");

        loadFood();
        loadMyRequests();
    }

    function loadMyRequests() {

        const receiver = getCurrentReceiver();

        if (!receiver) return;

        const requests = getRequests();

        const myRequests = requests.filter(request =>
            String(request.receiverEmail || "").trim().toLowerCase() ===
            String(receiver.email || "").trim().toLowerCase()
        );

        const list = $("myRequestsList");
        const empty = $("myRequestsEmpty");

        list.innerHTML = "";

        if (myRequests.length === 0) {
            empty.style.display = "block";
            return;
        }

        empty.style.display = "none";

        myRequests.slice().reverse().forEach(request => {

            const status = String(request.status || "Pending");

            const statusClass = status.toLowerCase().replace(/\s+/g, "-");

            const date = request.requestDate
                ? new Date(request.requestDate).toLocaleDateString()
                : "Not available";

            const card = document.createElement("div");

            card.className = "request-card";

            card.innerHTML = `
                <div class="request-card-top">

                    <h2>${escapeHTML(request.foodName || "Food")}</h2>

                    <span class="request-status ${escapeHTML(statusClass)}">
                        ${escapeHTML(status)}
                    </span>

                </div>

                <p>
                    <strong>Quantity:</strong>
                    ${escapeHTML(request.quantity || "Not specified")}
                </p>

                <p>
                    <strong>Request Date:</strong>
                    ${escapeHTML(date)}
                </p>
            `;

            list.appendChild(card);
        });
    }

    $("receiverLogoutBtn").addEventListener("click", () => {

        sessionStorage.removeItem("isReceiverLoggedIn");
        sessionStorage.removeItem("loggedInReceiver");

        $("receiverLoginForm").reset();

        $("receiverAuth").style.display = "block";
        $("receiverDashboard").style.display = "none";
        $("receiverLogoutBtn").style.display = "none";

        updateNotificationVisibility(false);

        $("notificationPanel").style.display = "none";

        switchForm("login");

        showToast("Logged out successfully.");
    });

    window.addEventListener("storage", event => {

        if (["foodDonations", "foodRequests", "receiverNotifications"].includes(event.key)) {

            if (isReceiverSessionValid()) {

                if (event.key === "foodRequests") {
                    syncRequestNotifications(true);
                }

                loadFood();
                loadMyRequests();
                loadNotificationPanel();
            }
        }
    });

    window.addEventListener("focus", () => {

        if (isReceiverSessionValid()) {
            syncRequestNotifications(true);
            loadFood();
            loadMyRequests();
        }
    });

    document.addEventListener("visibilitychange", () => {

        if (!document.hidden && isReceiverSessionValid()) {
            syncRequestNotifications(true);
            loadFood();
            loadMyRequests();
        }
    });

    if (isReceiverSessionValid()) {
        loadDashboard();
    } else {

        $("receiverAuth").style.display = "block";
        $("receiverDashboard").style.display = "none";
        $("receiverLogoutBtn").style.display = "none";

        updateNotificationVisibility(false);
    }

});
