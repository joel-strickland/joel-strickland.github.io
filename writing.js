(() => {
    const articles = [
        {
            title: 'The agent improvement loop in 9 concepts',
            category: 'Evaluation & observability',
            summary: 'How to turn production feedback and traces into evaluation cases, tested fixes, and a repeatable improvement process.',
            url: 'https://www.linkedin.com/feed/update/urn:li:activity:7533507772479344640/',
            featured: true,
        },
        {
            title: 'Persistent agents in 12 concepts',
            category: 'Agent architecture',
            summary: 'A framework for always-on agents, from goals, memory, and durable runs to evaluations, identity, limits, and kill switches.',
            url: 'https://www.linkedin.com/feed/update/urn:li:activity:7538943570012094464/',
            featured: true,
        },
        {
            title: 'Agent governance at scale',
            category: 'Enterprise AI',
            summary: 'Why governance changes when one production agent becomes many, and what shared infrastructure can do about it.',
            url: 'https://www.linkedin.com/feed/update/urn:li:activity:7528118674558337024/',
            featured: true,
        },
        {
            title: 'Five approaches to agent evaluation',
            category: 'Evaluation',
            summary: 'A look at different ways to evaluate AI agents.',
            url: 'https://www.linkedin.com/feed/update/urn:li:activity:7539713158765019136/',
            featured: false,
        },
        {
            title: '2027 State of Agent Engineering',
            category: 'Agent engineering',
            summary: 'A look ahead at the direction of agent engineering.',
            url: 'https://www.linkedin.com/feed/update/urn:li:activity:7539346104623017984/',
            featured: false,
        },
    ];

    const featured = document.getElementById('featured-writing');
    const more = document.getElementById('more-writing');

    for (const {title, category, summary, url, featured: isFeatured} of articles) {
        const link = document.createElement('a');
        link.className = 'editorial-link';
        link.href = url;
        link.textContent = title;
        if (isFeatured) {
            const card = document.createElement('article');
            card.className = 'writing-card';
            const label = document.createElement('p');
            label.className = 'section-label';
            label.textContent = category;
            const heading = document.createElement('h3');
            heading.append(link);
            const description = document.createElement('p');
            description.textContent = summary;
            card.append(label, heading, description);
            featured.append(card);
        } else {
            const item = document.createElement('li');
            item.append(link);
            more.append(item);
        }
    }
})();
