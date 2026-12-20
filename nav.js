// Shared components for joelstrickland.dev
// Navigation and footer
// Contact info is defined in config.js
// Links are root-relative so the nav works from pages in subfolders.

(function() {
    const config = window.SITE_CONFIG;
    const isCV = /\/cv(\.html)?$/.test(window.location.pathname);
    const prefix = '/';
    
    // ============================================
    // NAVIGATION
    // ============================================
    const navHTML = `
    <nav class="main-nav" aria-label="Main navigation">
        <div class="container">
            <a href="/" class="brand">Joel Strickland</a>
            <button class="nav-toggle" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="site-nav-links">
                <span></span>
            </button>
            <div class="nav-links" id="site-nav-links">
                <a href="${prefix}#production-loop">How I work</a>
                <a href="${prefix}#writing">Writing</a>
                <a href="${prefix}#portfolio">Work</a>
                <a href="/cv.html"${isCV ? ' class="active" aria-current="page"' : ''}>CV</a>
                <a href="${prefix}#contact" class="btn-contact">Contact</a>
            </div>
        </div>
    </nav>
    <div class="nav-overlay"></div>
    `;
    
    const skipLink = document.querySelector('.skip-link');
    if (skipLink) {
        skipLink.insertAdjacentHTML('afterend', navHTML);
    } else {
        document.body.insertAdjacentHTML('afterbegin', navHTML);
    }
    
    // ============================================
    // FOOTER
    // ============================================
    const footerHTML = isCV ? `
    <footer class="text-center" style="padding: 40px 0; border-top: 1px solid var(--border);">
        <div class="container">
            <p style="margin-bottom: 8px; text-align: center;"><strong>${config.title}</strong></p>
            <p style="text-align: center;">&copy; ${new Date().getFullYear()} ${config.name}. Site code MIT; content all rights reserved.</p>
            <p style="text-align: center;">
                <a href="${config.linkedIn}" target="_blank" rel="noopener noreferrer" style="padding: 0 12px;">LinkedIn</a> |
                <a href="mailto:${config.email}" style="padding: 0 12px;">Email</a> |
                <a href="/" style="padding: 0 12px;">Home</a>
            </p>
        </div>
    </footer>
    ` : `
    <footer class="text-center">
        <div class="container">
            <p style="margin-bottom: 8px; text-align: center;"><strong>${config.title}</strong></p>
            <p style="text-align: center;">&copy; ${new Date().getFullYear()} ${config.name}. Site code MIT; content all rights reserved.</p>
            <p style="text-align: center;">
                <a href="${config.linkedIn}" target="_blank" rel="noopener noreferrer" style="padding: 0 12px;">LinkedIn</a> |
                <a href="mailto:${config.email}" style="padding: 0 12px;">Email</a> |
                <a href="/cv.html" style="padding: 0 12px;">CV</a>
            </p>
        </div>
    </footer>
    `;
    
    // Insert footer if placeholder exists
    const footerPlaceholder = document.getElementById('footer-placeholder');
    if (footerPlaceholder) {
        footerPlaceholder.outerHTML = footerHTML;
    }
    
    // ============================================
    // MOBILE NAV TOGGLE
    // ============================================
    const navToggle = document.querySelector('.nav-toggle');
    const navLinks = document.querySelector('.nav-links');
    const navOverlay = document.querySelector('.nav-overlay');
    
    function toggleNav() {
        navToggle.classList.toggle('active');
        navLinks.classList.toggle('active');
        navOverlay.classList.toggle('active');
        document.body.style.overflow = navLinks.classList.contains('active') ? 'hidden' : '';
        navToggle.setAttribute('aria-expanded', navLinks.classList.contains('active'));
    }
    
    if (navToggle) {
        navToggle.addEventListener('click', toggleNav);
    }
    
    if (navOverlay) {
        navOverlay.addEventListener('click', toggleNav);
    }

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && navLinks.classList.contains('active')) {
            toggleNav();
            navToggle.focus();
        }
    });

    window.matchMedia('(max-width: 900px)').addEventListener('change', event => {
        if (!event.matches && navLinks.classList.contains('active')) {
            toggleNav();
        }
    });
    
    // Close mobile nav when clicking a link
    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', function() {
            if (navLinks.classList.contains('active')) {
                toggleNav();
            }
        });
    });
})();
