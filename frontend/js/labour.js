/* =========================================================
   SARAVANAN RICE MILL - LABOUR ATTENDANCE CONTROLLER
   ========================================================= */
"use strict";

const LABOUR_API_BASE = "http://127.0.0.1:8000";

let registeredWorkers = [];
let todayAttendanceRecords = [];

document.addEventListener("DOMContentLoaded", function () {
    initLabourPage();
});

/* =========================================================
   1. INITIALIZATION & DATA LOADING
   ========================================================= */
function getLabourSearchQuery() {
    return (document.getElementById("labourSearchInput")?.value || "").trim().toLowerCase();
}

function matchesLabourQuery(workerOrRecord, query) {
    if (!query) return true;
    const name = String(workerOrRecord.name || workerOrRecord.labour_name || "").toLowerCase();
    const tamil = String(workerOrRecord.tamil_name || workerOrRecord.labour_tamil_name || "").toLowerCase();
    const role = String(workerOrRecord.role || workerOrRecord.labour_role || "").toLowerCase();
    const phone = String(workerOrRecord.phone || "").toLowerCase();
    return name.includes(query) || tamil.includes(query) || role.includes(query) || phone.includes(query);
}

function renderWorkersDropdown() {
    const select = document.getElementById("labourSelect");
    if (!select) return;

    const query = getLabourSearchQuery();
    const previousValue = select.value;
    const filteredWorkers = registeredWorkers.filter(w => matchesLabourQuery(w, query));

    select.innerHTML = filteredWorkers.length
        ? '<option value="">-- Choose a Labour --</option>'
        : '<option value="">-- No matching labour found --</option>';

    filteredWorkers.forEach(w => {
        const opt = document.createElement("option");
        opt.value = w.id;
        const tamil = w.tamil_name ? ` (${w.tamil_name})` : "";
        opt.textContent = `${w.name}${tamil} • ${w.role}`;
        select.appendChild(opt);
    });

    if (previousValue && filteredWorkers.some(w => String(w.id) === String(previousValue))) {
        select.value = previousValue;
    } else if (query && filteredWorkers.length === 1) {
        select.value = String(filteredWorkers[0].id);
    }

    handleLabourSelectionChange();
}

function renderTodayAttendanceTable() {
    const tbody = document.getElementById("attendanceTableBody");
    const countBadge = document.getElementById("attendanceCountBadge");
    if (!tbody) return;

    const query = getLabourSearchQuery();
    const filteredRecords = todayAttendanceRecords.filter(att => {
        const workerObj = registeredWorkers.find(w => w.id === att.labour_id);
        return matchesLabourQuery(att, query) || (workerObj && matchesLabourQuery(workerObj, query));
    });

    if (countBadge) {
        countBadge.textContent = query
            ? `${filteredRecords.length} / ${todayAttendanceRecords.length} records`
            : `${todayAttendanceRecords.length} records`;
    }

    if (todayAttendanceRecords.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="10" class="text-center py-4 text-muted">
                    No labour attendance recorded today yet. Select a worker above and click <strong>RECORD IN TIME</strong>.
                </td>
            </tr>
        `;
        return;
    }

    if (filteredRecords.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="10" class="text-center py-4 text-muted">
                    No attendance records match "${escapeHtml(getLabourSearchQuery())}".
                </td>
            </tr>
        `;
        return;
    }

    let html = "";
    filteredRecords.forEach((att, index) => {
        const inTimeFormatted = formatTimeDisplay(att.in_time);
        const outTimeFormatted = att.out_time ? formatTimeDisplay(att.out_time) : `<span class="badge bg-warning text-dark border">Working / In Progress</span>`;
        const duration = computeDurationDisplay(att.in_time, att.out_time);

        const workerObj = registeredWorkers.find(w => w.id === att.labour_id);
        const wage = workerObj ? `₹${workerObj.daily_wage.toFixed(2)}` : "-";
        const role = att.labour_role || (workerObj ? workerObj.role : "General Labour");
        const tamil = att.labour_tamil_name ? `<small class="text-muted d-block">${att.labour_tamil_name}</small>` : "";

        const statusBadge = att.out_time ? `<span class="badge-completed">✓ Completed</span>` : `<span class="badge-present">● Present</span>`;

        const actionBtn = !att.out_time
            ? `<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 fw-semibold" onclick="quickPunchOut(${att.labour_id}, '${escapeHtml(att.labour_name)}')">🔴 OUT</button>`
            : `<span class="text-muted small">Checked out</span>`;

        html += `
            <tr>
                <td class="text-muted fw-bold">${index + 1}</td>
                <td>
                    <strong class="text-dark">${escapeHtml(att.labour_name)}</strong>
                    ${tamil}
                </td>
                <td><span class="badge bg-light text-dark border">${escapeHtml(role)}</span></td>
                <td class="text-muted font-monospace">${att.attendance_date}</td>
                <td>
                    <span class="fw-bold font-monospace text-success fs-6">
                        🟢 ${inTimeFormatted}
                    </span>
                </td>
                <td>
                    <span class="fw-bold font-monospace text-danger fs-6">
                        ${outTimeFormatted}
                    </span>
                </td>
                <td class="small fw-semibold font-monospace">${duration}</td>
                <td class="fw-semibold">${wage}</td>
                <td>${statusBadge}</td>
                <td>${actionBtn}</td>
            </tr>
        `;
    });

    tbody.innerHTML = html;
}

function handleLabourSearch() {
    renderWorkersDropdown();
    renderTodayAttendanceTable();
}

async function initLabourPage() {
    try {
        await Promise.all([
            loadWorkersList(),
            loadTodayAttendance()
        ]);
    } catch (err) {
        console.error("Error loading labour data:", err);
    }
}

async function loadWorkersList() {
    try {
        const res = await fetch(`${LABOUR_API_BASE}/labour/workers`);
        if (!res.ok) throw new Error("Failed to load workers");
        registeredWorkers = await res.json();

        renderWorkersDropdown();
        updateMetrics();
    } catch (err) {
        console.warn("Could not load workers:", err);
    }
}

async function loadTodayAttendance() {
    const tbody = document.getElementById("attendanceTableBody");

    try {
        const res = await fetch(`${LABOUR_API_BASE}/labour/attendance/today`);
        if (!res.ok) throw new Error("Failed to load today's attendance");
        todayAttendanceRecords = await res.json();

        renderTodayAttendanceTable();
        updateMetrics();
    } catch (err) {
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="10" class="text-center py-4 text-danger">Failed to load attendance records: ${err.message}</td></tr>`;
        }
    }
}

function updateMetrics() {
    const totalWorkers = registeredWorkers.length;
    const presentToday = todayAttendanceRecords.length;
    const pendingToday = Math.max(0, totalWorkers - presentToday);

    const elTotal = document.getElementById("metricTotalWorkers");
    const elPresent = document.getElementById("metricPresentToday");
    const elPending = document.getElementById("metricPendingToday");

    if (elTotal) elTotal.textContent = totalWorkers;
    if (elPresent) elPresent.textContent = presentToday;
    if (elPending) elPending.textContent = pendingToday;
}

function handleLabourSelectionChange() {
    const select = document.getElementById("labourSelect");
    const labourId = parseInt(select?.value, 10);
    const resultBox = document.getElementById("punchResultContainer");
    if (resultBox) resultBox.style.display = "none";

    const btnIn = document.getElementById("btnRecordIn");
    const btnOut = document.getElementById("btnRecordOut");

    if (!labourId) {
        if (btnIn) btnIn.disabled = false;
        if (btnOut) btnOut.disabled = false;
        return;
    }

    // Check if worker already checked in today
    const attRecord = todayAttendanceRecords.find(r => r.labour_id === labourId);
    if (attRecord) {
        if (attRecord.out_time) {
            // Already checked in and checked out
            if (btnIn) btnIn.disabled = true;
            if (btnOut) btnOut.disabled = true;
        } else {
            // Checked in, pending checkout
            if (btnIn) btnIn.disabled = true;
            if (btnOut) btnOut.disabled = false;
        }
    } else {
        // Not checked in yet
        if (btnIn) btnIn.disabled = false;
        if (btnOut) btnOut.disabled = true;
    }
}

/* =========================================================
   3. RECORD AUTOMATIC IN TIME
   ========================================================= */
async function handlePunchIn() {
    const select = document.getElementById("labourSelect");
    const notesInput = document.getElementById("punchNotes");
    const btn = document.getElementById("btnRecordIn");

    const labourId = parseInt(select?.value, 10);

    // Validation: Labour must be selected before clicking IN
    if (!labourId) {
        showPunchError("⚠️ Please select a registered labour before clicking IN.");
        select?.focus();
        return;
    }

    // Automatically capture device date and time via JavaScript new Date() in Asia/Kolkata
    const deviceNow = new Date();
    const deviceIsoString = deviceNow.toISOString();
    const localTimeFormatted = deviceNow.toLocaleTimeString("en-IN", {
        hour12: true,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    btn.disabled = true;
    btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span> Stamping IN...`;

    try {
        const res = await fetch(`${LABOUR_API_BASE}/labour/attendance/in`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                labour_id: labourId,
                device_timestamp: deviceIsoString,
                notes: notesInput ? notesInput.value.trim() : null
            })
        });

        const data = await res.json();

        if (!res.ok) {
            if (data.detail === "Labour has already checked in today.") {
                showPunchError("⚠️ Labour has already checked in today.");
            } else {
                showPunchError(`❌ ${data.detail || "Failed to record IN time"}`);
            }
            return;
        }

        const capturedTime = formatTimeDisplay(data.in_time) || localTimeFormatted;

        showPunchSuccess({
            type: "IN",
            name: data.labour_name,
            tamilName: data.labour_tamil_name,
            role: data.labour_role,
            date: data.attendance_date,
            time: capturedTime,
            status: data.status
        });

        // Clear notes
        if (notesInput) notesInput.value = "";

        await loadTodayAttendance();
        handleLabourSelectionChange();

    } catch (err) {
        showPunchError("❌ Network or server error: " + err.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<span>🟢</span> <span data-i18n="labour.btnInText">RECORD IN TIME</span>`;
    }
}

/* =========================================================
   4. RECORD AUTOMATIC OUT TIME
   ========================================================= */
async function handlePunchOut() {
    const select = document.getElementById("labourSelect");
    const notesInput = document.getElementById("punchNotes");
    const btn = document.getElementById("btnRecordOut");

    const labourId = parseInt(select?.value, 10);

    if (!labourId) {
        showPunchError("⚠️ Please select a registered labour before clicking OUT.");
        select?.focus();
        return;
    }

    const deviceNow = new Date();
    const deviceIsoString = deviceNow.toISOString();
    const localTimeFormatted = deviceNow.toLocaleTimeString("en-IN", {
        hour12: true,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    btn.disabled = true;
    btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span> Stamping OUT...`;

    try {
        const res = await fetch(`${LABOUR_API_BASE}/labour/attendance/out`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                labour_id: labourId,
                device_timestamp: deviceIsoString,
                notes: notesInput ? notesInput.value.trim() : null
            })
        });

        const data = await res.json();

        if (!res.ok) {
            showPunchError(`⚠️ ${data.detail || "Failed to record OUT time"}`);
            return;
        }

        const capturedTime = formatTimeDisplay(data.out_time) || localTimeFormatted;

        showPunchSuccess({
            type: "OUT",
            name: data.labour_name,
            tamilName: data.labour_tamil_name,
            role: data.labour_role,
            date: data.attendance_date,
            inTime: formatTimeDisplay(data.in_time),
            time: capturedTime,
            status: data.status
        });

        if (notesInput) notesInput.value = "";

        await loadTodayAttendance();
        handleLabourSelectionChange();

    } catch (err) {
        showPunchError("❌ Network or server error: " + err.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<span>🔴</span> <span data-i18n="labour.btnOutText">RECORD OUT TIME</span>`;
    }
}

function quickPunchOut(labourId, workerName) {
    const select = document.getElementById("labourSelect");
    if (select) {
        select.value = labourId;
        handleLabourSelectionChange();
    }
    handlePunchOut();
}

function showPunchSuccess(info) {
    const container = document.getElementById("punchResultContainer");
    if (!container) return;

    container.style.display = "block";
    const isOut = info.type === "OUT";
    const headerText = isOut ? "Check-OUT Recorded Successfully!" : "Check-IN Recorded Successfully!";
    const timeLabel = isOut ? "Captured OUT Time (Local Device / IST):" : "Captured IN Time (Local Device / IST):";
    const timeClass = isOut ? "text-danger" : "text-success";

    container.innerHTML = `
        <div class="alert alert-success border-success p-3 shadow-sm mb-0">
            <div class="d-flex align-items-center gap-2 mb-2">
                <span class="fs-4">${isOut ? "🚪" : "🎉"}</span>
                <div>
                    <h6 class="fw-bold mb-0 text-success">${headerText}</h6>
                    <small class="text-muted">Saved permanently in SQLite database with automatic device timestamp.</small>
                </div>
            </div>
            <div class="bg-white p-3 rounded border">
                <div class="row g-2">
                    <div class="col-12 col-sm-6">
                        <small class="text-muted d-block">Labour Name:</small>
                        <strong class="fs-6 text-dark">${escapeHtml(info.name)}</strong>
                    </div>
                    <div class="col-6 col-sm-3">
                        <small class="text-muted d-block">Attendance Date:</small>
                        <strong class="font-monospace">${escapeHtml(info.date)}</strong>
                    </div>
                    <div class="col-6 col-sm-3">
                        <small class="text-muted d-block">Status:</small>
                        <span class="badge ${isOut ? 'bg-primary' : 'bg-success'}">● ${escapeHtml(info.status)}</span>
                    </div>
                    <div class="col-12 mt-2 pt-2 border-top d-flex justify-content-between align-items-center">
                        <div>
                            <small class="text-muted d-block">${timeLabel}</small>
                            <span class="fs-5 fw-bold ${timeClass} font-monospace">⏰ ${escapeHtml(info.time)}</span>
                        </div>
                        ${info.inTime ? `<div class="text-end"><small class="text-muted d-block">Recorded IN Time:</small><span class="fw-bold text-success font-monospace">🟢 ${escapeHtml(info.inTime)}</span></div>` : ''}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function showPunchError(message) {
    const container = document.getElementById("punchResultContainer");
    if (!container) return;

    container.style.display = "block";
    container.innerHTML = `
        <div class="alert alert-danger p-3 shadow-sm mb-0 d-flex align-items-center gap-2">
            <span class="fs-4">⚠️</span>
            <div class="fw-semibold">${escapeHtml(message)}</div>
        </div>
    `;
}

/* =========================================================
   5. A4 PRINTABLE ATTENDANCE REPORT
   ========================================================= */
function printA4AttendanceReport() {
    const todayStr = new Date().toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    const nowTimeStr = new Date().toLocaleTimeString("en-IN", {
        hour12: true,
        hour: "2-digit",
        minute: "2-digit"
    });

    document.getElementById("printReportDate").textContent = todayStr;
    document.getElementById("printGeneratedTime").textContent = nowTimeStr;
    document.getElementById("printPresentCount").textContent = todayAttendanceRecords.length;
    document.getElementById("printTotalWorkers").textContent = registeredWorkers.length;

    let totalWages = 0;
    const printTbody = document.getElementById("printTableBody");
    if (!printTbody) return;

    if (todayAttendanceRecords.length === 0) {
        printTbody.innerHTML = `<tr><td colspan="9" style="text-align: center; padding: 20px;">No attendance records recorded for today.</td></tr>`;
        document.getElementById("printTotalWages").textContent = "₹0.00";
        const footTotal = document.getElementById("printTableTotalAmount");
        if (footTotal) footTotal.textContent = "₹0.00";
    } else {
        let html = "";
        todayAttendanceRecords.forEach((att, idx) => {
            const workerObj = registeredWorkers.find(w => w.id === att.labour_id);
            const wage = workerObj ? workerObj.daily_wage : 500.0;
            totalWages += wage;

            const inTimeStr = formatTimeDisplay(att.in_time);
            const outTimeStr = att.out_time ? formatTimeDisplay(att.out_time) : "Pending";
            const duration = computeDurationDisplay(att.in_time, att.out_time);
            const role = att.labour_role || (workerObj ? workerObj.role : "General Labour");

            html += `
                <tr>
                    <td style="text-align: center;">${idx + 1}</td>
                    <td><strong>${escapeHtml(att.labour_name)}</strong> ${att.labour_tamil_name ? `<br><small>(${att.labour_tamil_name})</small>` : ''}</td>
                    <td>${escapeHtml(role)}</td>
                    <td style="font-family: monospace;">${inTimeStr}</td>
                    <td style="font-family: monospace;">${outTimeStr}</td>
                    <td style="font-family: monospace; text-align: center;">${duration}</td>
                    <td style="text-align: right;">₹${wage.toFixed(2)}</td>
                    <td style="text-align: center;">${escapeHtml(att.status)}</td>
                    <td style="width: 120px;"></td>
                </tr>
            `;
        });
        printTbody.innerHTML = html;
        const formattedTotal = "₹" + totalWages.toLocaleString("en-IN", { minimumFractionDigits: 2 });
        document.getElementById("printTotalWages").textContent = formattedTotal;
        const footTotal = document.getElementById("printTableTotalAmount");
        if (footTotal) footTotal.textContent = formattedTotal;
    }

    // Trigger standard browser print dialog configured for A4
    window.print();
}

/* =========================================================
   6. REGISTER NEW WORKER MODAL
   ========================================================= */
function openAddLabourModal() {
    document.getElementById("addLabourForm")?.reset();
    const modal = new bootstrap.Modal(document.getElementById("addLabourModal"));
    modal.show();
}

async function submitNewLabour(e) {
    e.preventDefault();
    const btn = document.getElementById("btnSaveNewLabour");
    btn.disabled = true;
    btn.textContent = "Saving...";

    const name = document.getElementById("newLabourName").value.trim();
    const tamilName = document.getElementById("newLabourTamilName").value.trim();
    const role = document.getElementById("newLabourRole").value;
    const phone = document.getElementById("newLabourPhone").value.trim();
    const wage = parseFloat(document.getElementById("newLabourWage").value) || 500.0;

    try {
        const res = await fetch(`${LABOUR_API_BASE}/labour/workers`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: name,
                tamil_name: tamilName || null,
                role: role,
                phone: phone || null,
                daily_wage: wage
            })
        });

        if (!res.ok) throw new Error("Failed to register worker");

        bootstrap.Modal.getInstance(document.getElementById("addLabourModal")).hide();
        await loadWorkersList();
        alert(`✅ Worker "${name}" registered successfully!`);
    } catch (err) {
        alert("❌ Error: " + err.message);
    } finally {
        btn.disabled = false;
        btn.textContent = "Save Worker";
    }
}

/* =========================================================
   7. HELPERS
   ========================================================= */
function formatTimeDisplay(isoString) {
    if (!isoString) return "-";
    try {
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return isoString;
        return d.toLocaleTimeString("en-IN", {
            hour12: true,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        });
    } catch {
        return isoString;
    }
}

function computeDurationDisplay(inIso, outIso) {
    if (!inIso || !outIso) return "-";
    try {
        const tIn = new Date(inIso).getTime();
        const tOut = new Date(outIso).getTime();
        const diffMs = tOut - tIn;
        if (diffMs <= 0) return "0h 0m";
        const diffMins = Math.floor(diffMs / 60000);
        const hours = Math.floor(diffMins / 60);
        const mins = diffMins % 60;
        return `${hours}h ${mins}m`;
    } catch {
        return "-";
    }
}

function escapeHtml(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/* =========================================================
   8. REFRESH & WINDOW BINDINGS
   ========================================================= */
async function refreshAllAttendance(btn) {
    const originalHtml = btn ? btn.innerHTML : "";
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span> Refreshing...`;
    }
    try {
        await Promise.all([
            loadWorkersList(),
            loadTodayAttendance()
        ]);
        handleLabourSelectionChange();
        if (btn) {
            btn.innerHTML = `✅ Refreshed!`;
            setTimeout(() => {
                btn.disabled = false;
                btn.innerHTML = originalHtml || `↺ <span data-i18n="labour.btnRefresh">Refresh Records</span>`;
            }, 800);
        }
    } catch (err) {
        console.error("Failed to refresh attendance records:", err);
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalHtml || `↺ <span data-i18n="labour.btnRefresh">Refresh Records</span>`;
        }
    }
}

// Window bindings for inline HTML event handlers
window.handleLabourSearch = handleLabourSearch;
window.refreshAllAttendance = refreshAllAttendance;
window.loadTodayAttendance = loadTodayAttendance;
window.loadWorkersList = loadWorkersList;
window.handlePunchIn = handlePunchIn;
window.handlePunchOut = handlePunchOut;
window.quickPunchOut = quickPunchOut;
window.handleLabourSelectionChange = handleLabourSelectionChange;
window.openAddLabourModal = openAddLabourModal;
window.submitNewLabour = submitNewLabour;
window.printA4AttendanceReport = printA4AttendanceReport;

