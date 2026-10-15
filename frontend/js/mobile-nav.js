(function addMobileBottomNavigation() {
    const items = [
        { href: "new-bill.html", icon: "🧾", label: "New Bill", position: "bill" },
        { href: "bill-history.html", icon: "📋", label: "Bill History", position: "history" },
        { href: "rates.html", icon: "💰", label: "Rates", position: "rates" },
        { href: "stock.html", icon: "📦", label: "Stock", position: "stock" },
        { href: "customers.html", icon: "👥", label: "Customers", position: "customers" }
    ];
    const currentPage = window.location.pathname.split("/").pop() || "dashboard.html";
    const nav = document.createElement("nav");

    nav.className = "mobile-bottom-nav";
    nav.setAttribute("aria-label", "Main navigation");

    items.forEach(item => {
        const link = document.createElement("a");
        link.href = item.href;
        link.classList.add(`mobile-nav-${item.position}`);
        link.title = item.label;
        link.setAttribute("aria-label", item.label);
        link.innerHTML = `<span aria-hidden="true">${item.icon}</span>`;

        if (currentPage === item.href) {
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        }

        nav.appendChild(link);
    });

    document.body.appendChild(nav);

    const pageContent = document.querySelector(".dashboard-main") || document.querySelector("main");
    const mobileNavigationVisible = window.getComputedStyle(nav).display !== "none";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (mobileNavigationVisible && pageContent && !reducedMotion) {
        pageContent.classList.add("page-transition-enter");

        nav.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", event => {
                if (link.classList.contains("active")) return;

                event.preventDefault();
                pageContent.classList.remove("page-transition-enter");
                pageContent.classList.add("page-transition-exit");
                window.setTimeout(() => window.location.assign(link.href), 160);
            });
        });
    }
})();
