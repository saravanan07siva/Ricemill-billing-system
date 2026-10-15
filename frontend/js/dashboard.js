
"use strict";

const BILL_KEY = "riceMillBills";
const STOCK_KEY = "riceMillStock";

/* =========================================================
   GET BILLS
   ========================================================= */

function getBills() {
    try {
        const data = localStorage.getItem(BILL_KEY);

        if (!data) {
            return [];
        }

        const bills = JSON.parse(data);

        return Array.isArray(bills) ? bills : [];

    } catch (error) {
        console.error("Bill data error:", error);
        return [];
    }
}


/* =========================================================
   GET STOCK
   ========================================================= */

function getStock() {
    try {
        const data = localStorage.getItem(STOCK_KEY);

        if (!data) {
            return [];
        }

        const stock = JSON.parse(data);

        return Array.isArray(stock) ? stock : [];

    } catch (error) {
        console.error("Stock data error:", error);
        return [];
    }
}


/* =========================================================
   GET BILL DATE
   ========================================================= */

function getBillDate(bill) {

    const value =
        bill.date ||
        bill.createdAt ||
        bill.billDate;

    if (!value) {
        return null;
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) {
        return null;
    }

    return date;
}


/* =========================================================
   GET BILL TOTAL
   ========================================================= */

function getBillTotal(bill) {

    if (bill.totalAmount !== undefined) {
        return Number(bill.totalAmount) || 0;
    }

    if (bill.total !== undefined) {
        return Number(bill.total) || 0;
    }

    if (Array.isArray(bill.items)) {

        return bill.items.reduce(function(total, item) {

            return total + (Number(item.amount) || 0);

        }, 0);
    }

    return 0;
}


/* =========================================================
   LOCAL DATE
   ========================================================= */

function getLocalDateString(date) {

    const year = date.getFullYear();

    const month =
        String(date.getMonth() + 1).padStart(2, "0");

    const day =
        String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


const DASHBOARD_API = "http://127.0.0.1:8000/dashboard";
const STOCK_API = "http://127.0.0.1:8000/stock";

async function updateDashboardSummary() {
    try {
        const response = await fetch(`${DASHBOARD_API}/summary`);
        if (response.ok) {
            const data = await response.json();
            const billsElement = document.getElementById("todayBills");
            const salesElement = document.getElementById("todaySales");
            const amountElement = document.getElementById("todayAmount");

            if (billsElement) billsElement.textContent = data.today_bills;
            if (salesElement) salesElement.textContent = "₹" + Number(data.today_sales).toFixed(2);
            if (amountElement) amountElement.textContent = "₹" + Number(data.today_paid || data.today_sales).toFixed(2);
            return;
        }
    } catch (err) {
        console.warn("Backend dashboard fetch failed, falling back to local:", err);
    }

    // LocalStorage Fallback
    const bills = getBills();
    const today = getLocalDateString(new Date());
    let todayBills = 0;
    let todaySales = 0;

    bills.forEach(function(bill) {
        const billDate = getBillDate(bill);
        if (!billDate) return;
        if (getLocalDateString(billDate) === today) {
            todayBills++;
            todaySales += getBillTotal(bill);
        }
    });

    const billsElement = document.getElementById("todayBills");
    const salesElement = document.getElementById("todaySales");
    const amountElement = document.getElementById("todayAmount");

    if (billsElement) billsElement.textContent = todayBills;
    if (salesElement) salesElement.textContent = "₹" + todaySales.toFixed(2);
    if (amountElement) amountElement.textContent = "₹" + todaySales.toFixed(2);
}


/* =========================================================
   PAGE LOAD
   ========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    function() {

        updateDashboardSummary();

    }
);


/* =========================================================
   WHEN USER RETURNS TO DASHBOARD
   ========================================================= */

window.addEventListener(
    "focus",
    function() {

        updateDashboardSummary();

    }
);


/* =========================================================
   LOCAL STORAGE CHANGE
   ========================================================= */

window.addEventListener(
    "storage",
    function(event) {

        if (event.key === BILL_KEY) {

            updateDashboardSummary();

        }

    }
);

