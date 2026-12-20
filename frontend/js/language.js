// ==========================================
// SARAVANAN RICE MILL
// LANGUAGE TOGGLE (English / Tamil)
// ==========================================
//
// How it works:
//   - Every piece of static text that should be translated is
//     marked in the HTML with data-i18n="key" (for element text)
//     or data-i18n-placeholder="key" (for input placeholders).
//   - This file holds the English/Tamil dictionary and applies it.
//   - The chosen language is saved in localStorage, so it carries
//     across every page of the site.
//   - A MutationObserver re-applies translations to any new
//     elements that get added to the page later (popups, table
//     rows, etc.) as long as those elements also carry data-i18n.
//
"use strict";

const LANG_KEY = "riceMillLang";

function getRiceMillApiBase() {
    const configured = String(window.RICE_MILL_API_URL || "").replace(/\/$/, "");
    if (configured) return configured;

    const { protocol, hostname, port, origin } = window.location;
    if (protocol === "file:" || port === "5500" || port === "5501" || port === "3000" || port === "8080") {
        const apiHost = hostname || "127.0.0.1";
        return `http://${apiHost}:8000`;
    }

    return origin;
}
window.getRiceMillApiBase = getRiceMillApiBase;

// Business APIs are scoped to the signed-in account by the backend. Attach
// the current session token centrally so all existing page requests use it.
if (!window.__riceMillAuthenticatedFetch) {
    const nativeFetch = window.fetch.bind(window);
    const localApiPrefixes = [
        "http://127.0.0.1:8000",
        "http://localhost:8000",
        "https://127.0.0.1:8000",
        "https://localhost:8000"
    ];
    window.fetch = async function (input, init = {}) {
        let requestUrl = typeof input === "string" ? input : input?.url;
        if (typeof requestUrl !== "string") return nativeFetch(input, init);

        const apiBase = getRiceMillApiBase();
        let routedUrl = requestUrl;
        for (const prefix of localApiPrefixes) {
            if (requestUrl === prefix || requestUrl.startsWith(`${prefix}/`)) {
                routedUrl = apiBase + requestUrl.slice(prefix.length);
                break;
            }
        }

        const isApiRequest = routedUrl !== requestUrl
            || routedUrl.startsWith(`${apiBase}/`)
            || (routedUrl.startsWith("/") && !routedUrl.startsWith("//"));
        if (!isApiRequest) return nativeFetch(input, init);

        const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
        const token = sessionStorage.getItem("riceMillToken");
        if (
            token
            && !routedUrl.includes("/auth/login")
            && !routedUrl.includes("/auth/register")
            && !routedUrl.includes("/auth/forgot-password")
            && !routedUrl.includes("/auth/reset-password")
        ) {
            headers.set("Authorization", `Bearer ${token}`);
        }

        const routedInput = typeof input === "string" ? routedUrl : new Request(routedUrl, input);
        const response = await nativeFetch(routedInput, { ...init, headers });
        if (response.status === 401 && !location.pathname.toLowerCase().endsWith("/login.html") && !location.pathname.toLowerCase().endsWith("/index.html")) {
            sessionStorage.removeItem("riceMillToken");
            sessionStorage.removeItem("riceMillLoggedIn");
            sessionStorage.removeItem("riceMillUser");
            location.href = "login.html";
        }
        return response;
    };
    window.__riceMillAuthenticatedFetch = true;
}

document.addEventListener("click", function (event) {
    const logoutLink = event.target.closest('a[href="login.html"]');
    if (logoutLink) {
        sessionStorage.removeItem("riceMillToken");
        sessionStorage.removeItem("riceMillLoggedIn");
        sessionStorage.removeItem("riceMillUser");
    }
});


// ==========================================
// DICTIONARY
// ==========================================

const translations = {

    // ---------- Shared: navbar / sidebar / footer ----------
    "nav.dashboard": { en: "🏠 Dashboard", ta: "🏠 டாஷ்போர்டு" },
    "nav.editProfile": { en: "Edit Mill & Profile", ta: "விவரங்களைத் திருத்து" },
    "nav.backupDb": { en: "Backup Database", ta: "தரவுத்தள காப்புநகல்" },
    "nav.language": { en: "Language", ta: "மொழி" },
    "nav.logout": { en: "Logout", ta: "வெளியேறு" },
    "settings.backupTitle": { en: "Database Backup & Security", ta: "தரவுத்தள காப்புநகல் & பாதுகாப்பு" },
    "settings.backupDesc": {
        en: "Safely download an integrity-checked backup copy of your entire rice mill database (bills, customers, rates, stock) to your computer or USB drive.",
        ta: "உங்கள் அரிசி ஆலை பில்லிங், வாடிக்கையாளர்கள் மற்றும் இருப்பு தரவை கணினியில் அல்லது USB-ல் பாதுகாப்பாக பதிவிறக்கவும்."
    },
    "settings.btnDownloadDb": { en: "Download Database (.db)", ta: "தரவுத்தளத்தை பதிவிறக்கு (.db)" },
    "settings.btnDownloadZip": { en: "Download All (.zip)", ta: "அனைத்தையும் பதிவிறக்கு (.zip)" },

    "menu.title": { en: "MENU", ta: "மெனு" },
    "menu.newBill.title": { en: "New Bill", ta: "புதிய பில்" },
    "menu.newBill.sub": { en: "Create a  customer bill", ta: "புதிய பில் உருவாக்கவும்" },
    "menu.billHistory.title": { en: "Bill History", ta: "பில் வரலாறு" },
    "menu.billHistory.sub": { en: " bills and reports", ta: "முந்தைய பில்களைப் பார்க்கவும்" },
    "menu.rates.title": { en: "Rate Management", ta: "கட்டண மேலாண்மை" },
    "menu.rates.sub": { en: "Manage service rates", ta: "சேவை கட்டணங்களை நிர்வகிக்கவும்" },
    "menu.stock.title": { en: "Product", ta: "பொருட்கள்" },
    "menu.stock.sub": { en: "Manage stock products", ta: "இருப்பை நிர்வகிக்கவும்" },
    "menu.customers.title": { en: "Customers & Pending", ta: "கடன் பாக்கி" },
    "menu.customers.sub": { en: "balance reminders", ta: " பாக்கி நினைவூட்டல்" },
    "menu.labour.title": { en: "Labour Attendance", ta: "தொழிலாளர் வருகை" },
    "menu.labour.sub": { en: "Automatic IN time & records", ta: "பணியாளர் வருகை & நேரம்" },
    "menu.expenses.title": { en: "Expenses & Profit", ta: "செலவு & லாப கணக்கு" },
    "menu.expenses.sub": { en: "EB, labor & net profit", ta: "மின்சாரம், கூலி & லாபம்" },
    "menu.storageStock.title": { en: "Storage Stock", ta: "தானிய சேமிப்பு இருப்பு" },
    "menu.storageStock.sub": { en: "Paddy & raw material stock", ta: "நெல் மற்றும் மூலப்பொருள் இருப்பு" },

    // ---------- Labour Attendance Translations ----------
    "labour.pageTitle": { en: "Labour Attendance", ta: "தொழிலாளர் வருகை" },
    "labour.subtitle": { en: "Automatic device-time check-in and daily wage attendance records • Saravanan Rice Mill", ta: "தானியங்கி சாதன நேர வருகைப் பதிவு மற்றும் தினசரி கூலி கணக்கு" },
    "labour.btnAddLabour": { en: "Register New Labour", ta: "புதிய பணியாளர் பதிவு" },
    "labour.punchCardTitle": { en: "Automatic Labour Check-IN", ta: "தொழிலாளர் நேரடி வருகைப் பதிவு" },
    "labour.cardAttendanceTitle": { en: "Labour Attendance", ta: "தொழிலாளர் வருகைப் பதிவு" },
    "labour.lblSearch": { en: "Search Labour", ta: "தொழிலாளர் தேடல்" },
    "labour.searchPlaceholder": { en: "Search worker name, role, or phone...", ta: "பெயர், பணி அல்லது தொலைபேசி மூலம் தேடு..." },
    "labour.lblSelectLabour": { en: "Select Registered Labour", ta: "தொழிலாளரைத் தேர்ந்தெடுக்கவும்" },
    "labour.selectHint": { en: "Select the labour to automatically stamp their IN arrival time.", ta: "வருகை நேரத்தைப் பதிய தொழிலாளரைத் தேர்வு செய்யவும்." },
    "labour.btnInText": { en: "RECORD IN TIME", ta: "RECORD IN TIME (உள்நுழைவு)" },
    "labour.btnOutText": { en: "RECORD OUT TIME", ta: "RECORD OUT TIME (வெளியேறுதல்)" },
    "labour.metricTotalWorkers": { en: "Total Labour", ta: "மொத்த தொழிலாளர்கள்" },
    "labour.metricPresentToday": { en: "Present Today (IN)", ta: "இன்றைய வருகை (IN)" },
    "labour.metricPendingToday": { en: "Pending Check-in", ta: "வருகை தராதவர்கள்" },
    "labour.tableTitle": { en: "Today's Attendance Records", ta: "இன்றைய வருகைப் பதிவேடு" },
    "labour.btnRefresh": { en: "Refresh Records", ta: "புதுப்பி" },
    "labour.thWorker": { en: "Workers", ta: "பணியாளர்கள்" },
    "labour.thRole": { en: "Designation / Role", ta: "பணி / பிரிவு" },
    "labour.thDate": { en: "Date", ta: "தேதி" },
    "labour.thInTime": { en: "IN Time", ta: "வருகை நேரம்" },
    "labour.thOutTime": { en: "OUT Time", ta: "வெளியேறும் நேரம்" },
    "labour.thWage": { en: "Daily Wage (₹)", ta: "தினக்கூலி (₹)" },
    "labour.thStatus": { en: "Status", ta: "நிலை" },
    "labour.modalAddTitle": { en: "Register New Labour / Worker", ta: "புதிய தொழிலாளர் பதிவு" },
    "labour.lblWorkerName": { en: "Worker Name (English) *", ta: "பணியாளர் பெயர் (ஆங்கிலம்) *" },
    "labour.lblWorkerTamilName": { en: "Worker Name (Tamil)", ta: "பணியாளர் பெயர் (தமிழ்)" },
    "labour.lblWorkerRole": { en: "Role / Designation", ta: "பணி / பதவி" },
    "labour.lblWorkerPhone": { en: "Phone Number", ta: "தொலைபேசி எண்" },
    "labour.lblDailyWage": { en: "Daily Wage (₹)", ta: "தினக்கூலி (₹)" },

    "customers.pageTitle": { en: "Customer Pending Balances", ta: "வாடிக்கையாளர்  கடன் பாக்கி" },
    "customers.tagline": { en: "Manage customer contacts, view pending balances, and send WhatsApp payment reminders", ta: "வாடிக்கையாளர் தொடர்புகள், நிலுவைத் தொகையை நிர்வகித்து வாட்ஸ்அப் நினைவூட்டல் அனுப்பவும்" },
    "customers.tabPendingOnly": { en: "Pending Balance", ta: "நிலுவைத் தொகை" },
    "customers.tabAll": { en: " All Customers", ta: " அனைத்து வாடிக்கையாளர்கள்" },
    "customers.searchPlaceholder": { en: "Search by customer name, phone, or address...", ta: "வாடிக்கையாளர் பெயர், தொலைபேசி அல்லது முகவரி மூலம் தேடுங்கள்..." },
    "customers.addBtn": { en: "+ Add Customer", ta: "+ புதிய வாடிக்கையாளர்" },
    "customers.cardTotalCustomers": { en: "Total Customers", ta: "மொத்த வாடிக்கையாளர்கள்" },
    "customers.cardPendingCustomers": { en: "Customers with Pending", ta: "கடன் பாக்கி உள்ளவர்கள்" },
    "customers.cardTotalPending": { en: "Total Pending Balance", ta: "மொத்த கடன் பாக்கித் தொகை" },
    "customers.th.sno": { en: "No", ta: "எண்" },
    "customers.th.name": { en: "Customer Name", ta: "வாடிக்கையாளர் பெயர்" },
    "customers.th.phone": { en: "Phone Number", ta: "தொலைபேசி எண்" },
    "customers.th.address": { en: "Customer Address Book", ta: "வாடிக்கையாளர் முகவரி" },
    "customers.th.billNo": { en: "Bill No.", ta: "பில் எண்" },
    "customers.sortLabel": { en: "Order:", ta: "வரிசை:" },
    "customers.th.pending": { en: "Pending Balance (₹)", ta: "நிலுவைத் தொகை (₹)" },
    "customers.th.actions": { en: "Actions ", ta: "செயல் & " },
    "customers.sendWhatsapp": { en: "💬 Send WhatsApp", ta: "💬 வாட்ஸ்அப் அனுப்பு" },
    "customers.modalAddTitle": { en: "Add Customer to Address Book", ta: "புதிய வாடிக்கையாளரைச் சேர்க்கவும்" },
    "customers.btnExportExcel": { en: "Export Excel", ta: "எக்செல் பதிவிறக்கு" },
    "customers.btnExportPDF": { en: "Print / PDF", ta: "அச்சிடு / PDF" },
    "customers.modalEditTitle": { en: "Edit Customer Details", ta: "வாடிக்கையாளர் விவரங்களைத் திருத்தவும்" },
    "customers.noPendingMsg": { en: "🎉 Great! No customers currently have pending balances.", ta: "🎉 அற்புதம்! யாருக்கும் கடன் பாக்கி இல்லை." },
    "customers.noCustomersMsg": { en: "No customers found.", ta: "வாடிக்கையாளர்கள் எவரும் காணப்படவில்லை." },

    "common.tagline": { en: "Billing & Management System", ta: "பில்லிங் மற்றும் மேலாண்மை அமைப்பு" },
    "common.cancel": { en: "Cancel", ta: "ரத்து செய்" },
    "common.save": { en: "Save", ta: "சேமி" },
    "common.edit": { en: "Edit", ta: "திருத்து" },
    "common.delete": { en: "Delete", ta: "நீக்கு" },
    "common.action": { en: "Action", ta: "செயல்" },
    "common.unit": { en: "Unit", ta: "அலகு" },
    "common.rate": { en: "Rate", ta: "கட்டணம்" },
    "common.quantity": { en: "Quantity", ta: "அளவு" },

    "footer.copyright": { en: "© 2026 Saravanan Rice Mill", ta: "© 2026 சரவணன் ரைஸ் மில்" },


    // ---------- Dashboard page ----------
    "dashboard.pageTitle": { en: "Dashboard", ta: "டாஷ்போர்டு" },
    "dashboard.welcomePrefix": { en: "Welcome to", ta: "வரவேற்கிறோம்" },
    "dashboard.welcomeMsg2": {
        en: "Manage your bills, rates and stock from the left menu.",
        ta: "இடது மெனுவிலிருந்து உங்கள் பில்கள், கட்டணங்கள் மற்றும் இருப்பை நிர்வகிக்கவும்."
    },
    "dashboard.todayBills": { en: "Today's Bills", ta: "இன்றைய பில்கள்" },
    "dashboard.todaySales": { en: "Today's Sales", ta: "இன்றைய விற்பனை" },
    "dashboard.todayAmount": { en: "Today's Amount", ta: "இன்றைய தொகை" },
    "dashboard.lowStockTitle": { en: "⚠️ Low Stock Warning", ta: "⚠️ குறைந்த இருப்பு எச்சரிக்கை" },


    // ---------- Login & Sign Up page ----------
    "login.tabLogin": { en: " Login", ta: "உள்நுழைய" },
    "login.tabRegister": { en: " Register", ta: " பதிவு செய்" },    
    "login.usernameLabel": { en: "Username", ta: "பயனர்பெயர்" },
    "login.usernamePlaceholder": { en: "Enter username", ta: "பயனர்பெயரை உள்ளிடவும்" },
    "login.passwordLabel": { en: "Password", ta: "கடவுச்சொல்" },
    "login.passwordPlaceholder": { en: "Enter password", ta: "கடவுச்சொல்லை உள்ளிடவும்" },
    "login.loginBtn": { en: "Login", ta: "உள்நுழைய" },
    "login.errorMessage": { en: "Invalid username or password", ta: "பயனர்பெயர் அல்லது கடவுச்சொல் தவறு" },
    "login.newHere": { en: "New person? Register your Rice Mill here", ta: "புதிய நபரா? உங்கள் ரைஸ் மில்லை இங்கே பதிவு செய்யவும்" },
    "login.alreadyHaveAccount": { en: "Already registered? Login here", ta: "ஏற்கனவே பதிவு செய்துள்ளீர்களா? உள்நுழையவும்" },
    "login.regHeading": { en: "🌾 New Rice Mill Registration", ta: "🌾 புதிய ரைஸ் மில் பதிவு" },
    "login.regSub": { en: "Set up your Rice Mill account & billing system", ta: "உங்கள் ரைஸ் மில் கணக்கு மற்றும் பில்லிங் அமைப்பை அமைக்கவும்" },
    "login.millNameLabel": { en: "Rice Mill Name", ta: "ரைஸ் மில் பெயர்" },
    "login.millNamePlaceholder": { en: "e.g. SARAVANAN RICE MILL", ta: "உதாரணம்: சரவணன் ரைஸ் மில்" },
    "login.ownerNameLabel": { en: "First Name", ta: "முதல் பெயர்" },
    "login.ownerNamePlaceholder": { en: "e.g. Saravanan", ta: "உதாரணம்: சரவணன்" },
    "login.emailLabel": { en: "Email", ta: "மின்னஞ்சல்" },
    "login.emailPlaceholder": { en: "e.g. yourname@gmail.com", ta: "உதாரணம்: yourname@gmail.com" },
    "login.phoneLabel": { en: "Phone Number", ta: "தொலைபேசி எண்" },
    "login.phonePlaceholder": { en: "e.g. 9876543210", ta: "உதாரணம்: 9876543210" },
    "login.regUsernameLabel": { en: "Choose Username", ta: "பயனர்பெயரைத் தேர்ந்தெடுக்கவும்" },
    "login.regPasswordLabel": { en: "Choose Password", ta: "கடவுச்சொல்லைத் தேர்ந்தெடுக்கவும்" },
    "login.confirmPasswordLabel": { en: "Confirm Password", ta: "கடவுச்சொல்லை உறுதிப்படுத்தவும்" },
    "login.registerBtn": { en: "Create Account & Start", ta: "கணக்கை உருவாக்கி தொடங்குங்கள்" },
    "login.passwordMismatch": { en: "Passwords do not match!", ta: "கடவுச்சொற்கள் பொருந்தவில்லை!" },
    "login.regSuccess": { en: "Registration successful! Redirecting...", ta: "பதிவு வெற்றிகரமானது! வழிநடத்துகிறது..." },
    "login.forgotLink": { en: "Forgot Password?", ta: "கடவுச்சொல் மறந்ததா?" },
    "login.forgotDesc": { en: "Enter your registered Email ID. We will send a 6-digit password reset code to your email.", ta: "உங்கள் பதிவுசெய்யப்பட்ட மின்னஞ்சல் முகவரியை உள்ளிடவும். 6 இலக்க மீட்டமைப்பு குறியீடு அனுப்பப்படும்." },
    "login.forgotEmailLabel": { en: "Registered Email ID", ta: "பதிவுசெய்யப்பட்ட மின்னஞ்சல்" },
    "login.sendResetBtn": { en: "Send Reset Code", ta: "மீட்டமைப்பு குறியீட்டை அனுப்பு" },
    "login.haveResetCode": { en: "Already have code?", ta: "குறியீடு உள்ளதா?" },
    "login.backToLogin": { en: "← Back to Login", ta: "← உள்நுழைவுக்குத் திரும்பு" },
    "login.resetCodeLabel": { en: "6-Digit Reset Code", ta: "6 இலக்க மீட்டமைப்பு குறியீடு" },
    "login.resetCodePlaceholder": { en: "Enter 6-digit code from email", ta: "மின்னஞ்சலில் வந்த 6 இலக்க குறியீட்டை உள்ளிடவும்" },
    "login.newPasswordLabel": { en: "New Password", ta: "புதிய கடவுச்சொல்" },
    "login.newPasswordPlaceholder": { en: "Minimum 8 characters", ta: "குறைந்தது 8 எழுத்துக்கள்" },
    "login.confirmNewPasswordLabel": { en: "Confirm New Password", ta: "புதிய கடவுச்சொல்லை உறுதிப்படுத்தவும்" },
    "login.confirmNewPasswordPlaceholder": { en: "Confirm new password", ta: "புதிய கடவுச்சொல்லை மீண்டும் உள்ளிடவும்" },
    "login.resetPasswordBtn": { en: "Reset Password", ta: "கடவுச்சொல்லை மாற்று" },
    "login.resendCode": { en: "Resend Code", ta: "மீண்டும் குறியீடு அனுப்பு" },


    // ---------- Index / splash page ----------
    "index.loading": { en: "Loading...", ta: "ஏற்றுகிறது..." },


    // ---------- Rate Management page ----------
    "rates.pageTitle": { en: "Rate Management", ta: "கட்டண மேலாண்மை" },
    "rates.subtitle": { en: "Service / Item Rate Management", ta: "சேவை / பொருள் கட்டண மேலாண்மை" },
    "rates.addBtn": { en: "+ Add New Item", ta: "+ புதிய பொருளைச் சேர்" },
    "rates.th.item": { en: "Service / Item", ta: "சேவை / பொருள்" },
    "rates.th.tamil": { en: "Tamil Name", ta: "தமிழ் பெயர்" },
    "rates.modal.addTitle": { en: "Add New Item", ta: "புதிய பொருளைச் சேர்" },
    "rates.modal.editTitle": { en: "Edit Rate", ta: "கட்டணத்தைத் திருத்து" },
    "rates.modal.itemNameLabel": { en: "Service / Item Name", ta: "சேவை / பொருள் பெயர்" },
    "rates.modal.itemNamePlaceholder": { en: "Example: Rice Cleaning", ta: "உதாரணம்: அரிசி சுத்தம் செய்தல்" },
    "rates.modal.tamilNameLabel": { en: "Tamil Name", ta: "தமிழ் பெயர்" },
    "rates.modal.ratePlaceholder": { en: "Enter rate", ta: "கட்டணத்தை உள்ளிடவும்" },
    "rates.modal.saveBtn": { en: "Save Item", ta: "பொருளைச் சேமி" },
    "rates.unit.kg": { en: "Kg", ta: "கிலோ" },
    "rates.unit.bag": { en: "Bag", ta: "மூட்டை" },
    "rates.unit.piece": { en: "Piece", ta: "துண்டு" },
    "rates.unit.hour": { en: "Hour", ta: "மணி நேரம்" },
    "rates.unit.other": { en: "Other", ta: "மற்றவை" },
    "rates.notFound": { en: "No services/items found.", ta: "சேவைகள் / பொருட்கள் எதுவும் இல்லை." },


    // ---------- Product (Stock) page ----------
    "stock.pageTitle": { en: "Product", ta: "பொருட்கள்" },
    "stock.subtitle": {
        en: "Manage your rice mill products and stock",
        ta: "உங்கள் அரிசி ஆலை பொருட்கள் மற்றும் இருப்பை நிர்வகிக்கவும்"
    },
    "stock.addBtn": { en: "+ Add Product", ta: "+ பொருளைச் சேர்" },
    "stock.totalProducts": { en: "Total Products", ta: "மொத்த பொருட்கள்" },
    "stock.totalQuantity": { en: "Total Quantity", ta: "மொத்த அளவு" },
    "stock.totalValue": { en: "Total Stock Value", ta: "மொத்த இருப்பு மதிப்பு" },
    "stock.productsHeading": { en: "Stock Products", ta: "இருப்பு பொருட்கள்" },
    "stock.searchPlaceholder": { en: "Search product...", ta: "பொருளைத் தேடு..." },
    "stock.th.product": { en: "Product", ta: "பொருள்" },
    "stock.th.stockValue": { en: "Stock Value", ta: "இருப்பு மதிப்பு" },
    "stock.th.status": { en: "Status", ta: "நிலை" },
    "stock.modal.addTitle": { en: "Add Stock Product", ta: "இருப்பு பொருளைச் சேர்" },
    "stock.modal.productNameLabel": { en: "Product Name", ta: "பொருளின் பெயர்" },
    "stock.modal.productNamePlaceholder": { en: "Example: Rice Bran", ta: "உதாரணம்: அரிசி தவிடு" },
    "stock.modal.initialQtyLabel": { en: "Initial Quantity", ta: "தொடக்க அளவு" },
    "stock.modal.qtyPlaceholder": { en: "Enter quantity", ta: "அளவை உள்ளிடவும்" },
    "stock.modal.ratePerUnitLabel": { en: "Rate per Unit", ta: "ஒரு அலகுக்கான கட்டணம்" },
    "stock.modal.ratePlaceholder": { en: "Enter rate", ta: "கட்டணத்தை உள்ளிடவும்" },
    "stock.modal.minStockLabel": { en: "Minimum Stock Alert", ta: "குறைந்தபட்ச இருப்பு எச்சரிக்கை" },
    "stock.modal.minStockPlaceholder": { en: "Example: 10", ta: "உதாரணம்: 10" },
    "stock.modal.minStockHelp": {
        en: "Product will become red when quantity reaches this level.",
        ta: "அளவு இந்த அளவை அடையும்போது பொருள் சிவப்பு நிறமாக மாறும்."
    },
    "stock.modal.saveBtn": { en: "Save Product", ta: "பொருளைச் சேமி" },
    "stock.unit.litre": { en: "Litre", ta: "லிட்டர்" },
    "stock.adjust.addTitle": { en: "Add Stock", ta: "இருப்பைச் சேர்" },
    "stock.adjust.productLabel": { en: "Product", ta: "பொருள்" },
    "stock.adjust.currentStockLabel": { en: "Current Stock", ta: "தற்போதைய இருப்பு" },
    "stock.adjust.confirmBtn": { en: "Confirm", ta: "உறுதிப்படுத்து" },


    // ---------- Storage Stock (Paddy & Raw Material) page ----------
    "storage.pageTitle": { en: "🌾 Storage Stock", ta: "🌾 தானிய சேமிப்பு இருப்பு" },
    "storage.subtitle": {
        en: "Manage Paddy storage, Bags Quantity & Gross Quantity inventory",
        ta: "நெல் சேமிப்பு, மூட்டை எண்ணிக்கை மற்றும் மொத்த எடையை நிர்வகிக்கவும்"
    },
    "storage.addBtn": { en: "+ Add Storage Item", ta: "+ புதிய தானியத்தைச் சேர்" },
    "storage.totalItems": { en: "Total Storage Items", ta: "மொத்த சேமிப்பு வகைகள்" },
    "storage.totalBags": { en: "Total Bags Qty", ta: "மொத்த மூட்டைகள்" },
    "storage.totalGross": { en: "Total Gross Qty", ta: "மொத்த எடை (Gross)" },
    "storage.totalValue": { en: "Total Storage Value", ta: "மொத்த இருப்பு மதிப்பு" },
    "storage.heading": { en: "Storage & Paddy Inventory", ta: "சேமிப்பு மற்றும் நெல் இருப்பு" },
    "storage.searchPlaceholder": { en: "Search paddy variety, lot or godown...", ta: "தானிய வகை அல்லது குடோன் தேடு..." },
    "storage.th.item": { en: "Paddy / Variety", ta: "தானியம் / வகை" },
    "storage.th.bags": { en: "Bags Qty", ta: "மூட்டைகள்" },
    "storage.th.gross": { en: "Gross Qty", ta: "மொத்த எடை" },
    "storage.th.deduction": { en: "Deduction", ta: "கழிவு" },
    "storage.th.net": { en: "Net Qty", ta: "நிகர எடை" },
    "storage.th.location": { en: "Godown / Lot", ta: "குடோன் / இடம்" },
    "storage.th.value": { en: "Total Value", ta: "மதிப்பு" },
    "storage.th.status": { en: "Status", ta: "நிலை" },
    "storage.modal.addTitle": { en: "Add Storage Stock Item", ta: "புதிய தானிய இருப்பைச் சேர்" },
    "storage.modal.editTitle": { en: "Edit Storage Stock Item", ta: "தானிய இருப்பைத் திருத்து" },
    "storage.modal.nameLabel": { en: "Paddy / Item Name", ta: "தானியம் / நெல் பெயர்" },
    "storage.modal.namePlaceholder": { en: "Example: Ponni Paddy", ta: "உதாரணம்: பொன்னி நெல்" },
    "storage.modal.tamilLabel": { en: "Tamil Name", ta: "தமிழ் பெயர்" },
    "storage.modal.bagsLabel": { en: "Bags Quantity (Qty)", ta: "மூட்டை எண்ணிக்கை (Qty)" },
    "storage.modal.grossLabel": { en: "Gross Quantity (Kg)", ta: "மொத்த எடை / Gross Qty (Kg)" },
    "storage.modal.deductionLabel": { en: "Moisture / Bag Deduction (Kg)", ta: "ஈரப்பதம் / கழிவு (Kg)" },
    "storage.modal.netLabel": { en: "Net Quantity (Calculated)", ta: "நிகர எடை (Net Qty)" },
    "storage.modal.rateLabel": { en: "Rate per Unit (₹)", ta: "கட்டணம் (₹)" },
    "storage.modal.minGrossLabel": { en: "Minimum Gross Qty Alert Level (Kg)", ta: "குறைந்தபட்ச Gross Qty எச்சரிக்கை அளவு (Kg)" },
    "storage.modal.minGrossHelp": {
        en: "Alert triggers on this page when Gross Qty reaches or drops below this minimum level.",
        ta: "Gross Qty இந்த அளவை அடையும்போது அல்லது குறையும்போது இந்த பக்கத்தில் எச்சரிக்கை வரும்."
    },
    "storage.modal.locationLabel": { en: "Godown / Storage Location", ta: "குடோன் / சேமிப்பு இடம்" },
    "storage.modal.saveBtn": { en: "Save Storage Item", ta: "தானியத்தைச் சேமி" },
    "storage.adjust.stockInTitle": { en: "Stock In (Add Paddy / Bags)", ta: "இருப்பு சேர்த்தல் (Stock In)" },
    "storage.adjust.stockOutTitle": { en: "Stock Out (Milling / Issue)", ta: "இருப்பு குறைத்தல் (Stock Out)" },
    "storage.adjust.bagsLabel": { en: "Bags Quantity to Adjust", ta: "மூட்டை எண்ணிக்கை" },
    "storage.adjust.grossLabel": { en: "Gross Quantity to Adjust (Kg)", ta: "Gross எடை (Kg)" },
    "storage.status.lowGross": { en: "LOW GROSS QTY", ta: "குறைந்த Gross எடை" },
    "storage.whatsapp.sendBtn": { en: "Send WhatsApp Alert", ta: "WhatsApp எச்சரிக்கை அனுப்பு" },
    "storage.whatsapp.sentSuccess": { en: "WhatsApp message opened successfully!", ta: "WhatsApp செய்தி வெற்றிகரமாக திறக்கப்பட்டது!" },


    // ---------- New Bill page ----------
    "newbill.pageTitle": { en: "New Bill", ta: "புதிய பில்" },
    "newbill.customerCardTitle": { en: "Customer Details", ta: "வாடிக்கையாளர் விவரங்கள்" },
    "newbill.customerNamePlaceholder": { en: "Enter customer name", ta: "வாடிக்கையாளர் பெயரை உள்ளிடவும்" },
    "newbill.phonePlaceholder": { en: "Enter phone number", ta: "தொலைபேசி எண்ணை உள்ளிடவும்" },
    "newbill.addressPlaceholder": { en: "Enter address", ta: "முகவரியை உள்ளிடவும்" },
    "newbill.itemsHeading": { en: "Bill Items", ta: "பில் பொருட்கள்" },
    "newbill.qtyPlaceholder": { en: "Enter quantity", ta: "அளவை உள்ளிடவும்" },
    "newbill.deductionPlaceholder": { en: "Enter deduction", ta: "கழிவை உள்ளிடவும்" },
    "newbill.totalHeading": { en: "Bill Total", ta: "பில் மொத்தம்" },
    "newbill.paymentHeading": { en: "Payment Details", ta: "பணம் செலுத்தும் விவரங்கள்" },
    "newbill.paidPlaceholder": { en: "Enter paid amount", ta: "செலுத்திய தொகையை உள்ளிடவும்" },
    "newbill.txnIdPlaceholder": { en: "Enter transaction ID", ta: "பரிவர்த்தனை ஐடியை உள்ளிடவும்" },
    "newbill.generateBtn": { en: "Generate Bill", ta: "பில் உருவாக்கு" },
    "newbill.payment.cash": { en: "Cash", ta: "பணம்" },
    "newbill.payment.upi": { en: "UPI", ta: "UPI" },
    "newbill.payment.card": { en: "Card", ta: "கார்டு" },
    "newbill.payment.cheque": { en: "Cheque", ta: "காசோலை" },


    // ---------- Bill History page ----------
    "billhistory.pageTitle": { en: "Bill History", ta: "பில் வரலாறு" },
    "billhistory.subtitle": { en: "View bills and track your income", ta: "பில்களைப் பார்க்கவும் உங்கள் வருமானத்தைக் கண்காணிக்கவும்" },
    "billhistory.todayIncome": { en: "Today's Income", ta: "இன்றைய வருமானம்" },
    "billhistory.thisWeek": { en: "This Week", ta: "இந்த வாரம்" },
    "billhistory.thisMonth": { en: "This Month", ta: "இந்த மாதம்" },
    "billhistory.thisYear": { en: "This Year", ta: "இந்த ஆண்டு" },
    "billhistory.generateReport": { en: "Generate Income Report", ta: "வருமான அறிக்கையை உருவாக்கு" },
    "billhistory.reportHelp": {
        en: "Select Daily, Weekly, Monthly or Yearly",
        ta: "தினசரி, வாராந்திர, மாதாந்திர அல்லது ஆண்டு அறிக்கையைத் தேர்ந்தெடுக்கவும்"
    },
    "billhistory.searchPlaceholder": { en: "Search bill number or customer name", ta: "பில் எண் அல்லது வாடிக்கையாளர் பெயரைத் தேடு" },
    "billhistory.th.billNo": { en: "Bill No", ta: "பில் எண்" },
    "billhistory.th.date": { en: "Date", ta: "தேதி" },
    "billhistory.th.customer": { en: "Customer", ta: "வாடிக்கையாளர்" },
    "billhistory.th.total": { en: "Total", ta: "மொத்தம்" },
    "billhistory.th.paid": { en: "Paid", ta: "செலுத்தியது" },
    "billhistory.th.pending": { en: "Pending", ta: "நிலுவை" },
    // ---------- Added: New Bill (form labels) ----------
    "newbill.optional": { en: "", ta: "" },
    "newbill.customerName": { en: "Customer Name", ta: "வாடிக்கையாளர் பெயர்" },
    "newbill.phone": { en: "Phone Number", ta: "தொலைபேசி எண்" },
    "newbill.address": { en: "Address", ta: "முகவரி" },
    "newbill.itemsSub": { en: "Add services and quantities", ta: "பில் பொருட்கள்" },
    "newbill.addItem": { en: "+ Add Item", ta: "+ பொருளைச் சேர்" },
    "newbill.selectService": { en: "Select Service", ta: "சேவையைத் தேர்ந்தெடுக்கவும்" },
    "newbill.grossQty": { en: "Gross Qty", ta: "மொத்த அளவு" },
    "newbill.deduction": { en: "Deduction", ta: "கழிவு" },
    "newbill.netQty": { en: "Net Qty", ta: "நிகர அளவு" },
    "newbill.amount": { en: "Amount", ta: "தொகை" },
    "newbill.removeItem": { en: "Remove Item", ta: "பொருளை நீக்கு" },
    "newbill.totalSub": { en: "Total amount", ta: "மொத்த பில்" },
    "newbill.paidAmount": { en: "Paid Amount", ta: "செலுத்திய தொகை" },
    "newbill.paymentMethod": { en: "Payment Method", ta: "பணம் செலுத்தும் முறை" },
    "newbill.pendingAmount": { en: "Pending Amount", ta: "நிலுவைத் தொகை" },
    "newbill.txnRef": { en: "Transaction ID / UPI Reference", ta: "பரிவர்த்தனை ஐடி / UPI குறிப்பு" },


    // ---------- Added: Bill History ----------
    "billhistory.reportType": { en: "Report Type", ta: "அறிக்கை வகை" },
    "billhistory.daily": { en: "Daily", ta: "தினசரி" },
    "billhistory.weekly": { en: "Weekly", ta: "வாராந்திர" },
    "billhistory.monthly": { en: "Monthly", ta: "மாதாந்திர" },
    "billhistory.yearly": { en: "Yearly", ta: "ஆண்டு" },
    "billhistory.selectDate": { en: "Select Date", ta: "தேதியைத் தேர்ந்தெடுக்கவும்" },
    "billhistory.printReport": { en: "Print Report", ta: "அறிக்கையை அச்சிடு" },
    "billhistory.btnExportExcel": { en: "📊 Export Excel", ta: "📊 எக்செல் பதிவிறக்கு" },
    "billhistory.btnDayClosing": { en: "💰 Day-End Closing", ta: "💰 கணக்கு முடிவு (Cash Drawer)" },
    "billhistory.totalBills": { en: "Total Bills", ta: "மொத்த பில்கள்" },
    "billhistory.totalIncome": { en: "Total Income", ta: "மொத்த வருமானம்" },
    "billhistory.th.items": { en: "Items", ta: "பொருட்கள்" },
    "billhistory.noBillsPeriod": { en: "No bills found for the selected period.", ta: "தேர்ந்தெடுத்த காலத்திற்கு பில்கள் இல்லை." },
    "billhistory.incomeChart": { en: "Income Chart", ta: "வருமான வரைபடம்" },
    "billhistory.searchBill": { en: "Search Bill", ta: "பில்லைத் தேடு" },
    "billhistory.filterDate": { en: "Filter Date", ta: "தேதி வடிகட்டி" },
    "billhistory.clear": { en: "Clear", ta: "அழி" },
    "billhistory.noBills": { en: "No bills found.", ta: "பில்கள் எதுவும் இல்லை." },
    "billhistory.makePayment": { en: "💰 Make Payment", ta: "💰 பணம் செலுத்து" },
    "billhistory.totalAmount": { en: "Total Amount:", ta: "மொத்த தொகை:" },
    "billhistory.alreadyPaid": { en: "Already Paid:", ta: "ஏற்கனவே செலுத்தியது:" },
    "billhistory.pendingAmountColon": { en: "Pending Amount:", ta: "நிலுவைத் தொகை:" },
    "billhistory.enterPayment": { en: "Enter Payment Amount", ta: "செலுத்தும் தொகையை உள்ளிடவும்" },
    "billhistory.enterPaymentPlaceholder": { en: "Enter payment amount", ta: "செலுத்தும் தொகையை உள்ளிடவும்" },
    "billhistory.savePayment": { en: "💾 Save Payment", ta: "💾 பணத்தைச் சேமி" },
    // ---------- Added: Stock dynamic text ----------
    "stock.modal.editTitle": { en: "Edit Stock Product", ta: "இருப்பு பொருளைத் திருத்து" },
    "stock.adjust.deductTitle": { en: "Deduct Stock", ta: "இருப்பைக் குறை" },
    "stock.lowBadge": { en: "⚠ Low Stock", ta: "⚠ குறைந்த இருப்பு" },
    "stock.status.out": { en: "OUT OF STOCK", ta: "இருப்பு இல்லை" },
    "stock.status.low": { en: "LOW STOCK", ta: "குறைந்த இருப்பு" },
    "stock.status.in": { en: "IN STOCK", ta: "இருப்பு உள்ளது" },
    "stock.minimum": { en: "Minimum:", ta: "குறைந்தபட்சம்:" },
    "stock.rowAdd": { en: "+ Add", ta: "+ சேர்" },
    // ---------- Added: Dashboard stock popup ----------
    "dash.stockAlert": { en: "Stock Alert", ta: "இருப்பு எச்சரிக்கை" },
    "dash.outOfStock": { en: "Out of Stock", ta: "இருப்பு இல்லை" },
    "dash.lowStockAlert": { en: "Low Stock Alert", ta: "குறைந்த இருப்பு எச்சரிக்கை" },
    "dash.ok": { en: "OK", ta: "சரி" },
};


// ==========================================
// HELPERS
// ==========================================

function getLang() {

    return localStorage.getItem(LANG_KEY) || "en";
}


function setLang(lang) {

    localStorage.setItem(LANG_KEY, lang);

    applyLanguage();
}


function toggleLang() {

    setLang(getLang() === "en" ? "ta" : "en");
}


function translate(key) {

    const entry = translations[key];

    if (!entry) {
        return null;
    }

    return entry[getLang()] || entry.en;
}


// ==========================================
// APPLY TRANSLATIONS TO THE PAGE
// ==========================================

function applyLanguage(root) {

    const scope = root || document;

    const lang = getLang();


    document.documentElement.lang =
        (lang === "ta") ? "ta" : "en";


    // Text content

    scope.querySelectorAll("[data-i18n]").forEach(function(el) {

        const text = translate(el.getAttribute("data-i18n"));

        if (text !== null) {
            // If element has multiple children (such as an icon span 🚪 or ⚙️), only update the text span
            const lastSpan = el.querySelector("span:last-child");
            if (el.children.length > 1 && lastSpan) {
                lastSpan.textContent = text;
            } else {
                el.textContent = text;
            }
        }
    });


    // Placeholders

    scope.querySelectorAll("[data-i18n-placeholder]").forEach(function(el) {

        const text = translate(el.getAttribute("data-i18n-placeholder"));

        if (text !== null) {
            el.setAttribute("placeholder", text);
        }
    });


    // Update the toggle button(s) / badge itself
    document.querySelectorAll(".lang-toggle-btn").forEach(function(btn) {
        const badge = btn.querySelector(".lang-badge-text");
        if (badge) {
            badge.textContent = (lang === "en") ? "தமிழ்" : "English";
        } else if (!btn.querySelector("span")) {
            btn.textContent = (lang === "en") ? "தமிழ்" : "English";
        }
    });


    // Highlight the active choice on any "English | தமிழ்" style rows

    document.querySelectorAll("[data-lang-set]").forEach(function(el) {

        const isActive =
            el.getAttribute("data-lang-set") === lang;

        el.classList.toggle("fw-bold", isActive);
        el.classList.toggle("text-white", isActive);
        el.classList.toggle("text-secondary", !isActive);
    });
}


// ==========================================
// WATCH FOR DYNAMICALLY ADDED CONTENT
// (bill rows, popups, table rows added by
//  the page's own JS after this file loads)
// ==========================================

function observeDynamicContent() {

    const observer = new MutationObserver(function(mutations) {

        mutations.forEach(function(mutation) {

            mutation.addedNodes.forEach(function(node) {

                if (node.nodeType !== 1) {
                    return;
                }

                if (
                    node.hasAttribute &&
                    (node.hasAttribute("data-i18n") ||
                        node.hasAttribute("data-i18n-placeholder"))
                ) {
                    applyLanguage(node.parentNode || document);
                }

                if (node.querySelector) {

                    const hasInner =
                        node.querySelector(
                            "[data-i18n], [data-i18n-placeholder]"
                        );

                    if (hasInner) {
                        applyLanguage(node);
                    }
                }

            });

        });

    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
}


// ==========================================
// CREATE / WIRE UP THE TOGGLE BUTTON
// ==========================================

function initLanguageToggle() {

    document.querySelectorAll(".lang-toggle-btn").forEach(function(btn) {

        btn.addEventListener("click", toggleLang);
    });


    document.querySelectorAll("[data-lang-set]").forEach(function(el) {

        el.addEventListener("click", function() {

            setLang(el.getAttribute("data-lang-set"));
        });
    });
}


// ==========================================
// PAGE LOAD
// ==========================================

document.addEventListener("DOMContentLoaded", function() {

    applyLanguage();

    initLanguageToggle();

    observeDynamicContent();

    initGlobalStockAlert();
});


// ==========================================
// GLOBAL TOP-RIGHT STOCK ALERT NOTIFICATION
// (Runs on all pages seamlessly)
// ==========================================

let globalStockAlertDismissed = false;

function injectStockToastStyles() {
    if (document.getElementById("globalStockToastStyles")) return;
    const style = document.createElement("style");
    style.id = "globalStockToastStyles";
    style.textContent = `
        @keyframes toastSlideInRight {
            from {
                transform: translateX(110%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        .global-stock-toast {
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 99999;
            width: 360px;
            max-width: calc(100vw - 30px);
            background: #ffffff;
            border-radius: 12px;
            box-shadow: 0 12px 35px rgba(0, 0, 0, 0.22);
            border-left: 6px solid #dc3545;
            font-family: system-ui, -apple-system, sans-serif;
            overflow: hidden;
            animation: toastSlideInRight 0.35s cubic-bezier(0.16, 1, 0.3, 1);
            transition: opacity 0.25s ease, transform 0.25s ease;
        }
        .global-stock-toast.low-only {
            border-left-color: #ff9800;
        }
        .global-stock-toast-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 12px 14px;
            background: #fdfdfd;
            border-bottom: 1px solid #f0f0f0;
        }
        .global-stock-toast-title {
            font-size: 14px;
            font-weight: 700;
            color: #212529;
            display: flex;
            align-items: center;
            gap: 6px;
            margin: 0;
        }
        .global-stock-toast-close {
            background: transparent;
            border: none;
            font-size: 20px;
            line-height: 1;
            color: #888;
            cursor: pointer;
            padding: 0 4px;
        }
        .global-stock-toast-close:hover {
            color: #000;
        }
        .global-stock-toast-body {
            padding: 10px 14px;
            max-height: 220px;
            overflow-y: auto;
            font-size: 13px;
        }
        .global-stock-toast-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 6px 0;
            border-bottom: 1px dashed #f0f0f0;
        }
        .global-stock-toast-item:last-child {
            border-bottom: none;
        }
        .global-stock-toast-badge {
            font-size: 11px;
            font-weight: 600;
            padding: 3px 8px;
            border-radius: 6px;
            white-space: nowrap;
        }
        .global-stock-toast-badge.out {
            background: #ffebe9;
            color: #cf222e;
            border: 1px solid #ff8182;
        }
        .global-stock-toast-badge.low {
            background: #fff8c5;
            color: #9a6700;
            border: 1px solid #d4a72c;
        }
        .global-stock-toast-footer {
            padding: 8px 14px 12px;
            display: flex;
            justify-content: flex-end;
            background: #fdfdfd;
        }
        .global-stock-toast-btn {
            font-size: 12px;
            padding: 4px 12px;
            border-radius: 6px;
            text-decoration: none;
            background: #212529;
            color: #ffffff !important;
            font-weight: 500;
        }
        .global-stock-toast-btn:hover {
            background: #000000;
        }
    `;
    document.head.appendChild(style);
}

async function checkGlobalStockAlert() {
    // Only show once per browser session
    if (sessionStorage.getItem("stockAlertShown") === "true") return;

    try {
        let outOfStock = [];
        let lowStock = [];

        try {
            const res = await fetch("http://127.0.0.1:8000/stock/alerts/summary");
            if (res.ok) {
                const data = await res.json();
                outOfStock = data.out_of_stock_items || [];
                lowStock = data.low_stock_items || [];
            }
        } catch (apiErr) {
            // Fallback to localStorage
            const localData = localStorage.getItem("riceMillStock");
            if (localData) {
                const stock = JSON.parse(localData);
                if (Array.isArray(stock)) {
                    outOfStock = stock.filter(i => Number(i.quantity) <= 0);
                    lowStock = stock.filter(i => {
                        const q = Number(i.quantity) || 0;
                        const m = Number(i.minimumStock || i.minimum_stock) || 0;
                        return q > 0 && m > 0 && q <= m;
                    });
                }
            }
        }

        const totalAlerts = outOfStock.length + lowStock.length;
        const existingToast = document.getElementById("globalStockToast");

        if (totalAlerts === 0) {
            if (existingToast) existingToast.remove();
            return;
        }

        injectStockToastStyles();

        const currentLang = typeof getLang === "function" ? getLang() : (localStorage.getItem(LANG_KEY) || "en");
        const isTamil = currentLang === "ta";

        const hasOut = outOfStock.length > 0;
        const titleText = hasOut
            ? (isTamil ? "🚨 கையிருப்பு இல்லை / எச்சரிக்கை" : "🚨 Out of Stock Alert")
            : (isTamil ? "⚠️ குறைந்த கையிருப்பு எச்சரிக்கை" : "⚠️ Low Stock Alert");

        let itemsHtml = "";
        outOfStock.forEach(item => {
            const name = item.tamil_name || item.tamilName || item.name;
            const unit = item.unit || "Kg";
            const badgeText = isTamil ? `0.00 ${unit} (கையிருப்பு இல்லை)` : `0.00 ${unit} (Out of Stock)`;
            itemsHtml += `
                <div class="global-stock-toast-item">
                    <div style="font-weight:600; color:#111; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        ${name}
                    </div>
                    <span class="global-stock-toast-badge out">${badgeText}</span>
                </div>
            `;
        });

        lowStock.forEach(item => {
            const name = item.tamil_name || item.tamilName || item.name;
            const unit = item.unit || "Kg";
            const qty = Number(item.quantity || 0).toFixed(2);
            const badgeText = isTamil ? `${qty} ${unit} (குறைவு)` : `${qty} ${unit} (Low)`;
            itemsHtml += `
                <div class="global-stock-toast-item">
                    <div style="font-weight:600; color:#111; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        ${name}
                    </div>
                    <span class="global-stock-toast-badge low">${badgeText}</span>
                </div>
            `;
        });

        const manageText = isTamil ? "கையிருப்பு மேலாண்மை →" : "Manage Stock →";

        if (existingToast) {
            existingToast.className = `global-stock-toast ${!hasOut ? "low-only" : ""}`;
            const titleEl = existingToast.querySelector(".global-stock-toast-title");
            if (titleEl) titleEl.textContent = titleText;
            const bodyEl = existingToast.querySelector(".global-stock-toast-body");
            if (bodyEl) bodyEl.innerHTML = itemsHtml;
            return;
        }

        const toast = document.createElement("div");
        toast.id = "globalStockToast";
        toast.className = `global-stock-toast ${!hasOut ? "low-only" : ""}`;
        toast.innerHTML = `
            <div class="global-stock-toast-header">
                <div class="global-stock-toast-title">${titleText}</div>
                <button type="button" class="global-stock-toast-close" title="Close alert" onclick="dismissGlobalStockToast()">&times;</button>
            </div>
            <div class="global-stock-toast-body">
                ${itemsHtml}
            </div>
            <div class="global-stock-toast-footer">
                <a href="stock.html" class="global-stock-toast-btn">${manageText}</a>
            </div>
        `;

        document.body.appendChild(toast);
        // Mark as shown for this session
        sessionStorage.setItem("stockAlertShown", "true");
    } catch (e) {
        console.warn("Global stock alert check error:", e);
    }
}

function dismissGlobalStockToast() {
    sessionStorage.setItem("stockAlertShown", "true");
    const toast = document.getElementById("globalStockToast");
    if (toast) {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(110%)";
        setTimeout(() => toast.remove(), 250);
    }
}
window.dismissGlobalStockToast = dismissGlobalStockToast;

function initGlobalStockAlert() {
    checkGlobalStockAlert();

    // Check when user returns to tab if not shown yet
    window.addEventListener("focus", function() {
        if (sessionStorage.getItem("stockAlertShown") !== "true") {
            checkGlobalStockAlert();
        }
    });
}


// ==========================================
// RICE MILL PROFILE & FIRST VISIT SETUP
// ==========================================

const DEFAULT_MILL_SETTINGS = {
    millName: "Saravanan Rice Mill",
    millTamilName: "சரவணன் ரைஸ் மில்",
    ownerName: "Saravanan",
    ownerEmail: "",
    ownerPhone: ""
};

function getMillSettings() {
    try {
        const data = localStorage.getItem(getMillSettingsStorageKey())
            || localStorage.getItem("riceMillSettings");
        if (data) {
            return { ...DEFAULT_MILL_SETTINGS, ...JSON.parse(data) };
        }
    } catch (e) {}
    return { ...DEFAULT_MILL_SETTINGS };
}

function getMillSettingsStorageKey() {
    try {
        const user = JSON.parse(sessionStorage.getItem("riceMillUser") || "null");
        if (user && user.user_id != null) return `riceMillSettings:${user.user_id}`;
    } catch (e) {}
    return "riceMillSettings";
}

function storeMillSettings(settings) {
    const serialized = JSON.stringify(settings);
    // Keep the active profile available to older receipt and reminder scripts,
    // while preserving an independent cached profile for every account.
    localStorage.setItem(getMillSettingsStorageKey(), serialized);
    localStorage.setItem("riceMillSettings", serialized);
}

async function syncMillSettingsFromBackend() {
    try {
        const res = await fetch("http://127.0.0.1:8000/settings");
        if (res.ok) {
            const data = await res.json();
            const current = getMillSettings();
            current.millName = data.mill_name || current.millName || DEFAULT_MILL_SETTINGS.millName;
            current.millTamilName = data.mill_tamil_name ?? current.millTamilName ?? "";
            current.ownerName = data.owner_name || current.ownerName || "";
            current.ownerEmail = data.owner_email || current.ownerEmail || "";
            current.ownerPhone = data.mill_phone || current.ownerPhone || "";
            storeMillSettings(current);
            applyMillBranding();
        }
    } catch (e) {}
}

function applyMillBranding() {
    const settings = getMillSettings();

    // Keep the configured mill name out of page titles and navigation; it is
    // displayed on the Index and Login pages only.
    document.querySelectorAll(".nav-brand-logo, .nav-profile-img").forEach(function(el) {
        el.src = "../image/saravanan_logo.jpg";
    });

    document.querySelectorAll(".mill-display-name, .mill-name-brand").forEach(function(el) {
        el.textContent = settings.millName || DEFAULT_MILL_SETTINGS.millName;
    });
    document.querySelectorAll(".dashboard-mill-name").forEach(function(el) {
        el.textContent = settings.millName || DEFAULT_MILL_SETTINGS.millName;
    });

    // Update Profile Dropdown Info
    document.querySelectorAll(".owner-display-name").forEach(function(el) {
        el.textContent = settings.ownerName || "Owner";
    });
    document.querySelectorAll(".owner-display-email").forEach(function(el) {
        el.textContent = settings.ownerEmail || "";
    });
    document.querySelectorAll(".owner-display-phone").forEach(function(el) {
        el.textContent = settings.ownerPhone || "";
    });

}

function injectMillProfileModal() {
    if (document.getElementById("millProfileModal")) return;

    const modal = document.createElement("div");
    modal.className = "modal fade";
    modal.id = "millProfileModal";
    modal.tabIndex = -1;
    modal.setAttribute("aria-labelledby", "millProfileModalLabel");
    modal.setAttribute("aria-hidden", "true");

    modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
            <div class="modal-content border-0 shadow-lg" style="border-radius: 18px; overflow: hidden; display: flex; flex-direction: column; max-height: calc(100dvh - 1.5rem);">
                <div class="modal-header text-white" style="background: linear-gradient(135deg, #15803d, #166534); flex-shrink: 0;">
                    <div class="d-flex align-items-center gap-2">
                        <img src="../image/favicon_circle.png" width="30" height="30" class="rounded-circle">
                        <h5 class="modal-title fw-bold mb-0" id="millProfileModalLabel">🌾 Rice Mill Setup & Profile</h5>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <form id="millProfileForm" onsubmit="handleSaveMillProfile(event)" style="display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; overflow: hidden; margin: 0;">
                    <div class="modal-body p-3 p-sm-4" style="flex: 1 1 auto; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch;">
                        <p class="text-muted small mb-3">Please provide your Rice Mill and contact details to customize your billing system.</p>
                        
                        <div class="mb-3">
                            <label class="form-label fw-bold small">Rice Mill Name / ரைஸ் மில் பெயர் <span class="text-danger">*</span></label>
                            <input type="text" id="setupMillName" class="form-control" required placeholder="e.g. SARAVANAN RICE MILL">
                        </div>

                        <div class="mb-3">
                            <label class="form-label fw-bold small">Rice Mill Name in Tamil / தமிழில் ரைஸ் மில் பெயர்</label>
                            <input type="text" id="setupMillTamilName" class="form-control" placeholder="Optional Tamil name for receipts">
                        </div>

                        <div class="mb-3">
                            <label class="form-label fw-bold small">Your Name / உங்கள் பெயர் <span class="text-danger">*</span></label>
                            <input type="text" id="setupOwnerName" class="form-control" required placeholder="e.g. Saravanan">
                        </div>

                        <div class="mb-3">
                            <label class="form-label fw-bold small">Gmail / Email Address <span class="text-danger">*</span></label>
                            <input type="email" id="setupOwnerEmail" class="form-control" required placeholder="e.g. yourname@gmail.com">
                        </div>

                        <div class="mb-3">
                            <label class="form-label fw-bold small">Phone Number / தொலைபேசி எண் <span class="text-danger">*</span></label>
                            <input type="tel" id="setupOwnerPhone" class="form-control" required placeholder="e.g. 9876543210">
                        </div>

                        <!-- DATABASE BACKUP SECTION -->
                        <div class="mt-4 pt-3 border-top">
                            <label class="form-label fw-bold small text-dark d-flex align-items-center gap-1">
                                <span>💾</span>
                                <span data-i18n="settings.backupTitle">Database Backup & Security</span>
                            </label>
                            <p class="text-muted small mb-3" data-i18n="settings.backupDesc">
                                Safely download an integrity-checked backup copy of your entire rice mill database (bills, customers, rates, stock) to your computer or USB drive.
                            </p>
                            <div class="d-flex gap-2 flex-wrap">
                                <button type="button" class="btn btn-outline-primary btn-sm d-flex align-items-center gap-1 px-3 py-2 fw-semibold" onclick="triggerDatabaseBackup('db')">
                                    <span>💾</span>
                                    <span data-i18n="settings.btnDownloadDb">Download Database (.db)</span>
                                </button>
                                <button type="button" class="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1 px-3 py-2" onclick="triggerDatabaseBackup('zip')">
                                    <span>📦</span>
                                    <span data-i18n="settings.btnDownloadZip">Download All (.zip)</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer bg-light border-0 p-3" style="flex-shrink: 0;">
                        <button type="button" class="btn btn-secondary btn-sm px-3" data-bs-dismiss="modal">Cancel</button>
                        <button type="submit" class="btn btn-success btn-sm px-4 fw-bold">Save</button>
                    </div>
                </form>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
}

function openProfileModal() {
    const profileToggle = document.getElementById("navProfileDropdown");
    if (profileToggle && typeof bootstrap !== "undefined" && bootstrap.Dropdown) {
        bootstrap.Dropdown.getOrCreateInstance(profileToggle).hide();
    }
    injectMillProfileModal();
    const settings = getMillSettings();

    const nameInput = document.getElementById("setupOwnerName");
    const emailInput = document.getElementById("setupOwnerEmail");
    const phoneInput = document.getElementById("setupOwnerPhone");
    const millInput = document.getElementById("setupMillName");
    const millTamilInput = document.getElementById("setupMillTamilName");

    if (nameInput) nameInput.value = settings.ownerName || "";
    if (emailInput) emailInput.value = settings.ownerEmail || "";
    if (phoneInput) phoneInput.value = settings.ownerPhone || "";
    if (millInput) millInput.value = settings.millName || "";
    if (millTamilInput) millTamilInput.value = settings.millTamilName || "";

    if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
        const modalEl = document.getElementById("millProfileModal");
        const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modal.show();
    }
}
window.openProfileModal = openProfileModal;

function triggerDatabaseBackup(format = "db") {
    const token = sessionStorage.getItem("riceMillToken") || localStorage.getItem("riceMillToken");
    const baseUrl = getRiceMillApiBase();
    let downloadUrl = `${baseUrl}/settings/backup/download?format=${encodeURIComponent(format)}`;
    if (token) {
        downloadUrl += `&token=${encodeURIComponent(token)}`;
    }

    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}
window.triggerDatabaseBackup = triggerDatabaseBackup;

async function handleSaveMillProfile(event) {
    if (event) event.preventDefault();

    const millName = (document.getElementById("setupMillName")?.value || "").trim() || DEFAULT_MILL_SETTINGS.millName;
    const ownerName = (document.getElementById("setupOwnerName")?.value || "").trim() || "Owner";
    const ownerEmail = (document.getElementById("setupOwnerEmail")?.value || "").trim() || "";
    const ownerPhone = (document.getElementById("setupOwnerPhone")?.value || "").trim() || "";
    const millTamilName = (document.getElementById("setupMillTamilName")?.value || "").trim();

    const newSettings = {
        millName,
        millTamilName,
        ownerName,
        ownerEmail,
        ownerPhone
    };

    storeMillSettings(newSettings);
    localStorage.setItem("millSetupDone", "true");

    // Push to backend settings API
    try {
        await fetch("http://127.0.0.1:8000/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                settings: [
                    { key: "mill_name", value: millName },
                    { key: "mill_tamil_name", value: millTamilName },
                    { key: "owner_name", value: ownerName },
                    { key: "owner_email", value: ownerEmail },
                    { key: "mill_phone", value: ownerPhone }
                ]
            })
        });
    } catch (e) {
        console.warn("Backend settings update failed, saved locally:", e);
    }

    applyMillBranding();

    // Close Modal
    if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
        const modalEl = document.getElementById("millProfileModal");
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    }
}
window.handleSaveMillProfile = handleSaveMillProfile;

function checkFirstVisitSetup() {
    // Do not inject or pop up setup modal on login, registration, index, or bill preview pages
    const path = (window.location.pathname || "").toLowerCase();
    if (
        document.getElementById("loginForm") ||
        document.getElementById("registerForm") ||
        path.endsWith("login.html") ||
        path.endsWith("index.html") ||
        path.endsWith("bill-preview.html") ||
        typeof bootstrap === "undefined" ||
        !bootstrap.Modal
    ) {
        return;
    }
    injectMillProfileModal();
    const isDone = localStorage.getItem("millSetupDone");
    if (isDone !== "true") {
        // Auto open setup modal on first visit inside the app
        setTimeout(function() {
            openProfileModal();
        }, 600);
    }
}

// ==========================================
// GLOBAL TOOLTIPS INITIALIZATION
// ==========================================

function initGlobalTooltips() {
    if (typeof bootstrap !== "undefined" && bootstrap.Tooltip) {
        const tooltipElements = document.querySelectorAll('[data-bs-toggle="tooltip"], [title]');
        tooltipElements.forEach(function(el) {
            try {
                if (!el._bsTooltip && el.getAttribute("title")) {
                    el._bsTooltip = new bootstrap.Tooltip(el, {
                        boundary: "window",
                        trigger: "hover"
                    });
                }
            } catch (e) {}
        });
    }
}

// ==========================================
// SIDEBAR MENU SCROLL POSITION HANDLING
// ==========================================
function initSidebarScrollHandling() {
    const menuList = document.querySelector(".dashboard-sidebar .menu-list") || document.querySelector(".dashboard-sidebar");
    if (!menuList) return;

    // Restore saved scroll position so the menu doesn't automatically bounce to the top
    const savedPos = sessionStorage.getItem("saravanan_menu_scroll");
    if (savedPos !== null) {
        menuList.scrollTop = parseInt(savedPos, 10);
    } else {
        const activeCard = menuList.querySelector(".menu-card.active");
        if (activeCard) {
            activeCard.scrollIntoView({ block: "nearest", behavior: "auto" });
        }
    }

    // Save scroll position whenever user scrolls the menu
    menuList.addEventListener("scroll", function() {
        sessionStorage.setItem("saravanan_menu_scroll", menuList.scrollTop);
    }, { passive: true });
}

function handleOutsideProfileDropdown(event) {
    const toggle = document.getElementById("navProfileDropdown");
    if (!toggle) return;
    const menu = toggle.parentElement?.querySelector(".nav-profile-menu");
    if (!menu || !menu.classList.contains("show")) return;
    if (toggle.contains(event.target) || menu.contains(event.target)) return;

    if (typeof bootstrap !== "undefined" && bootstrap.Dropdown) {
        bootstrap.Dropdown.getOrCreateInstance(toggle).hide();
    } else {
        menu.classList.remove("show");
        toggle.classList.remove("show");
        toggle.setAttribute("aria-expanded", "false");
    }
}

// Attach to DOMContentLoaded
document.addEventListener("DOMContentLoaded", function() {
    applyMillBranding();
    syncMillSettingsFromBackend();
    checkFirstVisitSetup();
    initGlobalTooltips();
    initSidebarScrollHandling();
    document.addEventListener("click", handleOutsideProfileDropdown);
    document.addEventListener("touchstart", handleOutsideProfileDropdown, { passive: true });
});
