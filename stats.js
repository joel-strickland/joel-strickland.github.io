// Credibility figures: count up once when the strip comes into view.
// The real figures stay in the HTML (updated by scripts/update_scholar.py) and
// are what screen readers hear; the animated copy is hidden from them.
// Skipped entirely for visitors who prefer reduced motion.

(() => {
    const strip = document.getElementById('stats-section');
    if (!strip || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const counters = [...strip.querySelectorAll('.proof-value')].map(el => {
        const match = el.textContent.trim().match(/^(\d+)(.*)$/);
        if (!match) return null;
        const target = Number(match[1]);
        const suffix = match[2];
        const real = document.createElement('span');
        real.className = 'visually-hidden';
        real.textContent = el.textContent.trim();
        const shown = document.createElement('span');
        shown.setAttribute('aria-hidden', 'true');
        shown.textContent = el.textContent.trim();
        el.replaceChildren(real, shown);
        return { shown, target, suffix };
    }).filter(Boolean);

    const duration = 1200;
    const ease = t => 1 - Math.pow(1 - t, 3);

    const run = () => {
        const start = performance.now();
        const tick = now => {
            const progress = Math.min((now - start) / duration, 1);
            for (const c of counters) {
                c.shown.textContent = `${Math.round(c.target * ease(progress))}${c.suffix}`;
            }
            if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
            observer.disconnect();
            run();
        }
    }, { threshold: 0.3 });
    observer.observe(strip);
})();
