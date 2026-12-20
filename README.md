# joel-strickland.github.io

Personal website and portfolio for Joel Strickland, PhD, CEng - Deployed Engineer @ LangChain.

**Live site:** [joel-strickland.github.io](https://joel-strickland.github.io)

## About

Professional website showcasing AI/ML work, case studies, publications, and technical expertise.

**Key Features:**
- Modern, dark-themed design with gradient accents
- Comprehensive portfolio with filtering (case studies, publications, writing, webinars, talks)
- Interactive statistics and track record
- Detailed CV with timeline visualization
- Fully responsive design
- Optimized for SEO with structured data
- Accessible navigation and skip links

## Professional Profile

- **Position:** Deployed Engineer at LangChain (founding EMEA team)
- **Experience:** 10.1 years in ML/AI (research + industry)
- **Clients:** Rolls-Royce, DOW, voestalpine, BAT, FUCHS, Yili, OCAS, AMRC, and more
- **Publications:** 30+ articles on Google Scholar
- **Citations:** 380+
- **Expertise:** Agentic AI, LangChain/LangGraph/LangSmith, Production LLM Systems, Customer Engineering, Enterprise Adoption

> Stats auto-update weekly via GitHub Actions (`scholar-data.json`).

## Technical Stack

**Frontend:**
- HTML5, CSS3 (CSS Variables for theming)
- Vanilla JavaScript (ES6+)
- Bootstrap 5
- Google Fonts (Inter)

**Design Features:**
- Custom gradient animations
- Consistent card hover effects with glow
- Premium button styling
- Smooth transitions and cubic-bezier easing
- Dark theme optimized for readability

**Hosting:**
- GitHub Pages
- Custom domain ready

## License

- **Code:** MIT License (HTML, CSS, JavaScript) - see [LICENSE](LICENSE)
- **Content:** All rights reserved (text, images, case studies, professional materials)

Feel free to learn from and reuse the code. Content remains copyrighted.

## Site Structure

- `index.html` - Homepage with the production improvement loop, selected writing, and portfolio
- `cv.html` - Detailed CV with career timeline and skills breakdown
- `styles.css` - Shared styles and design tokens
- `nav.js` - Shared navigation and footer components
- `writing.js` - Selected articles, with a `featured` flag for the homepage cards
- `config.js` - Site-wide configuration (URLs, social links)
- `scholar-data.json` - Auto-updated Google Scholar stats
- `scripts/update_scholar.py` - Script to fetch Scholar data
- `.github/workflows/update-scholar.yml` - Weekly auto-update workflow
- `LICENSE` - MIT License

## Key Sections

### Homepage
- Hero section with photo and social links
- Production improvement loop, selected technical writing, and Interrupt London workshop
- “By the Numbers” counters count up on scroll unless reduced motion is enabled; Scholar totals load from `scholar-data.json`
- Portfolio with filterable content
- Selected publications
- Areas of expertise
- Technology stack
- FAQ accordion

### CV Page
- Professional summary
- Career timeline with company details
- Education and qualifications
- Comprehensive skills breakdown
- Publications list
- Achievements and impact

## Design Philosophy

The website follows a modern, premium aesthetic with:
- **Dark theme** for reduced eye strain and modern appeal
- **Gradient accents** (orange to blue) for brand identity
- **Consistent interactions** - all cards and buttons share hover effects
- **Typography** - Inter font family for clean, professional readability
- **Accessibility** - semantic HTML, focus states, skip links

## Contact

Contact information is centrally managed in [config.js](config.js).

- **Email:** joel@joelstrickland.dev
- **LinkedIn:** [linkedin.com/in/joel-strickland](https://linkedin.com/in/joel-strickland)
- **Google Scholar:** [Profile](https://scholar.google.com/citations?user=G7DjT5kAAAAJ)
- **ResearchGate:** [Joel-Strickland](https://www.researchgate.net/profile/Joel-Strickland)

## License

MIT License - see LICENSE file for details

---

*Last updated: February 2026*
