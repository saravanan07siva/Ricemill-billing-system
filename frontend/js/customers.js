"use strict";

const API_URL = "http://127.0.0.1:8000/customers";

const CUSTOMER_FILTER_STORAGE_KEY = "saravanan_customer_filter";
let allCustomersData = [];      // Full list cached from server
let currentCustomerListFilter = sessionStorage.getItem(CUSTOMER_FILTER_STORAGE_KEY) === "all" ? "all" : "pending";
let editingCustomerId = null;
let payingCustomer = null;
let pendingCustomerBills = [];
const CUSTOMER_PAGE_SIZE = 10;
let currentCustomerPage = 1;


/* =========================================================
   LOAD CUSTOMERS FROM BACKEND
   ========================================================= */

async function loadCustomers() {
    try {
        // Fetch all customers with their computed pending balances
        const response = await fetch(`${API_URL}?pending_only=false`);

        if (!response.ok) {
            throw new Error("Failed to load customers from server");
        }

        allCustomersData = await response.json();

        updateKPIStats();
        renderFilteredCustomers();

    } catch (error) {
        console.error("Customer loading error:", error);
        const tableBody = document.getElementById("customerTableBody");
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center py-4 text-danger">
                        ⚠️   Unable to connect to the billing server.<br>
                        <small class="text-muted">${escapeHTML(error.message || "")}</small>
                    </td>
                </tr>
            `;
        }
    }
}


/* =========================================================
   UPDATE KPI CARDS & TAB BADGES
   ========================================================= */

function updateKPIStats() {
    let totalCustomers = allCustomersData.length;
    let pendingCustomers = 0;
    let totalPendingAmount = 0;

    allCustomersData.forEach(c => {
        const pending = parseFloat(c.total_pending_amount || 0);
        if (pending > 0.01) {
            pendingCustomers++;
            totalPendingAmount += pending;
        }
    });

    const kpiTotalPending = document.getElementById("kpiTotalPending");
    const kpiPendingCount = document.getElementById("kpiPendingCount");
    const kpiTotalCount = document.getElementById("kpiTotalCount");
    const badgePendingCount = document.getElementById("badgePendingCount");
    const badgeAllCount = document.getElementById("badgeAllCount");

    if (kpiTotalPending) {
        kpiTotalPending.textContent = `₹${totalPendingAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    if (kpiPendingCount) {
        kpiPendingCount.textContent = pendingCustomers;
    }
    if (kpiTotalCount) {
        kpiTotalCount.textContent = totalCustomers;
    }
    if (badgePendingCount) {
        badgePendingCount.textContent = pendingCustomers;
    }
    if (badgeAllCount) {
        badgeAllCount.textContent = totalCustomers;
    }
}


/* =========================================================
   FILTER TOGGLE (PENDING ONLY VS ALL)
   ========================================================= */

function setPendingFilter(pendingOnly) {
    setCustomerListFilter(pendingOnly ? "pending" : "all");
}
window.setPendingFilter = setPendingFilter;

function setCustomerListFilter(filter) {
    currentCustomerListFilter = filter === "all" ? "all" : "pending";
    sessionStorage.setItem(CUSTOMER_FILTER_STORAGE_KEY, currentCustomerListFilter);
    currentCustomerPage = 1;
    document.getElementById("tabPendingOnly")?.classList.toggle("active", currentCustomerListFilter === "pending");
    document.getElementById("tabPendingOnly")?.classList.toggle("pending-tab", currentCustomerListFilter === "pending");
    document.getElementById("tabAllCustomers")?.classList.toggle("active", currentCustomerListFilter === "all");
    renderFilteredCustomers();
}
window.setCustomerListFilter = setCustomerListFilter;


/* =========================================================
   GET MAXIMUM BILL NUMBER FOR A CUSTOMER
   ========================================================= */

function getCustomerBillMaxNumber(c) {
    const bills = c.bill_numbers || [];
    let maxNum = 0;
    for (const bn of bills) {
        const match = String(bn).match(/\d+/g);
        if (match) {
            const n = parseInt(match[match.length - 1], 10);
            if (n > maxNum) maxNum = n;
        }
    }
    return maxNum;
}


let currentCustomerSortOrder = "newest"; // "newest" | "oldest" | "pending" | "name"
let currentFilteredCustomersList = [];

function toggleCustomerSort(sortType) {
    if (sortType) {
        currentCustomerSortOrder = sortType;
    } else {
        currentCustomerSortOrder = (currentCustomerSortOrder === "newest") ? "oldest" : "newest";
    }
    const sortSelect = document.getElementById("customerSortSelect");
    if (sortSelect) sortSelect.value = currentCustomerSortOrder;
    currentCustomerPage = 1;
    renderFilteredCustomers();
}
window.toggleCustomerSort = toggleCustomerSort;


/* =========================================================
   RENDER FILTERED & SEARCHED CUSTOMERS
   ========================================================= */

function renderFilteredCustomers() {
    const searchInput = document.getElementById("customerSearchInput");
    const query = searchInput ? searchInput.value.trim().toLowerCase() : "";

    let list = allCustomersData.filter(c => {
        const pending = parseFloat(c.total_pending_amount || 0);
        if (currentCustomerListFilter === "pending" && pending <= 0.01) {
            return false;
        }
        if (query) {
            const name = (c.name || "").toLowerCase();
            const phone = (c.phone || "").toLowerCase();
            const address = (c.address || "").toLowerCase();
            const bills = (c.bill_numbers || []).join(" ").toLowerCase();
            return name.includes(query) || phone.includes(query) || address.includes(query) || bills.includes(query);
        }
        return true;
    });

    if (currentCustomerSortOrder === "oldest") {
        list.sort((a, b) => {
            const aNum = getCustomerBillMaxNumber(a);
            const bNum = getCustomerBillMaxNumber(b);
            if (aNum !== bNum) {
                if (aNum && bNum) return aNum - bNum;
                if (aNum && !bNum) return -1;
                if (!aNum && bNum) return 1;
            }
            return (a.id || 0) - (b.id || 0);
        });
    } else if (currentCustomerSortOrder === "pending") {
        list.sort((a, b) => {
            const diff = (parseFloat(b.total_pending_amount || 0)) - (parseFloat(a.total_pending_amount || 0));
            if (Math.abs(diff) > 0.001) return diff;
            return getCustomerBillMaxNumber(b) - getCustomerBillMaxNumber(a);
        });
    } else if (currentCustomerSortOrder === "name") {
        list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else {
        // "newest" (default): newest printed bill first (1st row at top, 1 to n)!
        list.sort((a, b) => {
            const bNum = getCustomerBillMaxNumber(b);
            const aNum = getCustomerBillMaxNumber(a);
            if (bNum !== aNum) {
                return bNum - aNum; // newest bill first (descending)
            }
            return (b.id || 0) - (a.id || 0);
        });
    }

    currentFilteredCustomersList = list;

    const pageCount = Math.max(1, Math.ceil(list.length / CUSTOMER_PAGE_SIZE));
    currentCustomerPage = Math.min(currentCustomerPage, pageCount);
    const startIndex = (currentCustomerPage - 1) * CUSTOMER_PAGE_SIZE;
    displayCustomers(list.slice(startIndex, startIndex + CUSTOMER_PAGE_SIZE), startIndex);
    renderCustomerPagination(list.length, pageCount, startIndex);
}

function filterCustomersLocally() {
    currentCustomerPage = 1;
    renderFilteredCustomers();
}
window.filterCustomersLocally = filterCustomersLocally;

function clearSearch() {
    const searchInput = document.getElementById("customerSearchInput");
    if (searchInput) {
        searchInput.value = "";
        currentCustomerPage = 1;
        renderFilteredCustomers();
    }
}
window.clearSearch = clearSearch;


/* =========================================================
   DISPLAY CUSTOMERS TABLE
   ========================================================= */

function displayCustomers(customersList, startIndex = 0) {
    const tableBody = document.getElementById("customerTableBody");
    if (!tableBody) return;

    tableBody.innerHTML = "";

    if (customersList.length === 0) {
        const isTamil = (localStorage.getItem("riceMillLang") === "ta");
        const emptyMsg = currentCustomerListFilter === "pending"
            ? (isTamil ? "🎉 அற்புதம்! தற்போது எந்த வாடிக்கையாளருக்கும் கடன் பாக்கி இல்லை." : "🎉 Great! No customers currently have pending balances.")
            : (isTamil ? "வாடிக்கையாளர்கள் எவரும் காணப்படவில்லை." : "No customers found in address book.");

        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-5 text-muted">
                    <div style="font-size: 2.2rem;" class="mb-2">${currentCustomerListFilter === "pending" ? "🎉" : "👥"}</div>
                    <div class="fw-semibold">${emptyMsg}</div>
                </td>
            </tr>
        `;
        return;
    }

    customersList.forEach((customer, index) => {
        const row = document.createElement("tr");

        const pending = parseFloat(customer.total_pending_amount || 0);
        const hasPending = pending > 0.01;
        const formattedPending = pending.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const billBadges = (customer.bill_numbers || customer.pending_bill_numbers || []);
        let billNumbers = "";
        if (billBadges.length > 0) {
            billNumbers = billBadges.map((number, idx) => {
                const isLatest = idx === 0;
                const badgeClass = isLatest
                    ? "badge bg-primary text-white border border-primary me-1 mb-1 fw-bold shadow-sm"
                    : "badge bg-light text-dark border me-1 mb-1";
                return `<span class="${badgeClass}">${escapeHTML(number)}</span>`;
            }).join("");
        }

        // Pending Badge
        const pendingBadge = hasPending
            ? `<span class="pending-badge">₹ ${formattedPending}</span>`
            : `<span class="zero-pending-badge">✓ ₹ 0.00</span>`;

        // WhatsApp Reminder Button
        let whatsappAction = "";
        if (hasPending) {
            whatsappAction = `
                <button
                    type="button"
                    class="whatsapp-btn me-1"
                    onclick="sendCustomerWhatsAppReminder(${customer.id})"
                    title="Send WhatsApp Balance Reminder"
                >
                    💬 Reminder
                </button>
            `;
        } else {
            whatsappAction = `
                <span class="badge bg-light text-muted border me-1" style="font-size: 11.5px; padding: 6px 10px;">
                    No pending
                </span>
            `;
        }

        const payAction = hasPending ? `
            <button type="button" class="btn btn-sm btn-success" onclick="openCustomerPayment(${customer.id})" title="Record payment against a pending bill">
                Pay
            </button>
        ` : "";
        row.innerHTML = `
            <td class="ps-3 fw-bold text-muted">${startIndex + index + 1}</td>

            <td>
                ${billNumbers || `<span class="text-muted">—</span>`}
            </td>

            <td>
                <div class="fw-bold text-dark">${escapeHTML(customer.name || "-")}</div>
                ${customer.total_bills_count ? `<small class="text-muted">${customer.total_bills_count} bills recorded</small>` : ""}
            </td>

            <td>
                ${customer.phone
                    ? `<a href="tel:${escapeHTML(customer.phone)}" class="text-decoration-none fw-semibold">📞 ${escapeHTML(customer.phone)}</a>`
                    : `<span class="text-muted small">No phone</span>`}
            </td>

            <td>
                <span class="text-secondary">${escapeHTML(customer.address || "—")}</span>
            </td>

            <td>
                ${pendingBadge}
            </td>

            <td class="text-center pe-3">
                <div class="d-flex align-items-center justify-content-center flex-wrap gap-1 customer-actions">
                    ${whatsappAction}
                    ${payAction}

                    <button
                        type="button"
                        class="btn btn-sm btn-danger"
                        onclick="deleteCustomer(${customer.id})"
                        title="Delete Customer"
                    >
                        Delete
                    </button>
                </div>
            </td>
        `;

        tableBody.appendChild(row);
    });
}

function renderCustomerPagination(totalCount, pageCount, startIndex) {
    const pagination = document.getElementById("customerPagination");
    if (!pagination) return;
    const firstShown = totalCount === 0 ? 0 : startIndex + 1;
    const lastShown = Math.min(startIndex + CUSTOMER_PAGE_SIZE, totalCount);
    pagination.innerHTML = `
        <span class="small text-muted">Showing ${firstShown}–${lastShown} of ${totalCount} customers · Page ${currentCustomerPage} of ${pageCount}</span>
        <div class="btn-group" role="group" aria-label="Customer table pages">
            <button type="button" class="btn btn-outline-secondary btn-sm" id="customerPrevPage" ${currentCustomerPage <= 1 ? "disabled" : ""}>« Previous</button>
            <button type="button" class="btn btn-outline-secondary btn-sm" id="customerNextPage" ${currentCustomerPage >= pageCount ? "disabled" : ""}>Next »</button>
        </div>
    `;
    document.getElementById("customerPrevPage").addEventListener("click", () => changeCustomerPage(-1));
    document.getElementById("customerNextPage").addEventListener("click", () => changeCustomerPage(1));
}

function changeCustomerPage(direction) {
    currentCustomerPage += direction;
    renderFilteredCustomers();
}


/* =========================================================
   CLIENT-SIDE WHATSAPP REMINDER GENERATION & DISPATCH
   ========================================================= */

function buildCustomerWhatsAppMessage(customer) {
    let millSettings = {};
    try {
        millSettings = JSON.parse(localStorage.getItem("riceMillSettings") || "{}");
    } catch (e) {}

    const millName = millSettings.millName || "SARAVANAN RICE MILL";
    const millTamilName = millSettings.millTamilName || "சரவணன் ரைஸ் மில்";
    const millPhone = millSettings.ownerPhone || "9876543210";
    const pending = parseFloat(customer.total_pending_amount || 0).toFixed(2);
    const bills = customer.bill_numbers || customer.pending_bill_numbers || [];
    let billsText = bills.slice(0, 3).join(", ");
    if (bills.length > 3) billsText += ` (+${bills.length - 3} more)`;

    const billLineTa = billsText ? `📋 *பில் எண்:* ${billsText}\n` : "";
    const billLineEn = billsText ? ` (Bill No: ${billsText})` : "";
    const header = millTamilName ? `${millName} (${millTamilName})` : millName;

    return `🌾 *${header}* 🌾\n\n`
        + `வணக்கம் *${customer.name || "வாடிக்கையாளர்"}* அவர்களுக்கு,\n`
        + `தங்களின் ரைஸ் மில் பில்லிங் நிலுவைத் தொகை விவரம்:\n`
        + billLineTa
        + `💰 *நிலுவைத் தொகை (Pending):* ₹${pending}\n\n`
        + `தயவுசெய்து இத்தொகையை விரைவில் செலுத்துமாறு அன்புடன் கேட்டுக்கொள்கிறோம்.\n\n`
        + `---\n`
        + `Dear *${customer.name || "Customer"}*,\n`
        + `Friendly reminder: your pending balance is *₹${pending}*${billLineEn}.\n`
        + `Kindly clear the payment at your earliest convenience.\n\n`
        + `📞 *தொடர்புக்கு / Contact:* ${millPhone}\n`
        + `🙏 *நன்றி / Thank You!*`;
}

function generateCustomerWhatsAppUrl(customer) {
    if (!customer.phone) return "#";
    let phone = String(customer.phone).trim().replace(/[^0-9]/g, "");
    if (phone.length === 10) {
        phone = "91" + phone;
    } else if (phone.length === 11 && phone.startsWith("0")) {
        phone = "91" + phone.slice(1);
    }
    const message = buildCustomerWhatsAppMessage(customer);
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
window.generateCustomerWhatsAppUrl = generateCustomerWhatsAppUrl;

function sendCustomerWhatsAppReminder(customerId) {
    const customer = allCustomersData.find(c => c.id === customerId);
    if (!customer) return;

    let phone = customer.phone ? String(customer.phone).trim() : "";
    if (!phone) {
        phone = prompt(`Enter WhatsApp phone number for ${customer.name || "Customer"}:`, "");
        if (!phone) return;
        phone = phone.trim();
    }

    let cleanPhone = phone.replace(/[^0-9]/g, "");
    if (cleanPhone.length === 10) {
        cleanPhone = "91" + cleanPhone;
    } else if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
        cleanPhone = "91" + cleanPhone.slice(1);
    }

    const message = buildCustomerWhatsAppMessage(customer);
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank");
}
window.sendCustomerWhatsAppReminder = sendCustomerWhatsAppReminder;


/* =========================================================
   OPEN ADD CUSTOMER MODAL
   ========================================================= */

function openAddCustomerModal() {
    editingCustomerId = null;

    const modalTitle = document.getElementById("customerModalTitle");
    if (modalTitle) {
        modalTitle.textContent = "Add Customer to Address Book";
    }

    clearCustomerForm();

    const modalElement = document.getElementById("customerModal");
    const modal = bootstrap.Modal.getOrCreateInstance(modalElement);
    modal.show();
}


/* =========================================================
   EDIT CUSTOMER
   ========================================================= */

function editCustomer(id) {
    const customer = allCustomersData.find(c => c.id === id);
    if (!customer) return;

    editingCustomerId = id;

    const modalTitle = document.getElementById("customerModalTitle");
    if (modalTitle) {
        modalTitle.textContent = "Edit Customer Details";
    }

    document.getElementById("customerName").value = customer.name || "";
    document.getElementById("customerPhone").value = customer.phone || "";
    document.getElementById("customerAddress").value = customer.address || "";

    const modalElement = document.getElementById("customerModal");
    const modal = bootstrap.Modal.getOrCreateInstance(modalElement);
    modal.show();
}
window.editCustomer = editCustomer;

async function openCustomerPayment(customerId) {
    const customer = allCustomersData.find(c => c.id === customerId);
    if (!customer) return;

    payingCustomer = customer;
    const select = document.getElementById("paymentBillSelect");
    const amountInput = document.getElementById("customerPaymentAmount");
    const name = document.getElementById("paymentCustomerName");
    const pending = document.getElementById("paymentCustomerPending");
    const error = document.getElementById("customerPaymentError");
    if (error) error.textContent = "";
    name.textContent = customer.name || "Customer";
    pending.textContent = `Total pending: ₹${Number(customer.total_pending_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    select.innerHTML = `<option value="">Loading pending bills…</option>`;
    amountInput.value = "";
    amountInput.max = "";

    bootstrap.Modal.getOrCreateInstance(document.getElementById("customerPaymentModal")).show();
    try {
        const response = await fetch(`${API_URL}/${customerId}/bills`);
        if (!response.ok) throw new Error("Unable to load this customer's bills.");
        const bills = await response.json();
        pendingCustomerBills = bills.filter(bill => Number(bill.pending_amount) > 0.01);
        if (!pendingCustomerBills.length) {
            select.innerHTML = `<option value="">No pending bills</option>`;
            const details = document.getElementById("paymentBillDetails");
            if (details) { details.hidden = true; details.innerHTML = ""; }
            if (error) error.textContent = "No pending bills were found for this customer.";
            return;
        }
        select.innerHTML = pendingCustomerBills.map(bill => {
            const balance = Number(bill.pending_amount);
            return `<option value="${bill.id}">${escapeHTML(bill.bill_number)} — Pending ₹${balance.toFixed(2)}</option>`;
        }).join("");
        updateCustomerPaymentAmount();
    } catch (err) {
        select.innerHTML = `<option value="">Could not load bills</option>`;
        if (error) error.textContent = err.message;
    }
}
window.openCustomerPayment = openCustomerPayment;

function updateCustomerPaymentAmount() {
    const bill = pendingCustomerBills.find(item => String(item.id) === document.getElementById("paymentBillSelect").value);
    const amount = document.getElementById("customerPaymentAmount");
    renderCustomerPaymentBillDetails(bill);
    if (!bill || !amount) return;
    amount.max = Number(bill.pending_amount).toFixed(2);
    amount.value = Number(bill.pending_amount).toFixed(2);
}

function renderCustomerPaymentBillDetails(bill) {
    const container = document.getElementById("paymentBillDetails");
    if (!container) return;
    if (!bill) {
        container.hidden = true;
        container.innerHTML = "";
        return;
    }

    const items = Array.isArray(bill.items) ? bill.items : [];
    const money = value => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const itemRows = items.length ? items.map(item => {
        const tamil = String(item.tamil_name || "").trim();
        const english = String(item.service_name || "").trim();
        const title = tamil && tamil !== english
            ? `${escapeHTML(tamil)}<br><small class="text-muted">${escapeHTML(english)}</small>`
            : escapeHTML(tamil || english || "—");
        const quantity = Number(item.net_qty || 0);
        const unit = item.unit || "Kg";
        return `<tr>
            <td class="text-start">${title}<small class="d-block text-muted">Gross ${Number(item.gross_qty || 0).toFixed(2)} · Ded. ${Number(item.deduction || 0).toFixed(2)}</small></td>
            <td class="text-end text-nowrap">${quantity.toFixed(2)} ${escapeHTML(unit)}</td>
            <td class="text-end text-nowrap">${money(item.rate)}</td>
            <td class="text-end text-nowrap">${money(item.amount)}</td>
        </tr>`;
    }).join("") : `<tr><td colspan="4" class="text-center text-muted py-3">This bill has no saved item details.</td></tr>`;

    const date = bill.created_at ? new Date(bill.created_at).toLocaleDateString("en-IN") : "—";
    container.hidden = false;
    container.innerHTML = `
        <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
            <strong>Bill ${escapeHTML(bill.bill_number || "—")}</strong>
            <small class="text-muted">${escapeHTML(date)}</small>
        </div>
        <div class="table-responsive">
            <table class="table table-sm align-middle mb-2">
                <thead><tr><th class="text-start">Item</th><th class="text-end">Qty</th><th class="text-end">Rate</th><th class="text-end">Amount</th></tr></thead>
                <tbody>${itemRows}</tbody>
            </table>
        </div>
        <div class="small d-flex flex-column gap-1">
            <div class="d-flex justify-content-between"><span>Bill total</span><strong>${money(bill.total_amount)}</strong></div>
            <div class="d-flex justify-content-between"><span>Paid so far</span><strong>${money(bill.paid_amount)}</strong></div>
            <div class="d-flex justify-content-between text-danger"><span>Pending</span><strong>${money(bill.pending_amount)}</strong></div>
        </div>`;
}

async function saveCustomerPayment() {
    const billId = document.getElementById("paymentBillSelect").value;
    const amount = Number(document.getElementById("customerPaymentAmount").value);
    const method = document.getElementById("customerPaymentMethod").value;
    const transactionId = document.getElementById("customerPaymentTransaction").value.trim();
    const error = document.getElementById("customerPaymentError");
    const bill = pendingCustomerBills.find(item => String(item.id) === billId);
    if (!bill) { error.textContent = "Select a pending bill."; return; }
    if (!Number.isFinite(amount) || amount <= 0) { error.textContent = "Enter a payment amount greater than zero."; return; }
    if (amount > Number(bill.pending_amount) + 0.001) { error.textContent = `Payment cannot exceed this bill's pending amount of ₹${Number(bill.pending_amount).toFixed(2)}.`; return; }

    const button = document.getElementById("saveCustomerPaymentBtn");
    button.disabled = true;
    const receiptWindow = window.open("", "_blank", "width=520,height=720");
    try {
        const response = await fetch(`http://127.0.0.1:8000/bills/${bill.id}/payments`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount, payment_method: method, transaction_id: transactionId || null, notes: `Payment received from ${payingCustomer?.name || "customer"}` })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.detail || "Payment could not be saved.");
        bootstrap.Modal.getInstance(document.getElementById("customerPaymentModal")).hide();
        document.getElementById("customerPaymentTransaction").value = "";
        await loadCustomers();
        if (receiptWindow && !receiptWindow.closed) {
            await syncCustomerReceiptMillSettings();
            printCustomerPaymentReceipt(receiptWindow, bill, result, amount, method, transactionId);
        } else {
            alert(`Payment saved for bill ${bill.bill_number}.\nPaid: ₹${amount.toFixed(2)}\nRemaining: ₹${Number(result.pending_amount).toFixed(2)}\n\nAllow pop-ups to print the payment receipt.`);
        }
    } catch (err) {
        if (receiptWindow && !receiptWindow.closed) receiptWindow.close();
        error.textContent = err.message;
    } finally {
        button.disabled = false;
    }
}

async function syncCustomerReceiptMillSettings() {
    try {
        const response = await fetch("http://127.0.0.1:8000/settings");
        if (!response.ok) return;
        const data = await response.json();
        const settings = JSON.parse(localStorage.getItem("riceMillSettings") || "{}");
        settings.millName = data.mill_name || settings.millName || "SARAVANAN RICE MILL";
        settings.millTamilName = data.mill_tamil_name || "";
        localStorage.setItem("riceMillSettings", JSON.stringify(settings));
    } catch (error) {
        console.warn("Could not sync payment receipt mill settings:", error);
    }
}

function printCustomerPaymentReceipt(receiptWindow, originalBill, updatedBill, amount, method, transactionId) {
    let millName = "SARAVANAN RICE MILL";
    try {
        millName = JSON.parse(localStorage.getItem("riceMillSettings") || "{}").millName || millName;
    } catch (error) {}
    let millTamilName = "";
    try {
        millTamilName = JSON.parse(localStorage.getItem("riceMillSettings") || "{}").millTamilName || "";
    } catch (error) {}
    const logoUrl = new URL("../image/saravanan_logo_circle.png", window.location.href).href;
    const customerName = payingCustomer?.name || updatedBill.customer_name || "Customer";
    const customerPhone = payingCustomer?.phone || updatedBill.customer_phone || "—";
    const billDate = originalBill.created_at
        ? new Date(originalBill.created_at).toLocaleString("en-IN")
        : new Date().toLocaleString("en-IN");
    const billItems = Array.isArray(originalBill.items) ? originalBill.items : [];
    const itemsMarkup = billItems.length
        ? billItems.map((item, index) => {
            const tamil = String(item.tamil_name || "").trim();
            const english = String(item.service_name || "").trim();
            const itemName = tamil && tamil !== english
                ? `${escapeHTML(english)} (${escapeHTML(tamil)})`
                : escapeHTML(tamil || english || "Item");
            const qty = Number(item.net_qty || 0);
            const unit = item.unit || "Kg";
            return `<div class="item">
                <div class="item-name">${index + 1}. ${itemName}</div>
                <div class="item-details"><span>Qty: ${qty.toFixed(2)} ${escapeHTML(unit)}</span><span>Rate: ₹${Number(item.rate || 0).toFixed(2)}</span></div>
                <div class="item-details"><span>Gross: ${Number(item.gross_qty || 0).toFixed(2)}</span><span>Ded: ${Number(item.deduction || 0).toFixed(2)}</span></div>
                <div class="item-amount"><span>Amount</span><strong>₹${Number(item.amount || 0).toFixed(2)}</strong></div>
            </div>`;
        }).join("")
        : `<div class="item">No saved item details for this bill.</div>`;
    const receiptHtml = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bill - ${escapeHTML(updatedBill.bill_number || originalBill.bill_number)}</title>
        <style>
            @page{size:58mm auto;margin:0}
            *{box-sizing:border-box}body{width:58mm;margin:0;padding:0;background:#fff;font-family:Arial,sans-serif;color:#000}.receipt{width:58mm;max-width:58mm;margin:0;padding:3mm;position:relative;overflow:hidden}.receipt-watermark{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:42mm;height:42mm;object-fit:contain;border-radius:50%;opacity:.11;pointer-events:none;z-index:0}.receipt>*:not(.receipt-watermark){position:relative;z-index:1}.shop-name{text-align:center;font-size:15px;font-weight:bold}.shop-tamil{text-align:center;font-size:11px;margin-top:3px}.divider{border-bottom:1px dashed #000;margin:8px 0}.bill-info{font-size:10px;line-height:1.6}.bill-info-row,.customer-detail,.item-details,.item-amount,.total-section,.payment-row{display:flex;justify-content:space-between;gap:4px}.bill-info-label,.customer-detail strong{font-weight:bold}.bill-info-row span:last-child,.customer-detail span{text-align:right;overflow-wrap:anywhere}.customer-info{font-size:11px}.customer-detail{padding:2px 0}.item{font-size:10px;margin-bottom:8px}.item-name{font-size:11px;font-weight:bold;margin-bottom:4px;overflow-wrap:anywhere}.item-details{font-size:10px;line-height:1.5}.item-amount{font-size:11px;font-weight:bold;margin-top:4px}.total-section{font-size:12px;font-weight:bold;margin-top:5px}.payment-row{align-items:center;width:100%;font-size:10px;font-weight:bold;margin-top:6px}.pending-row{font-size:11px}.thank-you{text-align:center;font-size:11px;font-weight:bold;margin-top:12px}.received-now{color:#15803d}@media print{html,body{width:58mm;margin:0;padding:0;background:#fff}.receipt{width:58mm;max-width:58mm;margin:0;padding:3mm}}
        </style></head><body><main class="receipt"><img class="receipt-watermark" src="${escapeHTML(logoUrl)}" alt="">
        <div class="shop-name">${escapeHTML(millName)}</div>${millTamilName.trim() ? `<div class="shop-tamil">${escapeHTML(millTamilName)}</div>` : ""}
        <div class="divider"></div>
        <div class="bill-info">
            <div class="bill-info-row"><span class="bill-info-label">Bill No</span><span>${escapeHTML(updatedBill.bill_number || originalBill.bill_number || "—")}</span></div>
            <div class="bill-info-row"><span class="bill-info-label">Date</span><span>${escapeHTML(billDate)}</span></div>
        </div>
        <div class="divider"></div>
        <div class="customer-info"><div class="customer-detail"><strong>Name</strong><span>${escapeHTML(customerName)}</span></div><div class="customer-detail"><strong>Phone</strong><span>${escapeHTML(customerPhone)}</span></div></div>
        <div class="divider"></div>
        ${itemsMarkup}
        <div class="divider"></div>
        <div class="total-section"><span>TOTAL</span><span>₹${Number(updatedBill.total_amount || 0).toFixed(2)}</span></div>
        <div class="divider"></div>
        <div class="payment-row received-now"><span>RECEIVED NOW</span><span>₹${amount.toFixed(2)}</span></div>
        <div class="payment-row"><span>PAID</span><span>₹${Number(updatedBill.paid_amount || 0).toFixed(2)}</span></div>
        <div class="payment-row pending-row"><span>PENDING</span><span>₹${Number(updatedBill.pending_amount || 0).toFixed(2)}</span></div>
        <div class="payment-row"><span>PAYMENT</span><span>${escapeHTML(method)}</span></div>
        ${transactionId ? `<div class="payment-row"><span>TRANSACTION</span><span>${escapeHTML(transactionId)}</span></div>` : ""}
        <div class="divider"></div><div class="thank-you">நன்றி மீண்டும் வருக</div></main><script>window.addEventListener('load',function(){window.focus();window.print();});</script></body></html>`;
    receiptWindow.document.open();
    receiptWindow.document.write(receiptHtml);
    receiptWindow.document.close();
}


/* =========================================================
   SAVE CUSTOMER (ADD OR UPDATE)
   ========================================================= */

async function saveCustomer() {
    const nameInput = document.getElementById("customerName");
    const phoneInput = document.getElementById("customerPhone");
    const addressInput = document.getElementById("customerAddress");

    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const address = addressInput.value.trim();

    if (!name) {
        alert("Please enter customer name.");
        nameInput.focus();
        return;
    }

    const customerData = {
        name: name,
        phone: phone || null,
        address: address || null
    };

    try {
        let response;

        if (editingCustomerId === null) {
            // Add Customer
            response = await fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(customerData)
            });
        } else {
            // Update Customer
            response = await fetch(`${API_URL}/${editingCustomerId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(customerData)
            });
        }

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || "Customer save failed");
        }

        const modalElement = document.getElementById("customerModal");
        const modal = bootstrap.Modal.getOrCreateInstance(modalElement);
        modal.hide();

        clearCustomerForm();
        editingCustomerId = null;

        await loadCustomers();

    } catch (error) {
        console.error("Customer save error:", error);
        alert(error.message);
    }
}


/* =========================================================
   DELETE CUSTOMER
   ========================================================= */

async function deleteCustomer(id) {
    const customer = allCustomersData.find(c => c.id === id);
    if (!customer) return;

    const confirmed = confirm(
        `Are you sure you want to delete customer "${customer.name || "this customer"}" from address book?`
    );

    if (!confirmed) return;

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || "Delete failed");
        }

        await loadCustomers();

    } catch (error) {
        console.error("Customer delete error:", error);
        alert(error.message);
    }
}
window.deleteCustomer = deleteCustomer;


/* =========================================================
   CLEAR FORM
   ========================================================= */

function clearCustomerForm() {
    const nameInput = document.getElementById("customerName");
    const phoneInput = document.getElementById("customerPhone");
    const addressInput = document.getElementById("customerAddress");

    if (nameInput) nameInput.value = "";
    if (phoneInput) phoneInput.value = "";
    if (addressInput) addressInput.value = "";
}


/* =========================================================
   ESCAPE HTML
   ========================================================= */

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


/* =========================================================
   PAGE INITIALIZATION
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const addButton = document.getElementById("addCustomerBtn");
    const saveButton = document.getElementById("saveCustomerBtn");
    const savePaymentButton = document.getElementById("saveCustomerPaymentBtn");
    const paymentBillSelect = document.getElementById("paymentBillSelect");

    if (addButton) {
        addButton.addEventListener("click", openAddCustomerModal);
    }

    if (saveButton) {
        saveButton.addEventListener("click", saveCustomer);
    }
    if (savePaymentButton) savePaymentButton.addEventListener("click", saveCustomerPayment);
    if (paymentBillSelect) paymentBillSelect.addEventListener("change", updateCustomerPaymentAmount);

    // Auto-focus search input if shortcut pressed
    document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
            const searchInput = document.getElementById("customerSearchInput");
            if (searchInput && document.activeElement !== searchInput) {
                e.preventDefault();
                searchInput.focus();
                searchInput.select();
            }
        }
    });

    // Restore previously active customer tab (e.g. All Customers vs Pending Balances) across reloads
    document.getElementById("tabPendingOnly")?.classList.toggle("active", currentCustomerListFilter === "pending");
    document.getElementById("tabPendingOnly")?.classList.toggle("pending-tab", currentCustomerListFilter === "pending");
    document.getElementById("tabAllCustomers")?.classList.toggle("active", currentCustomerListFilter === "all");

    loadCustomers();
});


/* =========================================================
   EXPORT CUSTOMERS TO EXCEL (.XLSX / CSV)
   ========================================================= */

function exportCustomersToExcel() {
    const list = (currentFilteredCustomersList && currentFilteredCustomersList.length > 0)
        ? currentFilteredCustomersList
        : allCustomersData;

    if (!list || list.length === 0) {
        alert("No customer records found to export.");
        return;
    }

    const millName = "SARAVANAN RICE MILL";
    const reportType = currentCustomerListFilter === "pending" ? "Pending Balances Only" : "All Customers";
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-IN");
    const timeStr = now.toLocaleTimeString("en-IN");

    // CSV format with UTF-8 BOM
    let csv = "\uFEFF"; // Byte Order Mark for Excel UTF-8 support
    csv += `"${millName} - CUSTOMER REPORT"\n`;
    csv += `"Report Type:","${reportType}"\n`;
    csv += `"Generated On:","${dateStr} ${timeStr}"\n`;
    csv += `"Total Records:","${list.length}"\n\n`;

    // Headers
    csv += `"S.No","Latest Bill No.","Customer Name","Phone Number","Address","Pending Balance (Rs.)","Total Bills"\n`;

    let totalPending = 0;
    let totalBillsCount = 0;

    list.forEach((c, idx) => {
        const sno = idx + 1;
        const billNo = (c.bill_numbers && c.bill_numbers.length > 0) ? c.bill_numbers[0] : (c.latest_bill_number || "—");
        const name = (c.name || "—").replace(/"/g, '""');
        const phone = (c.phone || "—").replace(/"/g, '""');
        const address = (c.address || "—").replace(/"/g, '""');
        const pending = parseFloat(c.total_pending_amount || 0);
        totalPending += pending;
        const billsCount = c.total_bills_count || (c.bill_numbers ? c.bill_numbers.length : 0);
        totalBillsCount += billsCount;

        csv += `"${sno}","${billNo}","${name}","${phone}","${address}","${pending.toFixed(2)}","${billsCount}"\n`;
    });

    // Summary row
    csv += `\n"TOTAL","","","","","${totalPending.toFixed(2)}","${totalBillsCount}"\n`;

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const filenameFilter = currentCustomerListFilter === "pending" ? "pending_balances" : "all_customers";
    a.href = url;
    a.download = `saravanan_rice_mill_${filenameFilter}_${now.toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
window.exportCustomersToExcel = exportCustomersToExcel;


/* =========================================================
   PRINT / EXPORT CUSTOMERS TO PDF
   ========================================================= */

function exportCustomersToPDF() {
    const list = (currentFilteredCustomersList && currentFilteredCustomersList.length > 0)
        ? currentFilteredCustomersList
        : allCustomersData;

    if (!list || list.length === 0) {
        alert("No customer records found to print.");
        return;
    }

    let millSettings = {};
    try {
        millSettings = JSON.parse(localStorage.getItem("riceMillSettings") || "{}");
    } catch (e) {}

    const millName = millSettings.millName || "SARAVANAN RICE MILL";
    const millTamilName = millSettings.millTamilName || "சரவணன் ரைஸ் மில்";
    const millPhone = millSettings.ownerPhone || "9876543210";
    const millAddress = millSettings.address || "Main Road, Ariyalur, Tamil Nadu";
    const reportFilterName = currentCustomerListFilter === "pending"
        ? "Pending Balances Report / கடன் பாக்கி அறிக்கை"
        : "All Customers Address Book / வாடிக்கையாளர் பட்டியல்";

    const now = new Date();
    const dateStr = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

    let totalPending = 0;
    let pendingCustomersCount = 0;
    list.forEach(c => {
        const p = parseFloat(c.total_pending_amount || 0);
        totalPending += p;
        if (p > 0.01) pendingCustomersCount++;
    });

    let rowsHtml = "";
    list.forEach((c, idx) => {
        const billNo = (c.bill_numbers && c.bill_numbers.length > 0) ? c.bill_numbers[0] : (c.latest_bill_number || "—");
        const pending = parseFloat(c.total_pending_amount || 0);
        const pendingFormatted = pending.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const pendingClass = pending > 0.01 ? "text-danger fw-bold" : "text-success";
        const billsCount = c.total_bills_count || (c.bill_numbers ? c.bill_numbers.length : 0);

        rowsHtml += `
            <tr>
                <td style="text-align: center; font-weight: bold; color: #475569;">${idx + 1}</td>
                <td style="text-align: center; font-family: monospace; font-weight: bold; color: #1e3a8a;">${escapeHTML(billNo)}</td>
                <td style="font-weight: 600;">${escapeHTML(c.name || "—")}</td>
                <td>${escapeHTML(c.phone || "—")}</td>
                <td style="color: #475569;">${escapeHTML(c.address || "—")}</td>
                <td style="text-align: center;">${billsCount}</td>
                <td style="text-align: right;" class="${pendingClass}">₹ ${pendingFormatted}</td>
            </tr>
        `;
    });

    const printWindow = window.open("", "_blank", "width=1000,height=800");
    if (!printWindow) {
        alert("Please allow popups to open the print report.");
        return;
    }

    const htmlContent = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <title>${escapeHTML(millName)} - ${escapeHTML(reportFilterName)}</title>
            <style>
                @page { size: A4 portrait; margin: 12mm 10mm; }
                * { box-sizing: border-box; }
                body {
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
                    color: #0f172a;
                    margin: 0;
                    padding: 20px;
                    font-size: 12.5px;
                    background: #ffffff;
                }
                .report-header {
                    text-align: center;
                    border-bottom: 2px solid #1e3a8a;
                    padding-bottom: 12px;
                    margin-bottom: 16px;
                }
                .mill-title {
                    font-size: 24px;
                    font-weight: 800;
                    color: #1e3a8a;
                    letter-spacing: 0.5px;
                    margin: 0;
                }
                .mill-subtitle {
                    font-size: 15px;
                    font-weight: 600;
                    color: #475569;
                    margin: 2px 0 6px;
                }
                .mill-contact {
                    font-size: 11.5px;
                    color: #64748b;
                    margin-bottom: 8px;
                }
                .report-badge {
                    display: inline-block;
                    background: #f1f5f9;
                    color: #0f172a;
                    font-weight: 700;
                    font-size: 13px;
                    padding: 4px 14px;
                    border-radius: 20px;
                    border: 1px solid #cbd5e1;
                    text-transform: uppercase;
                }
                .summary-grid {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 12px;
                    margin-bottom: 16px;
                }
                .summary-card {
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    padding: 10px 14px;
                    background: #f8fafc;
                }
                .summary-card.danger {
                    background: #fff1f2;
                    border-color: #fecdd3;
                }
                .summary-card.primary {
                    background: #eff6ff;
                    border-color: #bfdbfe;
                }
                .summary-title {
                    font-size: 10.5px;
                    text-transform: uppercase;
                    font-weight: 700;
                    color: #64748b;
                }
                .summary-card.danger .summary-title { color: #e11d48; }
                .summary-card.primary .summary-title { color: #2563eb; }
                .summary-value {
                    font-size: 18px;
                    font-weight: 800;
                    margin-top: 4px;
                    color: #0f172a;
                }
                .summary-card.danger .summary-value { color: #dc2626; }
                .summary-card.primary .summary-value { color: #1d4ed8; }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 8px;
                }
                th {
                    background: #1e3a8a;
                    color: #ffffff;
                    padding: 8px 6px;
                    font-size: 11.5px;
                    font-weight: 700;
                    border: 1px solid #1e3a8a;
                }
                td {
                    padding: 6px 8px;
                    border: 1px solid #cbd5e1;
                    font-size: 11.5px;
                }
                tr:nth-child(even) td {
                    background: #f8fafc;
                }
                .total-tr td {
                    background: #e2e8f0 !important;
                    font-weight: 800;
                    border-top: 2px solid #0f172a;
                }
                .text-danger { color: #dc2626; }
                .text-success { color: #16a34a; font-weight: 600; }
                .fw-bold { font-weight: 700; }
                .footer {
                    margin-top: 24px;
                    text-align: center;
                    font-size: 11px;
                    color: #94a3b8;
                    border-top: 1px solid #e2e8f0;
                    padding-top: 8px;
                }
                .no-print-bar {
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                    margin-bottom: 14px;
                }
                .print-btn {
                    background: #1e3a8a;
                    color: #ffffff;
                    border: none;
                    padding: 8px 18px;
                    font-size: 13px;
                    font-weight: 600;
                    border-radius: 6px;
                    cursor: pointer;
                }
                .close-btn {
                    background: #e2e8f0;
                    color: #0f172a;
                    border: none;
                    padding: 8px 14px;
                    font-size: 13px;
                    font-weight: 600;
                    border-radius: 6px;
                    cursor: pointer;
                }
                @media print {
                    .no-print-bar { display: none !important; }
                    body { padding: 0; }
                }
            </style>
        </head>
        <body>
            <div class="no-print-bar">
                <button class="print-btn" onclick="window.print()">🖨️ Print / Save PDF</button>
                <button class="close-btn" onclick="window.close()">✕ Close</button>
            </div>

            <div class="report-header">
                <h1 class="mill-title">${escapeHTML(millName)}</h1>
                ${millTamilName ? `<div class="mill-subtitle">${escapeHTML(millTamilName)}</div>` : ""}
                <div class="mill-contact">📍 ${escapeHTML(millAddress)} &nbsp;|&nbsp; 📞 ${escapeHTML(millPhone)}</div>
                <div class="report-badge">${escapeHTML(reportFilterName)}</div>
                <div style="margin-top: 6px; font-size: 11px; color: #64748b;">Printed on: ${dateStr} at ${timeStr}</div>
            </div>

            <div class="summary-grid">
                <div class="summary-card danger">
                    <div class="summary-title">Total Pending Balance</div>
                    <div class="summary-value">₹ ${totalPending.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>
                <div class="summary-card">
                    <div class="summary-title">Customers with Pending</div>
                    <div class="summary-value">${pendingCustomersCount}</div>
                </div>
                <div class="summary-card primary">
                    <div class="summary-title">Total Listed Records</div>
                    <div class="summary-value">${list.length}</div>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th style="width: 40px; text-align: center;">#</th>
                        <th style="width: 95px; text-align: center;">Bill No.</th>
                        <th style="min-width: 140px; text-align: left;">Customer Name</th>
                        <th style="width: 110px; text-align: left;">Phone</th>
                        <th style="text-align: left;">Address</th>
                        <th style="width: 60px; text-align: center;">Bills</th>
                        <th style="width: 120px; text-align: right;">Pending (₹)</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr class="total-tr">
                        <td colspan="5" style="text-align: right; text-transform: uppercase;">Total Pending:</td>
                        <td style="text-align: center;">${list.length}</td>
                        <td style="text-align: right; color: #dc2626;">₹ ${totalPending.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                </tbody>
            </table>

            <div class="footer">
                © 2026 Saravanan Rice Mill — Automated Computer Generated Report
            </div>

            <script>
                // Auto trigger print after render
                setTimeout(() => { window.print(); }, 400);
            </script>
        </body>
        </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
}
window.exportCustomersToPDF = exportCustomersToPDF;
window.printA4CustomerReport = exportCustomersToPDF;
