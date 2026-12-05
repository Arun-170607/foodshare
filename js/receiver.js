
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

    function renderDeliveryTracker(request) {
        if (!request || String(request.status || "").toLowerCase() !== "approved") {
            return "";
        }
        const steps = ["Request Approved", "Food Packed", "Out for Delivery", "Delivered"];
        const currentStep = Math.max(1, Math.min(4, Number(request.deliveryStep || 1)));
        const times = request.stepTimes || {};
        const otpBox = currentStep === 3 ? `
            <div class="otp-confirm-box" style="margin-top:8px;padding-top:8px;border-top:1px solid #cbd5e1;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                <input type="text" maxlength="4" placeholder="Enter 4-digit OTP" class="delivery-otp-input" style="padding:6px 10px;border:1px solid #94a3b8;border-radius:6px;font-size:12px;width:130px;">
                <button type="button" class="confirm-delivery-btn" data-req-id="${escapeHTML(request.id)}" style="padding:6px 12px;border:none;border-radius:6px;background:#168A5B;color:#fff;font-size:12px;font-weight:600;cursor:pointer;">
                    Confirm Delivery
                </button>
            </div>` : "";
        return `
            <div style="margin-top:10px;padding:10px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;">
                <div style="font-size:12px;font-weight:700;color:#14532D;margin-bottom:6px;">
                    Delivery Tracking (${currentStep}/4: ${escapeHTML(steps[currentStep - 1])})
                </div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;font-size:11px;text-align:center;">
                    ${steps.map((label, idx) => {
                        const stepNum = idx + 1;
                        const done = stepNum <= currentStep;
                        const bg = done ? "#168A5B" : "#e2e8f0";
                        const fg = done ? "#ffffff" : "#64748b";
                        const t = times[stepNum] ? `<div style="font-size:10px;opacity:0.9;">${escapeHTML(times[stepNum])}</div>` : "";
                        return `<div style="padding:5px 4px;border-radius:6px;background:${bg};color:${fg};font-weight:600;">${stepNum}. ${escapeHTML(label)}${t}</div>`;
                    }).join("")}
                </div>
                ${otpBox}
            </div>
        `;
    }

    function bindOtpConfirm(container) {
        if (!container) return;
        container.querySelectorAll(".confirm-delivery-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const reqId = btn.dataset.reqId;
                const box = btn.closest(".otp-confirm-box");
                const entered = (box && box.querySelector(".delivery-otp-input")?.value || "").trim();
                const requests = getRequests();
                const idx = requests.findIndex((r) => String(r.id) === String(reqId));
                if (idx === -1) return;
                const expected = String(requests[idx].deliveryOtp || "").trim();
                if (!entered || (expected && entered !== expected)) {
                    showToast("Invalid Delivery OTP! Please check with delivery person.");
                    return;
                }
                const nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
                requests[idx].deliveryStep = 4;
                requests[idx].deliveredAt = nowTime;
                requests[idx].stepTimes = requests[idx].stepTimes || {};
                requests[idx].stepTimes[4] = nowTime;
                saveData("foodRequests", requests);
                showToast("Delivery confirmed! Thank you.");
                loadFood();
                loadMyRequests();
            });
        });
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

            const existingRequest = requests.find(request =>
                String(request.receiverEmail || "").trim().toLowerCase() ===
                String(receiver.email || "").trim().toLowerCase() &&
                String(request.donationId) === String(donation.originalIndex)
            );

            const reqStatus = existingRequest ? String(existingRequest.status || "Pending") : "";
            const reqStatusLower = reqStatus.toLowerCase();
            const statusBg =
                reqStatusLower === "approved" ? "#d1e7dd" :
                reqStatusLower === "rejected" ? "#f8d7da" : "#fff3cd";
            const statusColor =
                reqStatusLower === "approved" ? "#0f5132" :
                reqStatusLower === "rejected" ? "#842029" : "#664d03";
            const statusIcon =
                reqStatusLower === "approved" ? "bi-check-circle-fill" :
                reqStatusLower === "rejected" ? "bi-x-circle-fill" : "bi-hourglass-split";

            const card = document.createElement("div");

            card.className = "food-card";

            card.innerHTML = `
                <h2>${escapeHTML(foodName)}</h2>

                <p><strong>Quantity:</strong> ${escapeHTML(quantity)}</p>

                <p><strong>Donor:</strong> ${escapeHTML(donor)}</p>

                <p><strong>Location:</strong> ${escapeHTML(location)} ${location !== "Not specified" ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}" target="_blank" rel="noopener" style="color:#168A5B;font-weight:600;text-decoration:underline;margin-left:4px;">View on Map ↗</a>` : ""}</p>

                <p><strong>Best Before:</strong> ${escapeHTML(bestBefore)}</p>

                ${
                    existingRequest
                    ? `<div class="request-already-sent" style="background:${statusBg};color:${statusColor};padding:10px 12px;border-radius:8px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;">
                        <i class="bi ${statusIcon}"></i>
                        Status: ${escapeHTML(reqStatus)}
                       </div>
                       ${renderDeliveryTracker(existingRequest)}`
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
        bindOtpConfirm(foodList);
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
            foodType: donation.foodType || "-",
            location: donation.location || donation.address || "-",
            quantity: donation.quantity || "Not specified",
            receiverName: receiver.name,
            receiverEmail: receiver.email,
            receiverPhone: receiver.phone,
            requesterName: receiver.name,
            requesterEmail: receiver.email,
            status: "Pending",
            date: new Date().toLocaleDateString("en-GB"),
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
                ${renderDeliveryTracker(request)}
            `;

            list.appendChild(card);
        });
        bindOtpConfirm(list);
    }

    // Auto-advance Flipkart-style delivery steps (Approved -> Packed -> Out for Delivery)
    setInterval(() => {
        const requests = getRequests();
        const now = Date.now();
        const nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
        let changed = false;
        requests.forEach((r) => {
            if (String(r.status || "").toLowerCase() !== "approved" || !r.approvedAt) return;
            const elapsed = now - Number(r.approvedAt);
            r.stepTimes = r.stepTimes || { 1: nowTime };
            if (Number(r.deliveryStep || 1) < 2 && elapsed >= 5000) {
                r.deliveryStep = 2;
                r.stepTimes[2] = r.stepTimes[2] || nowTime;
                changed = true;
            }
            if (Number(r.deliveryStep || 1) < 3 && elapsed >= 10000) {
                r.deliveryStep = 3;
                r.stepTimes[3] = r.stepTimes[3] || nowTime;
                changed = true;
            }
        });
        if (changed) {
            saveData("foodRequests", requests);
            if (isReceiverSessionValid()) {
                loadFood();
                loadMyRequests();
            }
        }
    }, 3000);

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
