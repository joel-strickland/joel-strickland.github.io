// A repeatable chronological signal; pause outside the viewport or on request.
(() => {
    const axis = document.querySelector('.career-axis');
    const button = document.querySelector('.career-motion');
    if (!axis || !button || !('IntersectionObserver' in window)) return;
    const motion = window.matchMedia('(min-width: 992px) and (prefers-reduced-motion: no-preference)');
    let visible = false;
    let paused = false;

    const update = () => {
        const enabled = motion.matches;
        button.hidden = !enabled;
        button.textContent = paused ? 'Play animation' : 'Pause animation';
        axis.classList.toggle('has-motion', enabled);
        axis.classList.toggle('is-playing', enabled && visible && !paused && !document.hidden);
    };

    button.addEventListener('click', () => {
        paused = !paused;
        update();
    });
    const observer = new IntersectionObserver(entries => {
        visible = entries.some(entry => entry.isIntersecting);
        update();
    });
    observer.observe(axis);
    motion.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    update();
})();
