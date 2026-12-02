// ==========================================
// SARAVANAN RICE MILL
// BILL PREVIEW & PRINT
// ==========================================

"use strict";

function getMillNameForReceipt() {
    try {
        const settings = JSON.parse(localStorage.getItem("riceMillSettings") || "{}");
        return settings.millName || "SARAVANAN RICE MILL";
    } catch (error) {
        return "SARAVANAN RICE MILL";
    }
}

function getReceiptAuthHeaders() {
    const token = sessionStorage.getItem("riceMillToken");
    return token ? { Authorization: `Bearer ${token}` } : {};
}

function receiptApiUrl(path) {
    const base = (typeof window.getRiceMillApiBase === "function"
        ? window.getRiceMillApiBase()
        : (window.RICE_MILL_API_URL || window.location.origin)
    ).replace(/\/$/, "");
    return `${base}${path}`;
}

async function syncReceiptMillSettings() {
    try {
        const response = await fetch(receiptApiUrl("/settings"), {
            headers: getReceiptAuthHeaders()
        });
        if (!response.ok) return;

        const data = await response.json();
        const settings = JSON.parse(localStorage.getItem("riceMillSettings") || "{}");
        settings.millName = data.mill_name || settings.millName || "SARAVANAN RICE MILL";
        settings.millTamilName = data.mill_tamil_name || "";
        localStorage.setItem("riceMillSettings", JSON.stringify(settings));
    } catch (error) {
        console.warn("Could not sync receipt mill settings:", error);
    }
}

async function loadAndRenderBill() {
    await syncReceiptMillSettings();
    let bill = null;

    // 1. Check URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const billNumberParam = urlParams.get("billNumber");
    const billIdParam = urlParams.get("id");

    if (billNumberParam) {
        try {
            const res = await fetch(receiptApiUrl(`/bills/number/${encodeURIComponent(billNumberParam)}`), {
                headers: getReceiptAuthHeaders()
            });
            if (res.ok) {
                const data = await res.json();
                bill = formatApiBill(data);
            }
        } catch (e) {
            console.warn("Backend bill fetch by number error:", e);
        }

        if (!bill) {
            // Check local bill history
            try {
                const allBills = JSON.parse(localStorage.getItem("riceMillBills") || "[]");
                bill = allBills.find(b => (b.billNumber || b.bill_number) === billNumberParam);
            } catch (e) {}
        }
    } else if (billIdParam) {
        try {
            const res = await fetch(receiptApiUrl(`/bills/${encodeURIComponent(billIdParam)}`), {
                headers: getReceiptAuthHeaders()
            });
            if (res.ok) {
                const data = await res.json();
                bill = formatApiBill(data);
            }
        } catch (e) {
            console.warn("Backend bill fetch by id error:", e);
        }
    }

    // 2. Fallback to currentBill in localStorage
    if (!bill) {
        try {
            const saved = localStorage.getItem("currentBill");
            if (saved) {
                bill = JSON.parse(saved);
            }
        } catch (e) {
            console.error("Local storage read error:", e);
        }
    }

    if (!bill) {
        alert("No bill data found.");
        window.location.href = "bill-history.html";
        return;
    }

    renderBillUI(bill);
}

function formatApiBill(data) {
    return {
        id: data.id,
        billNumber: data.bill_number,
        date: data.created_at,
        customer: {
            name: data.customer_name || "-",
            phone: data.customer_phone || "-",
            address: data.customer_address || "-"
        },
        items: (data.items || []).map(item => ({
            serviceName: item.service_name || item.name || "(No Name)",
            serviceTamil: item.tamil_name || item.serviceTamil || item.service_name || "",
            grossQty: item.gross_qty || item.grossQty || 0,
            deduction: item.deduction || 0,
            netQty: item.net_qty || item.netQty || 0,
            rate: item.rate || 0,
            amount: item.amount || 0,
            unit: "Kg"
        })),
        total: data.total_amount || 0,
        paidAmount: data.paid_amount || 0,
        pendingAmount: data.pending_amount || 0,
        paymentMethod: data.payment_method || "Cash",
        transactionId: data.transaction_id || ""
    };
}

let currentLoadedBill = null;

function renderBillUI(bill) {
    currentLoadedBill = bill;
    const shopNameEl = document.getElementById("shopName");
    if (shopNameEl) shopNameEl.textContent = getMillNameForReceipt();
    const shopTamilEl = document.getElementById("shopTamilName");
    if (shopTamilEl) {
        let millTamilName = "";
        try {
            millTamilName = JSON.parse(localStorage.getItem("riceMillSettings") || "{}").millTamilName || "";
        } catch (error) {}
        shopTamilEl.textContent = millTamilName;
        shopTamilEl.hidden = !millTamilName.trim();
    }

    // Bill Number
    const bNumEl = document.getElementById("billNumber");
    if (bNumEl) bNumEl.textContent = bill.billNumber || bill.bill_number || "-";

    // Date
    const bDateEl = document.getElementById("billDate");
    if (bDateEl) {
        const d = bill.date || bill.created_at ? new Date(bill.date || bill.created_at) : new Date();
        bDateEl.textContent = d.toLocaleString("en-IN");
    }

    // Customer
    const cust = bill.customer || {};
    const nameEl = document.getElementById("customerName");
    if (nameEl) nameEl.textContent = cust.name || bill.customerName || bill.customer_name || "-";

    const phoneEl = document.getElementById("customerPhone");
    if (phoneEl) phoneEl.textContent = cust.phone || bill.customerPhone || bill.customer_phone || "-";

    const addrEl = document.getElementById("customerAddress");
    if (addrEl) addrEl.textContent = cust.address || bill.customerAddress || bill.customer_address || "-";

    // Items
    const billItemsEl = document.getElementById("billItems");
    if (billItemsEl) {
        billItemsEl.innerHTML = "";
        const items = bill.items || [];

        items.forEach((item, index) => {
            const itemDiv = document.createElement("div");
            itemDiv.className = "item";

            const nameDiv = document.createElement("div");
            const tamilName = String(item.serviceTamil || item.tamil_name || "").trim();
            const englishName = String(item.serviceName || item.name || "").trim();
            const primaryName = tamilName || englishName || "(No Name)";
            const alternateName = englishName &&
                primaryName.toLocaleLowerCase() !== englishName.toLocaleLowerCase()
                ? englishName
                : "";
            const itemTitle = document.createElement("strong");
            itemTitle.textContent = `${index + 1}. ${primaryName}`;
            nameDiv.appendChild(itemTitle);

            if (alternateName) {
                const translatedName = document.createElement("span");
                translatedName.textContent = alternateName;
                nameDiv.appendChild(translatedName);
            }
            itemDiv.appendChild(nameDiv);

            const detailsDiv = document.createElement("div");
            detailsDiv.className = "item-details";
            detailsDiv.innerHTML = `
                <span>
                    Qty: ${Number(item.netQty || item.net_qty || 0).toFixed(2)} ${item.unit || "Kg"}
                </span>
                <span>
                    Rate: ₹${Number(item.rate || 0).toFixed(2)}
                </span>
            `;
            itemDiv.appendChild(detailsDiv);

            const grossDiv = document.createElement("div");
            grossDiv.className = "item-details";
            grossDiv.innerHTML = `
                <span>
                    Gross: ${Number(item.grossQty || item.gross_qty || 0).toFixed(2)}
                </span>
                <span>
                    Ded: ${Number(item.deduction || 0).toFixed(2)}
                </span>
            `;
            itemDiv.appendChild(grossDiv);

            const amountDiv = document.createElement("div");
            amountDiv.className = "item-amount";
            amountDiv.innerHTML = `
                <span>Amount</span>
                <strong>₹${Number(item.amount || 0).toFixed(2)}</strong>
            `;
            itemDiv.appendChild(amountDiv);

            billItemsEl.appendChild(itemDiv);
        });
    }

    // Amounts
    const total = Number(bill.total || bill.total_amount || 0);
    const paid = Number(bill.paidAmount || bill.paid_amount || 0);
    const pending = Math.max(0, total - paid);

    const totalEl = document.getElementById("billTotal");
    if (totalEl) totalEl.textContent = "₹" + total.toFixed(2);

    const paidEl = document.getElementById("billPaid");
    if (paidEl) paidEl.textContent = "₹" + paid.toFixed(2);

    const pendingEl = document.getElementById("billPending");
    if (pendingEl) pendingEl.textContent = "₹" + pending.toFixed(2);

    // Payment Method & Txn ID
    const payMethodEl = document.getElementById("billPaymentMethod");
    if (payMethodEl) payMethodEl.textContent = bill.paymentMethod || bill.payment_method || "Cash";

    const txnRow = document.getElementById("transactionRow");
    const txnIdEl = document.getElementById("billTransactionId");
    const txnId = bill.transactionId || bill.transaction_id;
    if (txnRow && txnIdEl) {
        if (txnId) {
            txnRow.style.display = "flex";
            txnIdEl.textContent = txnId;
        } else {
            txnRow.style.display = "none";
        }
    }

    // Auto-trigger Print dialog
    setTimeout(() => {
        window.print();
    }, 700);
}

function printBill() {
    window.print();
}

function shareBillViaWhatsApp() {
    if (!currentLoadedBill) {
        alert("Bill details not loaded yet.");
        return;
    }

    const bill = currentLoadedBill;
    let customerPhone = (bill.customer && bill.customer.phone) || bill.customer_phone || "";
    if (!customerPhone) {
        customerPhone = prompt(`Enter customer WhatsApp phone number:`, "");
        if (!customerPhone) return;
        customerPhone = customerPhone.trim();
    }

    let cleanPhone = customerPhone.replace(/[^0-9]/g, "");
    if (cleanPhone.length === 10) {
        cleanPhone = "91" + cleanPhone;
    } else if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
        cleanPhone = "91" + cleanPhone.slice(1);
    }

    let millSettings = {};
    try {
        millSettings = JSON.parse(localStorage.getItem("riceMillSettings") || "{}");
    } catch (e) {}

    const millName = millSettings.millName || "SARAVANAN RICE MILL";
    const millTamilName = millSettings.millTamilName || "சரவணன் ரைஸ் மில்";
    const millPhone = millSettings.ownerPhone || "9876543210";
    const customerName = (bill.customer && bill.customer.name) || bill.customer_name || "Customer";
    const billNo = bill.billNumber || bill.bill_number || "—";
    const billDate = bill.date ? new Date(bill.date).toLocaleDateString("en-IN") : new Date().toLocaleDateString("en-IN");
    const total = parseFloat(bill.total || bill.total_amount || 0).toFixed(2);
    const paid = parseFloat(bill.paidAmount || bill.paid_amount || 0).toFixed(2);
    const pending = parseFloat(bill.pendingAmount || bill.pending_amount || 0).toFixed(2);

    const items = bill.items || [];
    let itemsText = "";
    items.forEach((it, idx) => {
        const name = it.serviceTamil || it.service_name || it.name || `Item ${idx + 1}`;
        const qty = parseFloat(it.netQty || it.grossQty || it.net_qty || 0).toFixed(1);
        const rate = parseFloat(it.rate || 0).toFixed(2);
        const amt = parseFloat(it.amount || 0).toFixed(2);
        itemsText += `   ${idx + 1}. ${name}: ${qty}Kg × ₹${rate} = ₹${amt}\n`;
    });

    const header = millTamilName ? `${millName} (${millTamilName})` : millName;

    const message = `🌾 *${header}* 🌾\n`
        + `📍 Ariyalur, Tamil Nadu | 📞 ${millPhone}\n\n`
        + `வணக்கம் *${customerName}*,\n`
        + `தங்களின் பில் ரசீது விவரம்:\n`
        + `🧾 *பில் எண்:* ${billNo}\n`
        + `📅 *தேதி:* ${billDate}\n`
        + (itemsText ? `📦 *பொருட்கள்:*\n${itemsText}` : "")
        + `--------------------------------\n`
        + `💵 *மொத்த தொகை:* ₹${total}\n`
        + `✅ *செலுத்தியது:* ₹${paid}\n`
        + (parseFloat(pending) > 0.01 ? `⏳ *நிலுவைத் தொகை:* ₹${pending}\n` : `✨ *முழுமையாக செலுத்தப்பட்டது (PAID)*\n`)
        + `--------------------------------\n`
        + `நன்றி! மீண்டும் வருக!\n`
        + `Thank you for choosing ${millName}!`;

    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank");
}
window.shareBillViaWhatsApp = shareBillViaWhatsApp;

function goBack() {
    if (document.referrer && document.referrer.includes("bill-history.html")) {
        window.location.href = "bill-history.html";
    } else {
        window.location.href = "new-bill.html";
    }
}

function setReceiptPaperSize(size) {
    const validSizes = ["58mm", "80mm", "a4"];
    if (!validSizes.includes(size)) size = "58mm";

    document.body.classList.remove("size-58mm", "size-80mm", "size-a4");
    document.body.classList.add(`size-${size}`);

    document.querySelectorAll(".paper-btn").forEach(btn => btn.classList.remove("active"));
    const targetBtnId = size === "58mm" ? "btnSize58" : (size === "80mm" ? "btnSize80" : "btnSizeA4");
    const activeBtn = document.getElementById(targetBtnId);
    if (activeBtn) activeBtn.classList.add("active");

    try {
        localStorage.setItem("preferredReceiptPaperSize", size);
    } catch (e) {}
}
window.setReceiptPaperSize = setReceiptPaperSize;

function initReceiptPaperSize() {
    try {
        const saved = localStorage.getItem("preferredReceiptPaperSize") || "58mm";
        setReceiptPaperSize(saved);
    } catch (e) {
        setReceiptPaperSize("58mm");
    }
}

window.addEventListener("DOMContentLoaded", () => {
    initReceiptPaperSize();
    loadAndRenderBill();
});
