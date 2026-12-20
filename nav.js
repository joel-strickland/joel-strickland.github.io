// Site-wide behaviour for joelstrickland.dev.
// The header and footer are static HTML written by scripts/build_site.py;
// this script only enhances them.

(() => {
    const toggle = document.querySelector('.nav-toggle');
    const links = document.getElementById('site-nav-links');

    if (toggle && links) {
        const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
        const setOpen = open => {
            toggle.setAttribute('aria-expanded', String(open));
            links.classList.toggle('is-open', open);
        };

        toggle.addEventListener('click', () => setOpen(!isOpen()));

        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && isOpen()) {
                setOpen(false);
                toggle.focus();
            }
        });

        document.addEventListener('click', event => {
            if (isOpen() && !event.target.closest('.main-nav')) setOpen(false);
        });

        links.addEventListener('click', event => {
            if (event.target.closest('a')) setOpen(false);
        });

        links.addEventListener('focusout', event => {
            if (isOpen() && !links.contains(event.relatedTarget) && event.relatedTarget !== toggle) {
                setOpen(false);
            }
        });

        window.matchMedia('(min-width: 720px)').addEventListener('change', event => {
            if (event.matches) setOpen(false);
        });
    }

    // The portfolio moved from the homepage to its own page.
    const onHome = location.pathname === '/' || location.pathname === '/index.html';
    if (onHome && location.hash === '#portfolio') {
        location.replace('/portfolio/');
    }
})();
