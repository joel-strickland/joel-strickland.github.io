// Production loop: makes each stage selectable and shows its detail in one
// panel. Without JavaScript, every stage shows its detail inline.

(() => {
    const figure = document.querySelector('[data-loop]');
    if (!figure) return;

    const phases = [...figure.querySelectorAll('.loop-phase')];
    const returnText = figure.querySelector('.loop-return').textContent.trim();
    const panel = document.createElement('div');
    panel.className = 'loop-panel';
    panel.id = 'loop-panel';
    panel.innerHTML = `
        <div class="loop-panel-text" aria-live="polite">
            <p class="loop-panel-step"></p>
            <p class="loop-panel-title"></p>
            <p class="loop-panel-detail"></p>
        </div>
        <button type="button" class="loop-play" aria-pressed="false">Step through the loop</button>`;
    const step = panel.querySelector('.loop-panel-step');
    const title = panel.querySelector('.loop-panel-title');
    const detail = panel.querySelector('.loop-panel-detail');
    const play = panel.querySelector('.loop-play');

    const buttons = phases.map((phase, index) => {
        const heading = phase.querySelector('.loop-phase-title');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'loop-select';
        button.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-controls', panel.id);
        button.textContent = heading.textContent;
        heading.textContent = '';
        heading.append(button);
        phase.querySelector('.loop-detail').hidden = true;
        button.addEventListener('click', () => {
            stop();
            select(index);
        });
        button.addEventListener('keydown', event => {
            const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
            let next = null;
            if (event.key in keys) next = (index + keys[event.key] + phases.length) % phases.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = phases.length - 1;
            if (next === null) return;
            event.preventDefault();
            stop();
            select(next);
            buttons[next].focus();
        });
        return button;
    });

    function select(index) {
        figure.classList.remove('is-returning');
        phases.forEach((phase, i) => {
            phase.classList.toggle('is-selected', i === index);
            buttons[i].setAttribute('aria-pressed', String(i === index));
        });
        step.textContent = `Stage ${index + 1} of ${phases.length}`;
        title.textContent = buttons[index].textContent;
        detail.textContent = phases[index].querySelector('.loop-detail').textContent;
    }

    function showReturn() {
        phases.forEach((phase, i) => {
            phase.classList.remove('is-selected');
            buttons[i].setAttribute('aria-pressed', 'false');
        });
        figure.classList.add('is-returning');
        step.textContent = 'Back to the start';
        title.textContent = 'The loop repeats';
        detail.textContent = `${returnText}.`;
    }

    // Optional, user-started walkthrough: stages 1-4, the return path, then stage 1.
    // Long enough per step to read the stage title and description.
    const STEP_MS = 4000;
    let timer = null;
    function stop() {
        if (timer === null) return;
        clearTimeout(timer);
        timer = null;
        play.setAttribute('aria-pressed', 'false');
        play.textContent = 'Step through the loop';
    }
    function run(position) {
        if (position < phases.length) select(position);
        else if (position === phases.length) showReturn();
        else {
            select(0);
            stop();
            return;
        }
        timer = setTimeout(() => run(position + 1), STEP_MS);
    }
    play.addEventListener('click', () => {
        if (timer !== null) {
            stop();
            return;
        }
        play.setAttribute('aria-pressed', 'true');
        play.textContent = 'Stop';
        run(0);
    });

    figure.after(panel);
    figure.classList.add('is-interactive');
    select(0);
})();
