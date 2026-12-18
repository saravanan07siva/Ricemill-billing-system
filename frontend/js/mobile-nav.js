(function initNavigationDrawer() {
    // Unified 3-line (☰) drawer navigation (#dashboardSidebar) for both laptop/desktop and mobile.
    const existingBottomNav = document.querySelector(".mobile-bottom-nav");
    if (existingBottomNav) {
        existingBottomNav.remove();
    }

    const sidebar = document.getElementById("dashboardSidebar");
    if (!sidebar) return;

    function closeSidebar() {
        if (typeof bootstrap !== "undefined" && bootstrap.Offcanvas) {
            bootstrap.Offcanvas.getOrCreateInstance(sidebar).hide();
        } else {
            sidebar.classList.remove("show");
            document.querySelectorAll(".offcanvas-backdrop").forEach(el => el.remove());
            document.body.style.overflow = "";
            document.body.style.paddingRight = "";
        }
    }

    sidebar.querySelectorAll('[data-bs-dismiss="offcanvas"], .btn-close').forEach(btn => {
        btn.addEventListener("click", function (event) {
            event.preventDefault();
            closeSidebar();
        });
    });

    function handleOutsideSidebarClick(event) {
        if (!sidebar.classList.contains("show")) return;
        if (event.target.classList && event.target.classList.contains("offcanvas-backdrop")) return;
        const trigger = event.target.closest('[data-bs-target="#dashboardSidebar"]');
        if (sidebar.contains(event.target) || trigger) return;
        closeSidebar();
    }

    document.addEventListener("click", handleOutsideSidebarClick);
    document.addEventListener("touchstart", handleOutsideSidebarClick, { passive: true });
})();
