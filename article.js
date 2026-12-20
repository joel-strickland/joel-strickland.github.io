// Original article enhancements: copy buttons for code blocks and the page
// link, and maths rendering on pages that opt in with `math: true`.

(() => {
    const copy = async text => {
        if (!navigator.clipboard) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(text);
    };

    const announce = (element, message) => {
        element.textContent = message;
        clearTimeout(element.timer);
        element.timer = setTimeout(() => { element.textContent = ''; }, 3000);
    };

    for (const block of document.querySelectorAll('.article-body .highlight')) {
        const code = block.querySelector('code');
        if (!code) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'code-copy';
        button.textContent = 'Copy';
        button.setAttribute('aria-label', 'Copy code to clipboard');
        const status = document.createElement('span');
        status.className = 'visually-hidden';
        status.setAttribute('role', 'status');
        button.addEventListener('click', async () => {
            try {
                await copy(code.innerText.replace(/\n$/, ''));
                button.textContent = 'Copied';
                announce(status, 'Code copied to clipboard');
            } catch {
                button.textContent = 'Copy failed';
                announce(status, 'Could not copy. Select the code and copy it manually.');
            }
            setTimeout(() => { button.textContent = 'Copy'; }, 2000);
        });
        block.classList.add('has-copy');
        block.prepend(button, status);
    }

    const linkButton = document.querySelector('[data-copy-link]');
    const linkStatus = document.querySelector('.copy-status');
    if (linkButton && linkStatus) {
        linkButton.hidden = false;
        linkButton.addEventListener('click', async () => {
            try {
                await copy(linkButton.dataset.copyLink);
                announce(linkStatus, 'Link copied');
            } catch {
                announce(linkStatus, `Could not copy. The link is ${linkButton.dataset.copyLink}`);
            }
        });
    }

    if (window.renderMathInElement) {
        for (const element of document.querySelectorAll('.arithmatex')) {
            window.renderMathInElement(element, {
                delimiters: [
                    { left: '\\[', right: '\\]', display: true },
                    { left: '\\(', right: '\\)', display: false },
                ],
                throwOnError: false,
            });
        }
    }
})();
