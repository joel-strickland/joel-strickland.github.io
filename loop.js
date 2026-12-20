// The signal, the reading interval, and the selected explanation are independent.
// Use one clock for the dot and its stage highlight so they stay synchronised.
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
    const manualLap = 10000;
    // Two full turns plus one stage in each homepage reading interval.
    const homeLap = readingTime / 2.25;
    const comparison = figure.querySelector('[data-compare]');
    const manualSignal = comparison && signal.cloneNode();
    const currentLabel = figure.querySelector('[data-current]');
    const manualLabel = figure.querySelector('[data-manual]');
    if (manualSignal) {
        manualSignal.classList.add('manual-signal');
        manualSignal.setAttribute('r', '10');
        signal.before(manualSignal);
    }

    let current = 0;
    let running = !motion.matches;
    let cycleVisible = !('IntersectionObserver' in window);
    let readingVisible = home && cycleVisible;
    let frame = null;
    let lastTime = null;
    let readingElapsed = 0;
    let position = 0;
    let manualPosition = 0;
    let speed = 1;
    let lit = -1;
    let manualStage = -1;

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
        readingElapsed = 0;
        current = (index + phases.length) % phases.length;
        buttons.forEach((button, i) => {
            button.setAttribute('aria-pressed', String(i === current));
            details[i].hidden = i !== current;
        });
    }

    // Switch when the dot lines up with the approaching edge of the box.
    // Clockwise from Build those edges are left, top, right, and bottom.
    // Measure on resize only, since the buttons stack their icons on mobile.
    const orbit = signal.ownerSVGElement;
    let approach = phases.map(() => 0);
    function measureEdges() {
        const width = orbit.getBoundingClientRect().width;
        if (!width) return;
        const view = orbit.viewBox.baseVal;
        const radius = (view.height / 2 - signal.cy.baseVal.value) * width / view.width;
        approach = buttons.map((button, index) => {
            const box = button.getBoundingClientRect();
            const half = (index % 2 ? box.height : box.width) / 2;
            return Math.asin(Math.min(1, half / radius)) / (2 * Math.PI);
        });
        paint();
    }

    function stageAt(turn) {
        const previous = Math.floor(turn * phases.length);
        const next = (previous + 1) % phases.length;
        const boundary = (previous + 1) / phases.length - approach[next];
        return turn >= boundary ? next : previous;
    }

    function paint() {
        signal.style.transform = `rotate(${position}turn)`;
        const stage = stageAt(position);
        if (stage !== lit) {
            lit = stage;
            phases.forEach((phase, i) => phase.classList.toggle('is-lit', i === lit));
            if (currentLabel) currentLabel.textContent = buttons[lit].textContent.trim();
        }
        if (!comparison?.checked) return;
        manualSignal.style.transform = `rotate(${manualPosition}turn)`;
        const manual = stageAt(manualPosition);
        if (manual !== manualStage) {
            manualStage = manual;
            manualLabel.textContent = buttons[manualStage].textContent.trim();
        }
    }

    function tick(now) {
        const elapsed = lastTime === null ? 0 : now - lastTime;
        lastTime = now;
        if (home) {
            position = (position + elapsed / homeLap) % 1;
            if (readingVisible) readingElapsed += elapsed;
            if (readingElapsed >= readingTime) select(current + 1);
        } else {
            position = (position + elapsed * speed / manualLap) % 1;
            if (comparison.checked) manualPosition = (manualPosition + elapsed / manualLap) % 1;
        }
        paint();
        frame = requestAnimationFrame(tick);
    }

    function sync() {
        const active = running && (cycleVisible || readingVisible) && !document.hidden;
        if (active && frame === null) {
            frame = requestAnimationFrame(tick);
        } else if (!active && frame !== null) {
            cancelAnimationFrame(frame);
            frame = lastTime = null;
        }
    }

    function goTo(index) {
        select(index);
        if (!running) {
            position = manualPosition = current / phases.length;
            paint();
        }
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
        // On mobile the diagram can be visible before its reading panel.
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (entry.target === cycle) cycleVisible = entry.isIntersecting;
                else readingVisible = entry.intersectionRatio >= 0.35;
            }
            sync();
        }, { threshold: [0, 0.35], rootMargin: '-60px 0px 0px' });
        observer.observe(cycle);
        if (home) observer.observe(panel);
    }
    controls.querySelector('[data-previous]').addEventListener('click', () => goTo(current - 1));
    controls.querySelector('[data-next]').addEventListener('click', () => goTo(current + 1));
    figure.addEventListener('select-stage', event => goTo(event.detail));
    function compare() {
        cycle.classList.toggle('comparing', comparison.checked);
        if (comparison.checked) manualPosition = position;
        paint();
    }

    if (comparison) {
        figure.addEventListener('workflow', event => {
            // An illustration of iteration speed, not a performance estimate.
            // Keep the existing angle when the user changes the speed.
            speed = 1 + event.detail * 0.32;
            if (!comparison.checked) cycle.classList.remove('comparing');
        });
        comparison.addEventListener('change', compare);
    }
    controls.hidden = false;
    setRunning(running);
    goTo(0);
    figure.classList.add('is-interactive');
    measureEdges();
    if ('ResizeObserver' in window) {
        const observer = new ResizeObserver(measureEdges);
        observer.observe(orbit);
        buttons.forEach(button => observer.observe(button));
    } else {
        window.addEventListener('resize', measureEdges);
    }
});
