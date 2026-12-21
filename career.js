// Draw the career timeline once as it enters the desktop viewport.
(() => {
    const timeline = document.querySelector('.career-journey');
    if (!timeline || !('IntersectionObserver' in window)) return;
    if (!window.matchMedia('(min-width: 992px) and (prefers-reduced-motion: no-preference)').matches) return;

    const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
            timeline.classList.add('is-animating');
            observer.disconnect();
        }
    }, { threshold: 0.15 });
    observer.observe(timeline);
})();
