// Enhance a static diagram and its ordered descriptions. One user-started lap
// returns to the starting stage, with the same reading time at each stop.
document.querySelectorAll('[data-loop]').forEach(figure => {
    const cycle = figure.querySelector('.cycle');
    const phases = [...cycle.querySelectorAll('.loop-phase')];
    const details = [...figure.querySelectorAll('.loop-detail')];
    const controls = figure.querySelector('.loop-controls');
    const play = controls.querySelector('.loop-play');
    const playLabel = play.innerHTML;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;
    let timer;
    let remaining = phases.length;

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

    function pause() {
        clearTimeout(timer);
        timer = null;
        cycle.classList.remove('running');
        play.innerHTML = playLabel;
    }

    function goTo(index) {
        pause();
        remaining = phases.length;
        select(index);
    }

    function advance() {
        select(current + 1);
        if (--remaining) {
            timer = setTimeout(advance, 4000);
        } else {
            goTo(current);
        }
    }

    play.addEventListener('click', () => {
        if (timer) return pause();
        play.textContent = 'Ⅱ  Pause';
        cycle.style.setProperty('--start-offset', `-${current * 4}s`);
        cycle.classList.add('running');
        timer = setTimeout(advance, 4000);
    });
    motion.addEventListener('change', pause);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    controls.querySelector('[data-previous]').addEventListener('click', () => goTo(current - 1));
    controls.querySelector('[data-next]').addEventListener('click', () => goTo(current + 1));
    figure.addEventListener('select-stage', event => goTo(event.detail));
    figure.addEventListener('pause-loop', pause);
    controls.hidden = false;
    select(0);
    figure.classList.add('is-interactive');
});
