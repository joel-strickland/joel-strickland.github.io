// The homepage follows the moving signal. In the lab, the visitor controls
// the explanation independently so faster laps never shorten reading time.
document.querySelectorAll('[data-loop]').forEach(figure => {
    const cycle = figure.querySelector('.cycle');
    const phases = [...cycle.querySelectorAll('.loop-phase')];
    const details = [...figure.querySelectorAll('.loop-detail')];
    const controls = figure.querySelector('.loop-controls');
    const play = controls.querySelector('.loop-play');
    const playLabel = play.innerHTML;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const panel = figure.querySelector('.loop-panel');
    const home = figure.classList.contains('home-loop');
    const signal = cycle.querySelector('.pulse');
    const readingTime = 15000;
    const manualTime = 4000;
    let durations = phases.map(() => home ? readingTime : manualTime);
    let current = 0;
    let running = !motion.matches;
    let visible = !('IntersectionObserver' in window);
    let journey;
    let baseline;

    const comparison = figure.querySelector('[data-compare]');
    const manualSignal = comparison && signal.cloneNode();
    if (comparison) {
        manualSignal.classList.add('manual-signal');
        manualSignal.setAttribute('cy', '15');
        signal.after(manualSignal);
    }

    const buttons = phases.map((phase, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'loop-select';
        button.setAttribute('aria-controls', 'loop-panel');
        button.append(...phase.childNodes);
        phase.append(button);
        button.addEventListener('click', () => goTo(index));
        button.addEventListener('keydown', event => {
            const adjacent = {
                ArrowRight: index + 1, ArrowDown: index + 1,
                ArrowLeft: index - 1, ArrowUp: index - 1,
                Home: 0, End: phases.length - 1
            };
            if (!Object.hasOwn(adjacent, event.key)) return;
            event.preventDefault();
            goTo(adjacent[event.key]);
            buttons[current].focus();
        });
        return button;
    });

    function select(index) {
        current = (index + phases.length) % phases.length;
        buttons.forEach((button, i) => {
            button.setAttribute('aria-pressed', String(i === current));
            details[i].hidden = i !== current;
        });
    }

    // Animate one arc at a time. Its completion drives the next step, so
    // pausing freezes the signal and the remaining reading time together.
    function travel(dot, index, manual = false) {
        const angle = index * 90;
        const rotation = degrees => `rotate(${angle + degrees}deg)`;
        const duration = manual ? manualTime : durations[index];
        // In Accelerate only the wait varies. Travel always takes 900ms.
        const frames = home ? [
            { transform: rotation(0) },
            { transform: rotation(90) }
        ] : [
            { transform: rotation(0) },
            { transform: rotation(35), offset: 350 / duration },
            { transform: rotation(35), offset: 1 - 550 / duration },
            { transform: rotation(90) }
        ];
        const animation = dot.animate(frames, duration);
        const label = figure.querySelector(manual ? '[data-manual]' : '[data-current]');
        if (label) label.textContent = buttons[index].textContent.trim();
        animation.onfinish = () => {
            const next = (index + 1) % phases.length;
            if (home) select(next);
            if (manual) baseline = travel(dot, next, true);
            else journey = travel(dot, next);
            sync();
        };
        return animation;
    }

    function sync() {
        const active = running && visible && !document.hidden;
        for (const animation of [journey, baseline]) {
            if (!animation || animation.playState === 'finished') continue;
            if (active) animation.play();
            else animation.pause();
        }
    }

    function restart(index) {
        journey?.cancel();
        baseline?.cancel();
        journey = travel(signal, index);
        baseline = comparison?.checked ? travel(manualSignal, index, true) : null;
        cycle.classList.toggle('comparing', Boolean(baseline));
        sync();
    }

    function goTo(index) {
        select(index);
        restart(current);
    }

    function setRunning(value) {
        running = value;
        // Auto-advancing copy must not interrupt a screen reader every 15s.
        if (home) panel.setAttribute('aria-live', running ? 'off' : 'polite');
        if (running) play.innerHTML = '<span aria-hidden="true"></span> Pause';
        else play.innerHTML = playLabel;
        cycle.classList.toggle('running', running);
        sync();
    }

    play.addEventListener('click', () => setRunning(!running));
    motion.addEventListener('change', () => setRunning(false));
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.intersectionRatio >= 0.35;
            sync();
        }, { threshold: 0.35, rootMargin: '-60px 0px 0px' });
        observer.observe(home ? panel : cycle);
    }
    controls.querySelector('[data-previous]').addEventListener('click', () => goTo(current - 1));
    controls.querySelector('[data-next]').addEventListener('click', () => goTo(current + 1));
    figure.addEventListener('select-stage', event => goTo(event.detail));
    figure.addEventListener('workflow', event => {
        // Illustrative delays only, never timings measured from an agent.
        durations = event.detail.map(shortcuts => manualTime / (1 + shortcuts));
    });
    comparison?.addEventListener('change', () => restart(current));
    controls.hidden = false;
    setRunning(running);
    goTo(0);
    figure.classList.add('is-interactive');
});
