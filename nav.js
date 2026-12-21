// Site-wide behaviour for joelstrickland.dev.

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

    // A link to a specific project should show its full record.
    const revealProject = () => {
        const target = document.getElementById(location.hash.slice(1));
        if (!target?.matches('.work-card, .portfolio-entry')) return;
        const details = target.matches('details') ? target : target.querySelector('.project-details');
        if (details) details.open = true;
    };
    revealProject();
    window.addEventListener('hashchange', revealProject);

    // Briefly accent each project when it first comes into view, never hiding content.
    if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const cards = document.querySelectorAll('.work-cards > .work-card');
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                entry.target.classList.add('is-arriving');
                observer.unobserve(entry.target);
                entry.target.addEventListener('animationend', () => entry.target.classList.remove('is-arriving'), { once: true });
            }
        }, { threshold: .25 });
        for (const card of cards) observer.observe(card);
    }

    // Restore the reader’s choices when the print dialog closes.
    let openedForPrint = [];
    window.addEventListener('beforeprint', () => {
        for (const details of document.querySelectorAll('details:not([open])')) {
            details.open = true;
            openedForPrint.push(details);
        }
    });
    window.addEventListener('afterprint', () => {
        for (const details of openedForPrint) details.open = false;
        openedForPrint = [];
    });
})();
