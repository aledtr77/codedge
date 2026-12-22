import "@/scripts/components/pwa.js";
import "@/scripts/components/breadcrumb.js";
import { t } from "@/i18n/ui.js";

function markPageReady() {
  if (document.documentElement.dataset.pageReady === "true") return;

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.documentElement.dataset.pageReady = "true";
    });
  });
}

const header = document.querySelector("header"),
  menuIcon = document.querySelector(".menu-icon"),
  navMenu = document.querySelector(".nav-menu");

if (menuIcon && navMenu) {
  // Set accessibility attributes dynamically to pass Lighthouse A11y audit
  menuIcon.setAttribute("role", "button");
  menuIcon.setAttribute("tabindex", "0");
  menuIcon.setAttribute("aria-label", t("nav.menuAria"));
  menuIcon.setAttribute("aria-expanded", "false");

  menuIcon.addEventListener("click", (e) => {
    e.stopPropagation(); // Block bubbling to document click listener
    const isActive = menuIcon.classList.toggle("active");
    navMenu.classList.toggle("active");
    menuIcon.setAttribute("aria-expanded", String(isActive));

    if (isActive && header) {
      header.classList.remove("header-hidden");
    }
  });

  menuIcon.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      menuIcon.click();
    }
  });

  // The label is set here, not in the markup, so the switch has nothing to copy.
  window.addEventListener("codedge:lang-changed", () => {
    menuIcon.setAttribute("aria-label", t("nav.menuAria"));
  });

  const closeMenu = () => {
    navMenu.classList.remove("active");
    menuIcon.classList.remove("active");
    menuIcon.setAttribute("aria-expanded", "false");
  };

  document.addEventListener("click", (e) => {
    if (!navMenu.contains(e.target) && !menuIcon.contains(e.target) && navMenu.classList.contains("active")) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navMenu.classList.contains("active")) {
      closeMenu();
      menuIcon.focus();
    }
  });
}

const headings = document.querySelectorAll(".invisible-text, .resize-text");
function handleResize() {
  window.innerWidth < 860
    ? headings.forEach((e) => (e.style.display = "none"))
    : headings.forEach((e) => (e.style.display = ""));
}
window.addEventListener("resize", handleResize);
handleResize();
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", markPageReady, { once: true });
} else {
  markPageReady();
}
window.addEventListener("pageshow", markPageReady);

if (header) {
  const navbarEl = header.querySelector(".navbar");
  if (navbarEl) {
    const updateNavbarHeightVar = () => {
      const height = navbarEl.getBoundingClientRect().height;
      header.style.setProperty("--navbar-height", `${height}px`);

      const totalHeight = header.getBoundingClientRect().height;
      document.documentElement.style.setProperty("--header-height", `${totalHeight}px`);
    };
    updateNavbarHeightVar();
    // Breadcrumbs and the language suggestion can change the header after load.
    new ResizeObserver(updateNavbarHeightVar).observe(header);
    window.addEventListener("resize", updateNavbarHeightVar);
    window.addEventListener("orientationchange", updateNavbarHeightVar);
    document.addEventListener("DOMContentLoaded", updateNavbarHeightVar);
    window.addEventListener("load", updateNavbarHeightVar);
  }

  let lastScrollY = window.scrollY;
  let ticking = false;
  const tolerance = 15; // minimum scroll delta in px to trigger action

  // Track if user is touching/clicking the header to prevent hiding during taps or micro-scrolls
  let headerTouched = false;
  let touchTimeoutId = null;

  header.addEventListener("pointerdown", () => {
    headerTouched = true;
    if (touchTimeoutId) {
      clearTimeout(touchTimeoutId);
      touchTimeoutId = null;
    }
  }, { passive: true });

  const resetHeaderTouch = () => {
    if (touchTimeoutId) {
      clearTimeout(touchTimeoutId);
    }
    // Delay resetting to ensure any delayed scroll events or scroll inertia complete
    touchTimeoutId = setTimeout(() => {
      headerTouched = false;
      touchTimeoutId = null;
    }, 350);
  };

  window.addEventListener("pointerup", resetHeaderTouch, { passive: true });
  window.addEventListener("pointercancel", resetHeaderTouch, { passive: true });

  const updateHeader = () => {
    const isMobileMenuOpen = navMenu && navMenu.classList.contains("active");

    // Defensive early aborts: if menu is open or touch is active, force visibility and return
    if (isMobileMenuOpen) {
      header.classList.remove("header-hidden");
      ticking = false;
      return;
    }

    if (headerTouched) {
      ticking = false;
      return;
    }

    const currentScrollY = window.scrollY;
    const scrollDelta = currentScrollY - lastScrollY;

    const isMobile = window.innerWidth <= 768;

    if (currentScrollY <= 50) {
      header.classList.remove("header-hidden", "header-scrolled");
    } else {
      header.classList.add("header-scrolled");

      // Smart-hide is mobile-only (mirrors the 768px cutoff in navbar.css):
      // on desktop the header stays visible whatever the scroll direction.
      if (!isMobile || scrollDelta < -tolerance) {
        header.classList.remove("header-hidden");
      }
      else if (scrollDelta > tolerance) {
        header.classList.add("header-hidden");
      }
    }

    lastScrollY = currentScrollY;
    ticking = false;
  };

  const onScroll = () => {
    if (!ticking) {
      window.requestAnimationFrame(updateHeader);
      ticking = true;
    }
  };

  window.addEventListener("scroll", onScroll, { passive: true });
}

