document.addEventListener("DOMContentLoaded", function () {
    // Redirect if not logged in as admin
    if (sessionStorage.getItem("isAdminLoggedIn") !== "true") {
        window.location.replace("login.html");
        return;
    }

    const safeParse = (key, fallback = []) => {
        try {
            return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
        } catch (e) {
            return fallback;
        }
    };

    const escapeHtml = (val) =>
        String(val ?? "").replace(/[&<>"']/g, (ch) => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[ch]));

   
    let toastTimer = null;
    const showToast = (message, type = "success") => {
        let toast = document.getElementById("adminToast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "adminToast";
            toast.style.cssText = [
                "position:fixed", "bottom:24px", "right:24px", "z-index:9999",
                "display:flex", "align-items:center", "gap:10px",
                "padding:12px 18px", "border-radius:10px", "color:#fff",
                "font-size:14px", "font-weight:500", "box-shadow:0 8px 24px rgba(0,0,0,0.2)",
                "opacity:0", "transform:translateY(12px)",
                "transition:opacity 0.25s ease, transform 0.25s ease",
                "pointer-events:none", "max-width:360px"
            ].join(";");
            document.body.appendChild(toast);
        }
        const colors = {
            success: "#168A5B",
            error: "#DC3545",
            warning: "#e08b00",
            info: "#14532D"
        };
        const icons = {
            success: "bi-check-circle-fill",
            error: "bi-x-circle-fill",
            warning: "bi-exclamation-circle-fill",
            info: "bi-info-circle-fill"
        };
        toast.style.background = colors[type] || colors.success;
        toast.innerHTML = `<i class="bi ${icons[type] || icons.success}"></i><span>${escapeHtml(message)}</span>`;
        requestAnimationFrame(() => {
            toast.style.opacity = "1";
            toast.style.transform = "translateY(0)";
        });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(12px)";
        }, 3000);
    };

    // Deduplicate helpers
    const dedupeBy = (items, keyFn) => {
        const seen = new Set();
        return items.filter((item) => {
            const key = keyFn(item);
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    };

    // Current date
    const currentDateEl = document.getElementById("currentDate");
    if (currentDateEl) {
        currentDateEl.textContent = new Date().toLocaleDateString("en-IN", {
            day: "numeric", month: "short", year: "numeric"
        });
    }

    // Sidebar toggle
    const sidebar = document.querySelector(".sidebar");
    const sidebarToggle = document.getElementById("sidebarToggle");
    if (sidebarToggle && sidebar) {
        sidebarToggle.addEventListener("click", () => {
            sidebar.classList.toggle("active");
            sidebar.classList.toggle("collapsed");
        });
    }

    // Logout
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            sessionStorage.removeItem("isAdminLoggedIn");
            localStorage.removeItem("isAdminLoggedIn");
            showToast("Logged out successfully.", "info");
            setTimeout(() => window.location.replace("login.html"), 500);
        });
    }

    // Section navigation (sidebar, view-all, quick actions)
    const switchSection = (sectionName) => {
        if (!sectionName) return;
        document.querySelectorAll(".admin-section").forEach((sec) => {
            sec.classList.toggle("active-section", sec.id === `${sectionName}-section`);
        });
        document.querySelectorAll(".menu-item").forEach((item) => {
            item.classList.toggle("active", item.dataset.section === sectionName);
        });
        if (sidebar && window.innerWidth <= 992) {
            sidebar.classList.remove("active");
        }
    };

    document.querySelectorAll("[data-section]").forEach((btn) => {
        btn.addEventListener("click", () => switchSection(btn.dataset.section));
    });

    // Topbar notification & Admin profile -> interactive
    const notifBtn = document.querySelector(".topbar .notification");
    if (notifBtn) {
        notifBtn.addEventListener("click", () => {
            const pendingReqs = safeParse("foodRequests", []).filter(
                (r) => String(r.status || "Pending").toLowerCase() === "pending"
            ).length;
            showToast(
                pendingReqs > 0
                    ? `You have ${pendingReqs} pending food request(s).`
                    : "No pending notifications right now.",
                "info"
            );
            switchSection("requests");
        });
    }

    const adminProfile = document.querySelector(".topbar .admin-profile");
    if (adminProfile) {
        adminProfile.style.cursor = "pointer";
        adminProfile.title = "View Admin Settings";
        adminProfile.addEventListener("click", () => {
            showToast("Logged in as Admin (admin@foodshare.com)", "info");
            switchSection("settings");
        });
    }

    document.querySelectorAll("#settings-section .quick-grid button").forEach((btn) => {
        btn.addEventListener("click", () => {
            showToast(`${btn.textContent.trim()} — Active for Admin (admin@foodshare.com).`, "info");
        });
    });

    // Add "Reset Activity Data" button in Settings (keeps all login credentials intact)
    const settingsGrid = document.querySelector("#settings-section .quick-grid");
    if (settingsGrid && !document.getElementById("resetPlatformDataBtn")) {
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.id = "resetPlatformDataBtn";
        resetBtn.style.cssText = "background:#DC3545;color:#fff;";
        resetBtn.innerHTML = '<i class="bi bi-arrow-counterclockwise"></i> Reset Data (Keep Accounts)';
        resetBtn.addEventListener("click", () => {
            localStorage.removeItem("foodDonations");
            localStorage.removeItem("foodRequests");
            localStorage.removeItem("receiverNotifications");
            localStorage.removeItem("receiverRequestStatusCache");
            showToast("Donations & requests cleared! All login credentials kept safe.", "success");
            renderDashboard();
        });
        settingsGrid.appendChild(resetBtn);
    }

    // Modal state
    const donationModal = document.getElementById("donationModal");
    const closeDonationModal = document.getElementById("closeDonationModal");
    const donationDetails = document.getElementById("donationDetails");
    const approveBtn = document.getElementById("approveDonation");
    const rejectBtn = document.getElementById("rejectDonation");
    let selectedDonationId = null;

    const closeModal = () => {
        if (donationModal) donationModal.classList.remove("show");
        selectedDonationId = null;
    };

    if (closeDonationModal) closeDonationModal.addEventListener("click", closeModal);
    if (donationModal) {
        donationModal.addEventListener("click", (e) => {
            if (e.target === donationModal) closeModal();
        });
    }

    let donationChartInstance = null;
    let categoryChartInstance = null;

    const getDonorName = (d) =>
        d.organizationName || d.hotelName || d.restaurantName || d.donorName || d.contactPerson || "Donor";

    const getStatusClass = (status) => {
        const s = String(status || "Pending").toLowerCase();
        if (s === "approved") return "approved";
        if (s === "rejected") return "rejected";
        if (s === "completed") return "completed";
        return "pending";
    };

    const renderDashboard = () => {
        const rawDonations = safeParse("foodDonations", []);
        const rawRequests = safeParse("foodRequests", []);
        const rawUsers = safeParse("users", []);
        const rawReceivers = safeParse("receiverUsers", []);

        // Deduplicate records
        const donations = dedupeBy(rawDonations, (d) =>
            d.id ? `id:${d.id}` : `${getDonorName(d)}|${d.foodName || d.foodType}|${d.quantity}|${d.location}|${d.date}`
        );
        const requests = dedupeBy(rawRequests, (r) =>
            `${String(r.receiverEmail || r.requesterEmail || "").toLowerCase()}|${r.donationId ?? r.id}`
        );
        const users = dedupeBy(rawUsers, (u) => String(u.email || "").trim().toLowerCase());
        const receivers = dedupeBy(rawReceivers, (r) => String(r.email || "").trim().toLowerCase());

        // Backfill OTP/tracking for any already-approved requests
        const nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
        let backfilled = false;
        requests.forEach((r) => {
            if (String(r.status || "").toLowerCase() === "approved") {
                if (!r.deliveryOtp) {
                    r.deliveryOtp = String(Math.floor(1000 + Math.random() * 9000));
                    backfilled = true;
                }
                if (!r.deliveryStep) {
                    r.deliveryStep = 1;
                    backfilled = true;
                }
                if (!r.approvedAt) {
                    r.approvedAt = Date.now();
                    backfilled = true;
                }
                if (!r.stepTimes) {
                    r.stepTimes = { 1: nowTime };
                    backfilled = true;
                }
            }
        });
        if (backfilled || requests.length !== rawRequests.length) {
            localStorage.setItem("foodRequests", JSON.stringify(requests));
        }

        // Persist cleaned donations list if duplicates were found
        if (donations.length !== rawDonations.length) {
            localStorage.setItem("foodDonations", JSON.stringify(donations));
        }

        const uniqueDonors = new Map();
        donations.forEach((d) => {
            const key = String(d.contact || d.phone || d.email || getDonorName(d)).trim().toLowerCase();
            if (key && !uniqueDonors.has(key)) uniqueDonors.set(key, d);
        });

        const totalDonations = donations.length;
        const totalDonors = uniqueDonors.size;
        const totalNGOs = receivers.length;

        const totalQty = donations.reduce((sum, d) => {
            const num = parseFloat(String(d.quantity || "0").replace(/[^\d.]/g, ""));
            return sum + (isNaN(num) ? 0 : num);
        }, 0);

        const setText = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };

        setText("totalDonations", totalDonations);
        setText("totalDonors", totalDonors);
        setText("totalNGOs", totalNGOs);
        setText("foodDistributed", `${totalQty} kg`);
        setText("peopleBenefited", Math.round(totalQty * 2));
        setText("reportDonations", totalDonations);
        setText("reportDonors", totalDonors);
        setText("reportReceivers", totalNGOs);

        // Recent donations (dashboard)
        const recentBody = document.getElementById("recentDonationsBody");
        if (recentBody) {
            recentBody.innerHTML = donations.length
                ? donations.slice(-5).reverse().map((d, idx) => `
                    <tr>
                        <td>${idx + 1}</td>
                        <td>${escapeHtml(getDonorName(d))}</td>
                        <td>${escapeHtml(d.foodName ? `${d.foodName} (${d.foodType || "-"})` : (d.foodType || "-"))}</td>
                        <td>${escapeHtml(d.quantity || "-")}</td>
                        <td>${escapeHtml(d.location || "-")}</td>
                        <td>${escapeHtml(d.date || d.pickupDate || "-")}</td>
                        <td><span class="status ${getStatusClass(d.status)}">${escapeHtml(d.status || "Pending")}</span></td>
                    </tr>`).join("")
                : '<tr><td colspan="7">No donations available</td></tr>';
        }

        // All donations table
        const donationsBody = document.getElementById("donationsTableBody");
        if (donationsBody) {
            donationsBody.innerHTML = donations.length
                ? donations.map((d, idx) => {
                    const mapUrl = d.location
                        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.location)}`
                        : "";
                    const locHtml = mapUrl
                        ? `${escapeHtml(d.location)} <a href="${mapUrl}" target="_blank" rel="noopener" style="font-size:12px;color:#168A5B;font-weight:600;text-decoration:underline;margin-left:4px;">Map ↗</a>`
                        : "-";
                    const dStatus = String(d.status || "Pending").toLowerCase();
                    const actionBtns = dStatus === "pending"
                        ? `<button type="button" class="approve-donation" data-index="${idx}" title="Approve">Approve</button>
                           <button type="button" class="reject-donation" data-index="${idx}" title="Reject">Reject</button>`
                        : `<span class="status ${getStatusClass(d.status)}" style="pointer-events:none;">${escapeHtml(d.status)} ${dStatus === "approved" ? "✓" : "✕"}</span>`;
                    return `
                    <tr>
                        <td>${idx + 1}</td>
                        <td>${escapeHtml(getDonorName(d))}</td>
                        <td>${escapeHtml(d.foodName ? `${d.foodName} (${d.foodType || "-"})` : (d.foodType || "-"))}</td>
                        <td>${escapeHtml(d.quantity || "-")}</td>
                        <td>${locHtml}</td>
                        <td>${escapeHtml(d.date || d.pickupDate || "-")}</td>
                        <td><span class="status ${getStatusClass(d.status)}">${escapeHtml(d.status || "Pending")}</span></td>
                        <td>
                            <div class="action-buttons">
                                <button type="button" class="view-donation" data-index="${idx}" title="View Details">View</button>
                                ${actionBtns}
                            </div>
                        </td>
                    </tr>`;
                }).join("")
                : '<tr><td colspan="8">No food donations available</td></tr>';

            donationsBody.querySelectorAll(".view-donation").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const idx = Number(btn.dataset.index);
                    const d = donations[idx];
                    if (!d || !donationModal || !donationDetails) return;
                    selectedDonationId = idx;
                    donationDetails.innerHTML = `
                        <p><strong>Donor:</strong> ${escapeHtml(getDonorName(d))}</p>
                        <p><strong>Contact Person:</strong> ${escapeHtml(d.contactPerson || "-")}</p>
                        <p><strong>Phone:</strong> ${escapeHtml(d.contact || d.phone || "-")}</p>
                        <p><strong>Food Name:</strong> ${escapeHtml(d.foodName || "-")}</p>
                        <p><strong>Food Type:</strong> ${escapeHtml(d.foodType || "-")}</p>
                        <p><strong>Category:</strong> ${escapeHtml(d.foodCategory || "-")}</p>
                        <p><strong>Condition:</strong> ${escapeHtml(d.foodCondition || "-")}</p>
                        <p><strong>Quantity:</strong> ${escapeHtml(d.quantity || "-")}</p>
                        <p><strong>Serves:</strong> ${escapeHtml(d.serves || "-")}</p>
                        <p><strong>Best Before:</strong> ${escapeHtml(d.bestBefore || "-")}</p>
                        <p><strong>Location:</strong> ${escapeHtml(d.location || "-")}</p>
                        <p><strong>Status:</strong> ${escapeHtml(d.status || "Pending")}</p>
                    `;
                    const isPending = String(d.status || "Pending").toLowerCase() === "pending";
                    if (approveBtn) approveBtn.style.display = isPending ? "inline-block" : "none";
                    if (rejectBtn) rejectBtn.style.display = isPending ? "inline-block" : "none";
                    donationModal.classList.add("show");
                });
            });

            donationsBody.querySelectorAll(".approve-donation").forEach((btn) => {
                btn.addEventListener("click", () => updateDonationStatusByIndex(Number(btn.dataset.index), "Approved"));
            });

            donationsBody.querySelectorAll(".reject-donation").forEach((btn) => {
                btn.addEventListener("click", () => updateDonationStatusByIndex(Number(btn.dataset.index), "Rejected"));
            });
        }

        // Recent requests (dashboard)
        const recentReqBody = document.getElementById("recentRequestsBody");
        if (recentReqBody) {
            recentReqBody.innerHTML = requests.length
                ? requests.slice(-4).reverse().map((r) => `
                    <div class="request-item">
                        <div class="request-icon"><i class="bi bi-clipboard-check-fill"></i></div>
                        <div>
                            <strong>${escapeHtml(r.organization || r.receiverName || "Receiver")}</strong>
                            <span>${escapeHtml(r.foodName || "-")} — <b class="status ${getStatusClass(r.status)}">${escapeHtml(r.status || "Pending")}</b></span>
                        </div>
                    </div>`).join("")
                : `<div class="request-item">
                        <div class="request-icon"><i class="bi bi-info-circle-fill"></i></div>
                        <div><strong>No requests available</strong><span>Waiting for receiver requests</span></div>
                   </div>`;
        }

        // All requests table
        const DELIVERY_STEPS = ["", "Request Approved", "Food Packed", "Out for Delivery", "Delivered"];
        const reqBody = document.getElementById("requestsTableBody");
        if (reqBody) {
            reqBody.innerHTML = requests.length
                ? requests.map((r, idx) => {
                    const linkedDonation = donations[r.donationId] || {};
                    const foodType = r.foodType || linkedDonation.foodType || "-";
                    const location = r.location || linkedDonation.location || "-";
                    const mapUrl = location !== "-"
                        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`
                        : "";
                    const locHtml = mapUrl
                        ? `${escapeHtml(location)} <a href="${mapUrl}" target="_blank" rel="noopener" style="font-size:12px;color:#168A5B;font-weight:600;text-decoration:underline;margin-left:4px;">Map ↗</a>`
                        : "-";
                    const reqDate = r.date || (r.requestDate ? new Date(r.requestDate).toLocaleDateString("en-GB") : "-");
                    const stLower = String(r.status || "Pending").toLowerCase();
                    const step = Number(r.deliveryStep || (stLower === "approved" ? 1 : 0));
                    let actionHtml = "";
                    if (stLower === "approved") {
                        const otpBadge = r.deliveryOtp
                            ? `<span style="display:inline-block;padding:3px 7px;border-radius:6px;background:#fef3c7;color:#92400e;font-weight:700;font-size:12px;">OTP: ${escapeHtml(r.deliveryOtp)}</span>`
                            : "";
                        if (step < 3) {
                            const nextStep = step + 1;
                            actionHtml = `
                                <div class="action-buttons">
                                    ${otpBadge}
                                    <button type="button" class="approve-donation req-step-btn" data-index="${idx}" data-next="${nextStep}">
                                        Next: ${DELIVERY_STEPS[nextStep]}
                                    </button>
                                </div>`;
                        } else if (step === 3) {
                            actionHtml = `<div class="action-buttons">${otpBadge}<span class="status pending">Waiting NGO OTP</span></div>`;
                        } else {
                            actionHtml = `<span class="status completed">Delivered ✓ ${escapeHtml(r.deliveredAt || "")}</span>`;
                        }
                    } else if (stLower === "rejected") {
                        actionHtml = '<span class="status rejected">Rejected</span>';
                    } else {
                        actionHtml = `
                            <div class="action-buttons">
                                <button type="button" class="approve-donation req-approve-btn" data-index="${idx}">Approve</button>
                                <button type="button" class="reject-donation req-reject-btn" data-index="${idx}">Reject</button>
                            </div>`;
                    }
                    const statusLabel = stLower === "approved"
                        ? `${r.status} (${DELIVERY_STEPS[step] || "Request Approved"})`
                        : (r.status || "Pending");
                    return `
                    <tr>
                        <td>${idx + 1}</td>
                        <td>${escapeHtml(r.organization || r.receiverName || "-")}</td>
                        <td>${escapeHtml(r.foodName || "-")}</td>
                        <td>${escapeHtml(foodType)}</td>
                        <td>${escapeHtml(r.quantity || "-")}</td>
                        <td>${locHtml}</td>
                        <td>${escapeHtml(reqDate)}</td>
                        <td><span class="status ${getStatusClass(r.status)}">${escapeHtml(statusLabel)}</span></td>
                        <td>${actionHtml}</td>
                    </tr>`;
                }).join("")
                : '<tr><td colspan="9">No food requests available</td></tr>';

            const nowTime = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

            const updateRequestStatus = (idx, status) => {
                const list = safeParse("foodRequests", []);
                if (!list[idx]) return;
                list[idx].status = status;
                if (status === "Approved") {
                    list[idx].deliveryStep = list[idx].deliveryStep || 1;
                    list[idx].deliveryOtp = list[idx].deliveryOtp || String(Math.floor(1000 + Math.random() * 9000));
                    list[idx].approvedAt = list[idx].approvedAt || Date.now();
                    list[idx].stepTimes = list[idx].stepTimes || {};
                    list[idx].stepTimes[1] = list[idx].stepTimes[1] || nowTime();
                }
                localStorage.setItem("foodRequests", JSON.stringify(list));
                showToast(
                    status === "Approved"
                        ? `Request approved! Delivery OTP: ${list[idx].deliveryOtp}`
                        : "Request rejected!",
                    status === "Approved" ? "success" : "warning"
                );
                renderDashboard();
            };

            reqBody.querySelectorAll(".req-approve-btn").forEach((b) =>
                b.addEventListener("click", () => updateRequestStatus(Number(b.dataset.index), "Approved"))
            );
            reqBody.querySelectorAll(".req-reject-btn").forEach((b) =>
                b.addEventListener("click", () => updateRequestStatus(Number(b.dataset.index), "Rejected"))
            );
            reqBody.querySelectorAll(".req-step-btn").forEach((b) =>
                b.addEventListener("click", () => {
                    const idx = Number(b.dataset.index);
                    const nextStep = Number(b.dataset.next);
                    const list = safeParse("foodRequests", []);
                    if (!list[idx]) return;
                    list[idx].deliveryStep = nextStep;
                    list[idx].stepTimes = list[idx].stepTimes || {};
                    list[idx].stepTimes[nextStep] = nowTime();
                    localStorage.setItem("foodRequests", JSON.stringify(list));
                    showToast(`Delivery updated: ${DELIVERY_STEPS[nextStep]}`, "success");
                    renderDashboard();
                })
            );
        }

        // Donors, NGOs, Users tables
        const donorsTbody = document.querySelector("#donors-section tbody");
        if (donorsTbody) {
            const list = Array.from(uniqueDonors.values());
            donorsTbody.innerHTML = list.length
                ? list.map((d, i) => `
                    <tr>
                        <td>${i + 1}</td>
                        <td>${escapeHtml(getDonorName(d))}</td>
                        <td>${escapeHtml(d.email || d.contactPerson || "-")}</td>
                        <td>${escapeHtml(d.contact || d.phone || "-")}</td>
                        <td>${escapeHtml(d.location || "-")}</td>
                        <td><span class="status approved">Active</span></td>
                    </tr>`).join("")
                : '<tr><td colspan="6">No donors registered yet</td></tr>';
        }

        const ngosTbody = document.querySelector("#ngos-section tbody");
        if (ngosTbody) {
            ngosTbody.innerHTML = receivers.length
                ? receivers.map((r, i) => `
                    <tr>
                        <td>${i + 1}</td>
                        <td>${escapeHtml(r.organization || r.name || "-")}</td>
                        <td>${escapeHtml(r.email || "-")}</td>
                        <td>${escapeHtml(r.phone || "-")}</td>
                        <td>${escapeHtml(r.location || "-")}</td>
                        <td><span class="status approved">Active</span></td>
                    </tr>`).join("")
                : '<tr><td colspan="6">No NGOs or receivers registered yet</td></tr>';
        }

        const usersTbody = document.querySelector("#users-section tbody");
        if (usersTbody) {
            usersTbody.innerHTML = users.length
                ? users.map((u, i) => `
                    <tr>
                        <td>${i + 1}</td>
                        <td>${escapeHtml(u.name || "-")}</td>
                        <td>${escapeHtml(u.email || "-")}</td>
                        <td>${escapeHtml(u.phone || "-")}</td>
                        <td>${escapeHtml(u.role || "user")}</td>
                        <td><span class="status approved">Active</span></td>
                    </tr>`).join("")
                : '<tr><td colspan="6">No users available</td></tr>';
        }

        // Charts (if Chart.js is loaded)
        if (typeof Chart !== "undefined") {
            const donationCanvas = document.getElementById("donationChart");
            if (donationCanvas) {
                if (donationChartInstance) donationChartInstance.destroy();
                donationChartInstance = new Chart(donationCanvas, {
                    type: "bar",
                    data: {
                        labels: ["Donations", "Requests", "Donors", "NGOs"],
                        datasets: [{
                            label: "Platform Activity",
                            data: [totalDonations, requests.length, totalDonors, totalNGOs],
                            backgroundColor: ["#22c55e", "#3b82f6", "#f59e0b", "#10b981"]
                        }]
                    },
                    options: { responsive: true, plugins: { legend: { display: false } } }
                });
            }

            const categoryCanvas = document.getElementById("categoryChart");
            if (categoryCanvas) {
                const counts = {};
                donations.forEach((d) => {
                    const cat = d.foodType || "Other";
                    counts[cat] = (counts[cat] || 0) + 1;
                });
                const labels = Object.keys(counts).length ? Object.keys(counts) : ["No Data"];
                const values = Object.keys(counts).length ? Object.values(counts) : [1];
                if (categoryChartInstance) categoryChartInstance.destroy();
                categoryChartInstance = new Chart(categoryCanvas, {
                    type: "doughnut",
                    data: {
                        labels,
                        datasets: [{
                            data: values,
                            backgroundColor: ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6"]
                        }]
                    },
                    options: { responsive: true }
                });
            }
        }
    };

    const updateDonationStatusByIndex = (idx, status) => {
        const donations = safeParse("foodDonations", []);
        if (!donations[idx]) return;
        donations[idx].status = status;
        localStorage.setItem("foodDonations", JSON.stringify(donations));
        showToast(`Donation ${status.toLowerCase()}!`, status === "Approved" ? "success" : "warning");
        closeModal();
        renderDashboard();
    };

    if (approveBtn) {
        approveBtn.addEventListener("click", () => {
            if (selectedDonationId !== null) updateDonationStatusByIndex(selectedDonationId, "Approved");
        });
    }
    if (rejectBtn) {
        rejectBtn.addEventListener("click", () => {
            if (selectedDonationId !== null) updateDonationStatusByIndex(selectedDonationId, "Rejected");
        });
    }

    const chartFilter = document.getElementById("chartFilter");
    if (chartFilter) chartFilter.addEventListener("change", renderDashboard);

    const advanceAutoDelivery = () => {
        const list = safeParse("foodRequests", []);
        const now = Date.now();
        const nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
        let changed = false;
        list.forEach((r) => {
            if (String(r.status || "").toLowerCase() !== "approved" || !r.approvedAt) return;
            const elapsed = now - Number(r.approvedAt);
            const cur = Number(r.deliveryStep || 1);
            r.stepTimes = r.stepTimes || { 1: nowTime };
            if (cur < 2 && elapsed >= 5000) {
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
            localStorage.setItem("foodRequests", JSON.stringify(list));
            renderDashboard();
        }
    };

    window.addEventListener("storage", (e) => {
        if (e.key === "foodRequests") {
            const deliveredNow = safeParse("foodRequests", []).some((r) => Number(r.deliveryStep) === 4);
            if (deliveredNow) showToast("Order delivered & OTP verified by NGO!", "success");
        }
        if (["foodDonations", "foodRequests", "users", "receiverUsers"].includes(e.key)) {
            renderDashboard();
        }
    });

    setInterval(advanceAutoDelivery, 3000);
    renderDashboard();
    showToast("Welcome back, Admin!", "success");
});
