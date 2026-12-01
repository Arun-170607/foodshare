
document.addEventListener("DOMContentLoaded", () => {

    const $ = id => document.getElementById(id);

    // =====================================
    // 1. LOCAL STORAGE FUNCTIONS
    // =====================================

    const readData = key => {
        try {
            const data = JSON.parse(localStorage.getItem(key) || "[]");
            return Array.isArray(data) ? data : [];
        } catch {
            return [];
        }
    };

    const saveData = (key, data) => {
        localStorage.setItem(key, JSON.stringify(data));
    };

    const donations = () => readData("foodDonations");
    const requests = () => readData("foodRequests");
    const users = () => readData("users");

    // =====================================
    // 2. SAFE TEXT AND STATUS FUNCTIONS
    // =====================================

    const esc = value => String(value ?? "N/A").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

    const normalStatus = value =>
        String(value || "Pending").trim().toLowerCase();

    const badge = status => {
        const s = normalStatus(status);

        let cls = "pending";

        if (["approved"].includes(s)) cls = "approved";
        else if (["distributed", "completed"].includes(s)) cls = "completed";
        else if (s === "rejected") cls = "rejected";

        return `<span class="status ${cls}">${esc(status || "Pending")}</span>`;
    };

    // =====================================
    // 3. TOAST NOTIFICATION
    // =====================================

    let toastTimer;

    function message(text, type = "success") {

        let toast = $("adminToast");

        if (!toast) {
            toast = document.createElement("div");
            toast.id = "adminToast";
            toast.className = "foodshare-toast";
            document.body.appendChild(toast);
        }

        toast.textContent = text;
        toast.className = `foodshare-toast ${type} show`;

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 3000);
    }

    // =====================================
    // 4. DATE AND QUANTITY FUNCTIONS
    // =====================================

    function parseDate(value) {

        if (!value) return null;

        if (typeof value === "string") {

            const match = value.trim().match(
                /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/
            );

            if (match) {
                const d = new Date(
                    Number(match[3]),
                    Number(match[2]) - 1,
                    Number(match[1])
                );

                return isNaN(d.getTime()) ? null : d;
            }
        }

        const d = new Date(value);

        return isNaN(d.getTime()) ? null : d;
    }

    function dateOf(item) {
        return parseDate(
            item.createdAt ||
            item.date ||
            item.donationDate ||
            item.requestDate
        );
    }

    function dateText(item) {
        const d = dateOf(item);

        return d
            ? d.toLocaleDateString("en-IN")
            : esc(item.date || "N/A");
    }

    function quantityNumber(item) {

        const value = String(item.quantity ?? "0")
            .replace(/,/g, "");

        const match = value.match(/-?\d+(\.\d+)?/);

        return match ? Number(match[0]) : 0;
    }

    // =====================================
    // 5. COMMON USER DATA FUNCTIONS
    // =====================================

    function getUserName(user) {
        return user.name || user.fullName || user.username || "N/A";
    }

    function getUserEmail(user) {
        return user.email || user.registeredEmail || "N/A";
    }

    function getUserPhone(user) {
        return user.phone || user.mobile || user.phoneNumber || "N/A";
    }

    function getUserRole(user) {
        return String(
            user.role || user.userType || user.accountType || user.type || "user"
        ).toLowerCase();
    }

    function getDonorUsers() {

        const registered = users().filter(user => {
            const role = getUserRole(user);

            return role.includes("donor") ||
                role.includes("hotel") ||
                role.includes("restaurant") ||
                role.includes("individual");
        });

        if (registered.length) return registered;

        // Fallback: derive donors from donation records
        const map = new Map();

        donations().forEach(item => {

            const email = item.donorEmail || item.email;
            const name = item.donorName || item.organizationName ||
                item.hotelName || item.name;

            const key = String(email || name || "").toLowerCase();

            if (key && !map.has(key)) {
                map.set(key, {
                    name,
                    email,
                    phone: item.donorPhone || item.phone,
                    location: item.location,
                    role: "Donor"
                });
            }
        });

        return [...map.values()];
    }

    function getReceiverUsers() {

        const registered = users().filter(user => {
            const role = getUserRole(user);

            return role.includes("receiver") ||
                role.includes("ngo") ||
                role.includes("charity") ||
                role.includes("organization");
        });

        if (registered.length) return registered;

        // Fallback: derive receivers from request records
        const map = new Map();

        requests().forEach(item => {

            const email = item.requesterEmail || item.receiverEmail || item.email;

            const name = item.organizationName ||
                item.requesterName || item.receiverName;

            const key = String(email || name || "").toLowerCase();

            if (key && !map.has(key)) {
                map.set(key, {
                    name,
                    email,
                    phone: item.receiverPhone || item.phone,
                    location: item.location,
                    role: "Receiver"
                });
            }
        });

        return [...map.values()];
    }

    function getAllUsers() {

        if (users().length) return users();

        return [...getDonorUsers(), ...getReceiverUsers()];
    }

    function uniqueCount(items, fields) {

        const values = items.map(item => {

            for (const field of fields) {
                if (item[field]) {
                    return String(item[field]).trim().toLowerCase();
                }
            }

            return null;

        }).filter(Boolean);

        return new Set(values).size;
    }

    // =====================================
    // 6. SIDEBAR NAVIGATION
    // =====================================

    function showSection(name) {

        document.querySelectorAll(".admin-section").forEach(section => {
            section.classList.remove("active-section");
            section.style.display = "none";
        });

        const target = $(`${name}-section`);

        if (!target) {
            message("Section not found!", "error");
            return;
        }

        target.style.display = "block";
        target.classList.add("active-section");

        document.querySelectorAll(".menu-item[data-section]").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.section === name
            );
        });

        if (name === "dashboard") updateDashboard();
        if (name === "donations") loadDonations();
        if (name === "requests") loadRequests();
        if (name === "donors") loadDonors();
        if (name === "ngos") loadNGOs();
        if (name === "users") loadUsers();
        if (name === "reports") updateReports();

        // Close mobile sidebar after navigation
        if (window.innerWidth <= 800) {
            document.querySelector(".sidebar")?.classList.remove("show");
        }

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    document.querySelectorAll("[data-section]").forEach(button => {

        button.addEventListener("click", event => {
            event.preventDefault();
            showSection(button.dataset.section);
        });

    });

    // =====================================
    // 7. CURRENT DATE
    // =====================================

    if ($("currentDate")) {
        $("currentDate").textContent = new Date().toLocaleDateString(
            "en-IN",
            {
                day: "numeric",
                month: "long",
                year: "numeric"
            }
        );
    }

    // =====================================
    // 8. HAMBURGER BUTTON
    // =====================================

    $("sidebarToggle")?.addEventListener("click", () => {

        const sidebar = document.querySelector(".sidebar");

        if (!sidebar) return;

        if (window.innerWidth <= 800) {
            sidebar.classList.toggle("show");
        } else {
            document.body.classList.toggle("sidebar-collapsed");
        }

    });

    // =====================================
    // 9. LOGOUT
    // =====================================

    $("logoutBtn")?.addEventListener("click", () => {

        const confirmLogout = window.confirm("Are you sure you want to logout?");

        if (!confirmLogout) return;

        localStorage.removeItem("isAdminLoggedIn");

        sessionStorage.removeItem("isAdminLoggedIn");

        localStorage.removeItem("isLoggedIn");
        localStorage.removeItem("loggedInUser");

        window.location.href = "login.html";

    });

    // =====================================
    // 10. FOOD DONATIONS TABLE
    // =====================================

    function loadDonations() {

        const tbody = $("donationsTableBody");

        if (!tbody) return;

        const list = donations();

        if (!list.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8">No food donations available</td>
                </tr>`;
            return;
        }

        tbody.innerHTML = list.map((item, index) => {

            const status = item.status || "Pending";
            const s = normalStatus(status);

            let buttons = `
                <div class="action-buttons">
                    <button class="view-donation"
                        data-action="view-donation"
                        data-index="${index}">
                        View
                    </button>`;

            if (s === "pending") {

                buttons += `
                    <button class="approve-donation"
                        data-action="approve-donation"
                        data-index="${index}">
                        Approve
                    </button>

                    <button class="reject-donation"
                        data-action="reject-donation"
                        data-index="${index}">
                        Reject
                    </button>`;

            } else if (s === "approved") {

                buttons += `
                    <button class="approve-donation"
                        data-action="distribute-donation"
                        data-index="${index}">
                        Distribute
                    </button>

                    <button class="reject-donation"
                        data-action="reject-donation"
                        data-index="${index}">
                        Reject
                    </button>`;

            } else if (["completed", "distributed", "rejected"].includes(s)) {

                buttons += `<span>${esc(status)}</span>`;
            }

            buttons += `</div>`;

            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${esc(item.donorName || item.organizationName || item.hotelName || item.name)}</td>
                    <td>${esc(item.foodName || item.foodType || item.foodCategory)}</td>
                    <td>${esc(item.quantity)}</td>
                    <td>${esc(item.location)}</td>
                    <td>${dateText(item)}</td>
                    <td>${badge(status)}</td>
                    <td>${buttons}</td>
                </tr>`;

        }).join("");
    }

    // =====================================
    // 11. APPROVE / REJECT DONATIONS
    // =====================================

    function changeDonation(index, status) {

        const list = donations();

        if (!list[index]) {
            message("Donation not found!", "error");
            return;
        }

        const current = normalStatus(list[index].status);

        if (status === "Distributed" && current !== "approved") {
            message("Please approve the donation first!", "error");
            return;
        }

        if (current === "distributed" || current === "completed") {
            message("This donation is already distributed!", "error");
            return;
        }

        if (current === "rejected" && status !== "Approved") {
            message("This donation is already rejected!", "error");
            return;
        }

        list[index].status = status;

        if (status === "Distributed") {
            list[index].distributed = true;
            list[index].distributedAt = new Date().toISOString();
        } else {
            list[index].distributed = false;
            delete list[index].distributedAt;
        }

        saveData("foodDonations", list);

        closeModal();
        refreshAll();

        message(
            status === "Approved"
                ? "Donation approved successfully!"
                : status === "Rejected"
                    ? "Donation rejected successfully!"
                    : "Food marked as distributed!"
        );
    }

    // =====================================
    // 12. DONATION DETAILS MODAL
    // =====================================

    function openModal(index) {

        const item = donations()[index];

        if (!item) {
            message("Donation not found!", "error");
            return;
        }

        const modal = $("donationModal");
        const details = $("donationDetails");

        if (!modal || !details) return;

        modal.dataset.index = index;

        details.innerHTML = `
            <div class="donation-details">

                <div class="donation-detail-item">
                    <span>Food Name</span>
                    <strong>${esc(item.foodName || item.foodType)}</strong>
                </div>

                <div class="donation-detail-item">
                    <span>Donor</span>
                    <strong>${esc(item.donorName || item.organizationName || item.hotelName)}</strong>
                </div>

                <div class="donation-detail-item">
                    <span>Food Type</span>
                    <strong>${esc(item.foodType || item.foodCategory)}</strong>
                </div>

                <div class="donation-detail-item">
                    <span>Quantity</span>
                    <strong>${esc(item.quantity)}</strong>
                </div>

                <div class="donation-detail-item">
                    <span>People Served</span>
                    <strong>${esc(item.serves || item.peopleBenefited || 0)}</strong>
                </div>

                <div class="donation-detail-item">
                    <span>Location</span>
                    <strong>${esc(item.location)}</strong>
                </div>

                <div class="donation-detail-item">
                    <span>Best Before</span>
                    <strong>${esc(item.bestBefore)}</strong>
                </div>

                <div class="donation-detail-item">
                    <span>Date</span>
                    <strong>${dateText(item)}</strong>
                </div>

                <div class="donation-detail-item">
                    <span>Status</span>
                    <strong>${badge(item.status)}</strong>
                </div>

            </div>`;

        modal.classList.add("show");
    }

    function closeModal() {

        const modal = $("donationModal");

        if (!modal) return;

        modal.classList.remove("show");
        modal.style.display = "";
    }

    $("closeDonationModal")?.addEventListener("click", closeModal);

    $("donationModal")?.addEventListener("click", event => {

        if (event.target === $("donationModal")) {
            closeModal();
        }

    });

    $("approveDonation")?.addEventListener("click", () => {

        const index = Number($("donationModal")?.dataset.index);

        if (Number.isInteger(index)) {
            changeDonation(index, "Approved");
        }

    });

    $("rejectDonation")?.addEventListener("click", () => {

        const index = Number($("donationModal")?.dataset.index);

        if (Number.isInteger(index)) {
            changeDonation(index, "Rejected");
        }

    });

    $("donationsTableBody")?.addEventListener("click", event => {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const index = Number(button.dataset.index);

        if (!Number.isInteger(index)) return;

        switch (button.dataset.action) {

            case "view-donation":
                openModal(index);
                break;

            case "approve-donation":
                changeDonation(index, "Approved");
                break;

            case "reject-donation":
                changeDonation(index, "Rejected");
                break;

            case "distribute-donation":
                changeDonation(index, "Distributed");
                break;
        }

    });

    // =====================================
    // 13. FOOD REQUESTS
    // =====================================

    function loadRequests() {

        const tbody = $("requestsTableBody");

        if (!tbody) return;

        const list = requests();

        if (!list.length) {

            tbody.innerHTML = `
                <tr>
                    <td colspan="9">No food requests available</td>
                </tr>`;

            loadRecentRequests();
            return;
        }

        tbody.innerHTML = list.map((item, index) => {

            const status = item.status || "Pending";
            const s = normalStatus(status);

            let buttons = "";

            if (s === "pending") {

                buttons = `
                    <div class="action-buttons">

                        <button class="approve-donation"
                            data-action="approve-request"
                            data-index="${index}">
                            Approve
                        </button>

                        <button class="reject-donation"
                            data-action="reject-request"
                            data-index="${index}">
                            Reject
                        </button>

                    </div>`;
            }

            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${esc(item.organizationName || item.requesterName || item.receiverName)}</td>
                    <td>${esc(item.foodName)}</td>
                    <td>${esc(item.foodType || item.foodCategory)}</td>
                    <td>${esc(item.quantity)}</td>
                    <td>${esc(item.location)}</td>
                    <td>${dateText(item)}</td>
                    <td>${badge(status)}</td>
                    <td>${buttons}</td>
                </tr>`;

        }).join("");

        loadRecentRequests();
    }

    function changeRequest(index, status) {

        const list = requests();

        if (!list[index]) {
            message("Request not found!", "error");
            return;
        }

        if (normalStatus(list[index].status) !== "pending") {
            message("This request has already been reviewed!", "error");
            return;
        }

        list[index].status = status;
        list[index].reviewedAt = new Date().toISOString();

        saveData("foodRequests", list);

        refreshAll();

        message(`Request ${status.toLowerCase()} successfully!`);
    }

    $("requestsTableBody")?.addEventListener("click", event => {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const index = Number(button.dataset.index);

        if (!Number.isInteger(index)) return;

        if (button.dataset.action === "approve-request") {
            changeRequest(index, "Approved");
        }

        if (button.dataset.action === "reject-request") {
            changeRequest(index, "Rejected");
        }

    });

 

    function loadRecentRequests() {  

        const container = $("recentRequestsBody");

        if (!container) return;

        const list = requests().slice().reverse().slice(0, 5);

        container.innerHTML = list.length

            ? list.map(item => `
                <div class="request-item">

                    <div class="request-icon">
                        <i class="bi bi-clipboard-check-fill"></i>
                    </div>

                    <div>
                        <strong>${esc(item.organizationName || item.requesterName || item.receiverName || "Receiver")}</strong>
                        <span>
                            ${esc(item.foodName || "Food request")} ·
                            ${esc(item.quantity || "")}
                        </span>
                        ${badge(item.status)}
                    </div>

                </div>
            `).join("")

            : `
                <div class="request-item">
                    <div>
                        <strong>No requests available</strong>
                        <span>Waiting for receiver requests</span>
                    </div>
                </div>`;
    }

    

    function loadDonors() {

        const tbody = $("donors-section")?.querySelector("tbody");

        if (!tbody) return;

        const list = getDonorUsers();

        tbody.innerHTML = list.length

            ? list.map((item, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td>${esc(getUserName(item))}</td>
                    <td>${esc(getUserEmail(item))}</td>
                    <td>${esc(getUserPhone(item))}</td>
                    <td>${esc(item.location || item.address || "N/A")}</td>
                    <td>${badge(item.status || "Registered")}</td>
                </tr>
            `).join("")

            : `<tr><td colspan="6">No donors registered yet</td></tr>`;
    }



    function loadNGOs() {

        const tbody = $("ngos-section")?.querySelector("tbody");

        if (!tbody) return;

        const list = getReceiverUsers();

        tbody.innerHTML = list.length

            ? list.map((item, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td>${esc(getUserName(item))}</td>
                    <td>${esc(getUserEmail(item))}</td>
                    <td>${esc(getUserPhone(item))}</td>
                    <td>${esc(item.location || item.address || "N/A")}</td>
                    <td>${badge(item.status || "Registered")}</td>
                </tr>
            `).join("")

            : `<tr><td colspan="6">No NGOs or receivers registered yet</td></tr>`;
    }

   

    function loadUsers() {

        const tbody = $("users-section")?.querySelector("tbody");

        if (!tbody) return;

        const list = getAllUsers();

        tbody.innerHTML = list.length

            ? list.map((item, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td>${esc(getUserName(item))}</td>
                    <td>${esc(getUserEmail(item))}</td>
                    <td>${esc(getUserPhone(item))}</td>
                    <td>${esc(item.role || item.userType || item.accountType || "User")}</td>
                    <td>${badge(item.status || "Registered")}</td>
                </tr>
            `).join("")

            : `<tr><td colspan="6">No users available</td></tr>`;
    }

   

    function updateReports() {

        const d = donations();

        if ($("reportDonations")) {
            $("reportDonations").textContent = d.length;
        }

        if ($("reportDonors")) {
            $("reportDonors").textContent = getDonorUsers().length;
        }

        if ($("reportReceivers")) {
            $("reportReceivers").textContent = getReceiverUsers().length;
        }
    }


    let donationChart = null;
    let categoryChart = null;

    function updateCharts() {

        if (typeof Chart === "undefined") {
            message("Chart.js could not be loaded!", "error");
            return;
        }

        const filterText = $("chartFilter")?.value || "Last 7 Days";

        const isYear = filterText.toLowerCase().includes("year");
        const days = filterText.includes("30") ? 30 : 7;

        const now = new Date();

        let start;

        if (isYear) {
            start = new Date(now.getFullYear(), 0, 1);
        } else {
            start = new Date(now);
            start.setHours(0, 0, 0, 0);
            start.setDate(start.getDate() - days + 1);
        }

        const filtered = donations().filter(item => {
            const d = dateOf(item);
            return d && d >= start && d <= now;
        });

        let labels = [];
        let values = [];

        if (isYear) {

            for (let month = 0; month <= now.getMonth(); month++) {

                labels.push(
                    new Date(now.getFullYear(), month, 1)
                        .toLocaleString("en-IN", { month: "short" })
                );

                values.push(filtered.filter(item => {
                    const d = dateOf(item);

                    return d &&
                        d.getFullYear() === now.getFullYear() &&
                        d.getMonth() === month;
                }).length);
            }

        } else {

            for (let i = days - 1; i >= 0; i--) {

                const d = new Date(now);
                d.setHours(0, 0, 0, 0);
                d.setDate(d.getDate() - i);

                labels.push(d.toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short"
                }));

                values.push(filtered.filter(item => {
                    const itemDate = dateOf(item);

                    return itemDate &&
                        itemDate.toDateString() === d.toDateString();
                }).length);
            }
        }

        
        if ($("donationChart")) {

            donationChart?.destroy();

            donationChart = new Chart($("donationChart"), {

                type: "line",

                data: {
                    labels,

                    datasets: [{
                        label: "Donations",
                        data: values,
                        borderColor: "#15803d",
                        backgroundColor: "rgba(21,128,61,0.15)",
                        fill: true,
                        tension: 0.3
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false,

                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: { precision: 0 }
                        }
                    }
                }
            });
        }

        
        if ($("categoryChart")) {

            const counts = {};

            donations().forEach(item => {

                const category = item.foodCategory ||
                    item.foodType || "Other";

                counts[category] = (counts[category] || 0) + 1;
            });

            const labels = Object.keys(counts);
            const data = Object.values(counts);

            categoryChart?.destroy();

            categoryChart = new Chart($("categoryChart"), {

                type: "doughnut",

                data: {
                    labels: labels.length ? labels : ["No data"],

                    datasets: [{
                        data: data.length ? data : [1],

                        backgroundColor: [
                            "#15803d",
                            "#65a30d",
                            "#f59e0b",
                            "#0ea5e9",
                            "#8b5cf6",
                            "#f97316"
                        ]
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }
    }

    $("chartFilter")?.addEventListener("change", updateCharts);



    function updateDashboard() {

        const d = donations();

        const distributed = d.filter(item =>
            ["distributed", "completed"].includes(normalStatus(item.status)) ||
            item.distributed === true
        );

        const totalQuantity = distributed.reduce(
            (sum, item) => sum + quantityNumber(item),
            0
        );

        const people = distributed.reduce(
            (sum, item) =>
                sum + (Number(item.serves || item.peopleBenefited) || 0),
            0
        );

        if ($("totalDonations")) {
            $("totalDonations").textContent = d.length;
        }

        if ($("totalDonors")) {
            $("totalDonors").textContent = getDonorUsers().length;
        }

        if ($("totalNGOs")) {
            $("totalNGOs").textContent = getReceiverUsers().length;
        }

        if ($("foodDistributed")) {
            $("foodDistributed").textContent = `${totalQuantity} kg`;
        }

        if ($("peopleBenefited")) {
            $("peopleBenefited").textContent = people;
        }

        
        const recent = $("recentDonationsBody");

        if (recent) {

            const list = d.slice().reverse().slice(0, 5);

            recent.innerHTML = list.length

                ? list.map((item, index) => `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${esc(item.donorName || item.organizationName || item.hotelName || item.name)}</td>
                        <td>${esc(item.foodType || item.foodCategory || item.foodName)}</td>
                        <td>${esc(item.quantity)}</td>
                        <td>${esc(item.location)}</td>
                        <td>${dateText(item)}</td>
                        <td>${badge(item.status)}</td>
                    </tr>
                `).join("")

                : `<tr><td colspan="7">No donations available</td></tr>`;
        }

        loadRecentRequests();
        updateReports();
        updateCharts();
    }

 
    function refreshAll() {

        updateDashboard();
        loadDonations();
        loadRequests();
        loadDonors();
        loadNGOs();
        loadUsers();
        updateReports();
        updateNotifications();
    }

  
    function updateNotifications() {

        const pendingDonations = donations().filter(
            item => normalStatus(item.status) === "pending"
        ).length;

        const pendingRequests = requests().filter(
            item => normalStatus(item.status) === "pending"
        ).length;

        const total = pendingDonations + pendingRequests;

        const button = document.querySelector(".notification");

        if (!button) return;

        let dot = button.querySelector("span");

        if (total > 0) {

            if (!dot) {
                dot = document.createElement("span");
                button.appendChild(dot);
            }

            dot.title = `${total} pending items`;

        } else if (dot) {
            dot.remove();
        }
    }

    document.querySelector(".notification")?.addEventListener("click", () => {

        const pendingDonations = donations().filter(
            item => normalStatus(item.status) === "pending"
        ).length;

        const pendingRequests = requests().filter(
            item => normalStatus(item.status) === "pending"
        ).length;

        const total = pendingDonations + pendingRequests;

        if (total === 0) {
            message("You have no new notifications!");
            return;
        }

        message(
            `${pendingDonations} pending donations and ${pendingRequests} pending requests.`,
            "success"
        );

        showSection(pendingDonations > 0 ? "donations" : "requests");
    });


    function showSettingsDetails(title, content) {

        let panel = $("settingsDetails");

        if (!panel) {

            panel = document.createElement("div");
            panel.id = "settingsDetails";
            panel.className = "settings-details";

            $("settings-section")?.appendChild(panel);
        }

        panel.innerHTML = `
            <div class="table-card">
                <div class="card-header">
                    <h2>${esc(title)}</h2>
                    <button type="button" id="closeSettingsDetails">Close</button>
                </div>
                <div>${content}</div>
            </div>
        `;

        $("closeSettingsDetails")?.addEventListener("click", () => {
            panel.innerHTML = "";
        });
    }

    $("settings-section")?.addEventListener("click", event => {

        const button = event.target.closest(".quick-grid button");

        if (!button) return;

        const text = button.textContent.trim();

        if (text.includes("Admin Profile")) {

            showSettingsDetails(
                "Admin Profile",
                `
                    <p><strong>Name:</strong> Admin</p>
                    <p><strong>Role:</strong> Administrator</p>
                    <p><strong>Email:</strong> ${esc(
                        localStorage.getItem("registeredEmail") || "admin@foodshare.com"
                    )}</p>
                `
            );

        } else if (text.includes("Security")) {

            showSettingsDetails(
                "Security Information",
                `
                    <p>Your FoodShare admin account is currently using the demo login system.</p>
                    <p>For production, use Flask backend authentication and securely hashed passwords.</p>
                `
            );

        } else if (text.includes("Notifications")) {

            const d = donations().filter(
                item => normalStatus(item.status) === "pending"
            ).length;

            const r = requests().filter(
                item => normalStatus(item.status) === "pending"
            ).length;

            showSettingsDetails(
                "Notification Settings",
                `
                    <p>Pending Donations: <strong>${d}</strong></p>
                    <p>Pending Requests: <strong>${r}</strong></p>
                    <p>Notification indicator updates automatically.</p>
                `
            );
        }

    });



    showSection("dashboard");
    refreshAll();

   
    window.addEventListener("storage", event => {

        if (
            ["foodDonations", "foodRequests", "users"].includes(event.key)
        ) {
            refreshAll();
        }

    });

});
