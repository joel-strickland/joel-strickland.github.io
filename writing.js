(() => {
    const articles = [
        {
            title: 'The agent improvement loop in 9 concepts',
            category: 'Evaluation & observability',
            summary: 'How production feedback becomes evaluation cases and tested improvements.',
            url: 'https://www.linkedin.com/feed/update/urn:li:activity:7533507772479344640/',
            featured: true,
        },
        {
            title: 'Persistent agents in 12 concepts',
            category: 'Agent architecture',
            summary: 'Design considerations for long-running agents, memory, identity, control, and durable execution.',
            url: 'https://www.linkedin.com/feed/update/urn:li:activity:7538943570012094464/',
            featured: true,
        },
        {
            title: 'Agent governance at scale',
            category: 'Enterprise AI',
            summary: 'How shared infrastructure and governance change as organisations deploy more agents.',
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
            const source = document.createElement('p');
            source.className = 'writing-source';
            source.textContent = 'On LinkedIn';
            card.append(label, heading, description, source);
            featured.append(card);
        } else {
            const item = document.createElement('li');
            item.append(link, ' (LinkedIn)');
            more.append(item);
        }
    }
})();
