// Both experiences and the whole worked example are readable before enhancement.
(() => {
    const lab = document.querySelector('.lab');
    const loop = lab.querySelector('[data-loop]');
    const modes = [...lab.querySelectorAll('.modes a')];
    const selectStage = detail => loop.dispatchEvent(new CustomEvent('select-stage', { detail }));

    function showMode() {
        const scale = location.hash === '#scale';
        modes.forEach(link => {
            const active = (link.hash === '#scale') === scale;
            lab.querySelector(link.hash).hidden = !active;
            if (active) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        });
    }

    lab.querySelectorAll('.modes a, .next-mode').forEach(link => {
        link.addEventListener('click', event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            history.pushState(null, '', link.hash);
            showMode();
            lab.querySelector('.modes [aria-current]').focus();
        });
    });
    window.addEventListener('popstate', showMode);
    window.addEventListener('hashchange', showMode);
    showMode();

    const stages = [...loop.querySelectorAll('.loop-detail')];
    const manual = stages.map(stage => stage.querySelector('p').textContent);
    const phases = loop.querySelectorAll('.loop-phase');
    const originals = stages.map((stage, i) => {
        const original = document.createElement('p');
        original.className = 'manual-step';
        original.textContent = 'Previously · ' + manual[i];
        stage.append(original);
        return original;
    });
    const capabilities = [...lab.querySelectorAll('.capability')];
    const compareToggle = lab.querySelector('[data-compare]');
    const timing = lab.querySelector('[data-timing]');
    const reset = lab.querySelector('[data-reset]');
    const progress = lab.querySelector('[data-progress]');

    function updateWorkflow(index) {
        const enabled = capabilities.filter(row => row.querySelector('input').checked);
        const state = enabled.length ? 'Assisted workflow' : 'Manual workflow';
        progress.textContent = `${state} · ${enabled.length} of ${capabilities.length} enabled`;
        const waits = [];
        const checks = [];
        const shortcuts = stages.map((stage, i) => {
            const name = stage.querySelector('h4').textContent;
            const effects = enabled.filter(row => row.dataset.stage === name);
            stage.querySelector('p').textContent = effects.length
                ? effects.map(row => row.dataset.effect).join(' ') : manual[i];
            originals[i].hidden = !effects.length;
            phases[i].classList.toggle('assisted', effects.length > 0);
            const faster = effects.filter(row => row.hasAttribute('data-shortcut'));
            if (faster.length) waits.push(name);
            if (faster.length < effects.length) checks.push(name);
            return faster.length;
        });
        compareToggle.disabled = !enabled.length;
        if (compareToggle.disabled) compareToggle.checked = false;
        timing.textContent = [
            waits.length ? 'Shorter waits at ' + waits.join(', ') + '.' : 'Manual pace.',
            checks.length ? 'Extra checks at ' + checks.join(', ') + '.' : ''
        ].join(' ').trim();
        loop.dispatchEvent(new CustomEvent('workflow', { detail: shortcuts }));
        selectStage(index);
    }

    function explain(selected) {
        capabilities.forEach(row => {
            row.querySelector('.explanation').hidden = row !== selected;
            row.querySelector('button').setAttribute('aria-expanded', String(row === selected));
        });
    }

    capabilities.forEach((row, i) => {
        const stage = stages.findIndex(item => item.querySelector('h4').textContent === row.dataset.stage);
        const button = row.querySelector('button');
        const input = row.querySelector('input');
        const panel = row.querySelector('.explanation');
        panel.id = 'capability-' + i;
        button.setAttribute('aria-controls', panel.id);
        button.hidden = input.hidden = false;
        button.addEventListener('click', () => {
            explain(panel.hidden ? row : null);
            selectStage(stage);
        });
        input.addEventListener('change', () => {
            explain(input.checked ? row : null);
            updateWorkflow(stage);
        });
    });
    reset.hidden = progress.hidden = compareToggle.closest('.pace').hidden = false;
    reset.addEventListener('click', () => {
        capabilities.forEach(row => row.querySelector('input').checked = false);
        explain(null);
        updateWorkflow(0);
    });
    explain(null);
    updateWorkflow(0);

    // The incomplete rule fixes the reported case but lets a used item through.
    const example = lab.querySelector('.case');
    const steps = [...example.querySelectorAll('.case-steps li')];
    const back = example.querySelector('[data-back]');
    const forward = example.querySelector('[data-forward]');
    const options = example.querySelector('fieldset');
    const verdict = example.querySelector('[data-verdict]');
    const passText = verdict.textContent;
    const track = document.createElement('ol');
    track.className = 'track';
    track.setAttribute('aria-label', 'Refund investigation');
    steps.forEach(step => {
        const marker = document.createElement('li');
        marker.textContent = step.querySelector('h3').textContent;
        track.append(marker);
    });
    example.querySelector('.case-box').prepend(track);
    example.querySelector('.case-controls').hidden = options.hidden = false;
    let position = 0;
    let failed = false;

    function showStep(next, focus = true) {
        position = next % steps.length;
        const step = steps[position];
        steps.forEach((item, i) => {
            item.hidden = i !== position;
            if (i === position) track.children[i].setAttribute('aria-current', 'step');
            else track.children[i].removeAttribute('aria-current');
        });
        if (position === 0 && focus) options.querySelector('input').checked = true;
        failed = position === 3 && options.querySelector(':checked').value === 'age';
        const result = example.querySelector('tbody tr:nth-child(2) td:last-child');
        result.textContent = failed ? 'Approve' : 'Decline';
        result.classList.toggle('regression', failed);
        verdict.textContent = failed
            ? 'Release blocked. The new rule approves a used item on day 7. Return to Build and preserve the condition check.'
            : passText;
        back.disabled = !position;
        forward.textContent = failed ? 'Revise the rule' : step.dataset.action;
        const title = step.querySelector('h3');
        title.textContent = `Step ${position + 1} of ${steps.length} · ${track.children[position].textContent}`;
        title.tabIndex = -1;
        if (focus) {
            selectStage(Number(step.dataset.stage));
            title.focus({ preventScroll: true });
            if (title.getBoundingClientRect().top < 75 || forward.getBoundingClientRect().bottom > innerHeight) {
                track.scrollIntoView({ block: 'start' });
            }
        }
    }
    back.addEventListener('click', () => showStep(position - 1));
    forward.addEventListener('click', () => showStep(failed ? 2 : position + 1));
    showStep(0, false);

    const scale = lab.querySelector('#scale');
    const slider = scale.querySelector('input');
    const selector = scale.querySelector('select');
    const layers = [...scale.querySelectorAll('.layers article')];
    const charts = scale.querySelectorAll('.comparison svg');
    layers.forEach((item, index) => selector.add(new Option(item.querySelector('h3').textContent, index)));

    // Each repeated ring has four nodes. Shared rows connect to one bus.
    function draw(chart, count, shared) {
        const previous = chart.querySelectorAll('circle').length;
        const columns = Math.min(6, count);
        const gap = Math.min(82, 336 / columns);
        const rows = Math.ceil(count / columns);
        let lines = '';
        let rings = '';
        for (let i = 0; i < count; i++) {
            const row = Math.floor(i / columns);
            const width = Math.min(columns, count - row * columns);
            const x = 180 + (i % columns - (width - 1) / 2) * gap;
            const y = (rows === 1 ? 78 : 36) + row * 77;
            lines += `<path d="M${x} ${y + 18}v16"/>`;
            rings += `<g class="${i >= previous ? 'new-agent' : ''}" transform="translate(${x} ${y})">
                <circle r="17"/>
                <path d="M0-17h.1M17 0h.1M0 17h.1M-17 0h.1" class="points"/>
                ${shared ? '' : '<rect x="-20" y="34" width="40" height="8" rx="3"/>'}
            </g>`;
            if (shared && i % columns === 0) {
                lines += `<path d="M${x} ${y + 34}H350V177H180"/>`;
            }
        }
        const bar = shared ? '<rect x="52" y="173" width="256" height="9" rx="4"/>' : '';
        chart.innerHTML = `<g class="connectors">${lines}</g>${rings}${bar}`;
    }

    function compare() {
        const count = slider.valueAsNumber;
        const index = selector.selectedIndex;
        layers.forEach((item, i) => item.hidden = i !== index);
        scale.querySelector('output').value = count;
        scale.querySelector('[data-local]').textContent = layers[index].querySelector('.independent').textContent;
        scale.querySelector('[data-shared]').textContent = layers[index].querySelector('.shared').textContent;
        const [local, shared] = scale.querySelectorAll('[data-count]');
        local.textContent = count === 1 ? '1 local implementation' : count + ' local implementations';
        shared.textContent = '1 shared implementation';
        charts.forEach((chart, i) => draw(chart, count, i === 1));
    }
    slider.addEventListener('input', compare);
    selector.addEventListener('change', compare);
    scale.querySelector('[data-scale-reset]').addEventListener('click', () => {
        slider.value = 1;
        selector.selectedIndex = 0;
        compare();
    });
    scale.querySelector('.scale-inputs').hidden = scale.querySelector('.comparison').hidden = false;
    compare();
    lab.classList.add('enhanced');
})();
