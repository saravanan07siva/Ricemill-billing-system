(function initMobileNavigation() {
    // Mobile navigation uses the top-left Hamburger Menu (☰) drawer (#dashboardSidebar).
    const existingBottomNav = document.querySelector(".mobile-bottom-nav");
    if (existingBottomNav) {
        existingBottomNav.remove();
    }

    const sidebar = document.getElementById("dashboardSidebar");
    if (!sidebar) return;

    function closeMobileSidebar() {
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
            closeMobileSidebar();
        });
    });
})();
