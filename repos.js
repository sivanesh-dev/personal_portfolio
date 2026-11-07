/* Live GitHub repositories feed for the Projects section.
 *
 * PortfolioRepos.init(content) is called by app.js once the content is ready.
 * It honours projects.githubUser and projects.visible (an ordered list of
 * repository names chosen in the admin page).
 */
(function () {
    'use strict';

    var CACHE_TTL = 10 * 60 * 1000; // 10 minutes
    var LANGUAGE_COLORS = {
        JavaScript: '#f1e05a',
        TypeScript: '#3178c6',
        HTML: '#e34c26',
        CSS: '#563d7c',
        PHP: '#4F5D95',
        Java: '#b07219',
        Python: '#3572A5',
        'C++': '#f34b7d',
        C: '#555555',
        'C#': '#178600',
        Ruby: '#701516',
        Go: '#00ADD8',
        Rust: '#dea584',
        Shell: '#89e051',
        Vue: '#41b883',
        Kotlin: '#A97BFF',
        Swift: '#F05138',
        Dart: '#00B4AB',
        Other: '#8b949e'
    };

    var track = document.getElementById('repos-track');
    var prevBtn = document.querySelector('.repos-nav--prev');
    var nextBtn = document.querySelector('.repos-nav--next');
    if (!track) return;

    var config = { user: 'sivanesh-dev', showAll: true, visible: [] };

    function apiUrl() {
        return 'https://api.github.com/users/' + encodeURIComponent(config.user) +
            '/repos?per_page=100&sort=pushed';
    }

    function profileUrl() {
        return 'https://github.com/' + encodeURIComponent(config.user) +
            '?tab=repositories';
    }

    function cacheKey() {
        return 'gh-repos:' + config.user;
    }

    function make(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function formatDate(iso) {
        if (!iso) return '';
        var date = new Date(iso);
        if (isNaN(date.getTime())) return '';
        return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    }

    function sortRepos(repos) {
        return repos.slice().sort(function (a, b) {
            if (a.fork !== b.fork) return a.fork ? 1 : -1;
            return new Date(b.pushed_at || b.updated_at) -
                new Date(a.pushed_at || a.updated_at);
        });
    }

    function visibleRepos(repos) {
        if (config.showAll) return sortRepos(repos);

        var visible = Array.isArray(config.visible) ? config.visible : [];
        if (!visible.length) return [];

        var byName = {};
        repos.forEach(function (repo) { byName[repo.name] = repo; });
        return visible.map(function (name) {
            return byName[name];
        }).filter(Boolean);
    }

    function makeCard(repo) {
        var card = make('article', 'repo-card');
        card.setAttribute('role', 'listitem');

        var header = make('div', 'repo-card-header');
        var title = make('a', 'repo-card-title', repo.name);
        title.href = repo.html_url;
        title.target = '_blank';
        title.rel = 'noopener';
        header.appendChild(title);
        if (repo.fork) header.appendChild(make('span', 'repo-badge', 'Fork'));
        card.appendChild(header);

        card.appendChild(make('p', 'repo-card-desc',
            repo.description || 'No description provided.'));

        var meta = make('div', 'repo-card-meta');

        if (repo.language) {
            var lang = make('span', 'repo-lang');
            var dot = make('span', 'repo-lang-dot');
            dot.style.backgroundColor =
                LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
            lang.appendChild(dot);
            lang.appendChild(document.createTextNode(repo.language));
            meta.appendChild(lang);
        }

        if (repo.stargazers_count > 0) {
            var stars = make('span', 'repo-stars');
            var icon = make('i', 'fa fa-star');
            icon.setAttribute('aria-hidden', 'true');
            stars.appendChild(icon);
            stars.appendChild(document.createTextNode(' ' + repo.stargazers_count));
            meta.appendChild(stars);
        }

        var updated = formatDate(repo.pushed_at || repo.updated_at);
        if (updated) meta.appendChild(make('span', 'repo-updated', 'Updated ' + updated));

        card.appendChild(meta);

        var link = make('a', 'repo-card-link', 'View Repository \u2192');
        link.href = repo.html_url;
        link.target = '_blank';
        link.rel = 'noopener';
        card.appendChild(link);

        return card;
    }

    function updateNav() {
        var max = track.scrollWidth - track.clientWidth;
        if (prevBtn) prevBtn.disabled = track.scrollLeft <= 2;
        if (nextBtn) nextBtn.disabled = track.scrollLeft >= max - 2;
    }

    function render(repos) {
        var list = visibleRepos(repos);
        track.innerHTML = '';

        if (!list.length) {
            track.appendChild(make('p', 'repos-status',
                'No public repositories selected yet.'));
            updateNav();
            return;
        }

        var frag = document.createDocumentFragment();
        list.forEach(function (repo) {
            frag.appendChild(makeCard(repo));
        });
        track.appendChild(frag);

        requestAnimationFrame(updateNav);
    }

    function showError() {
        track.innerHTML = '';
        var p = make('p', 'repos-status repos-error');
        p.appendChild(document.createTextNode('Could not load repositories right now. '));
        var a = make('a', null, 'View them on GitHub');
        a.href = profileUrl();
        a.target = '_blank';
        a.rel = 'noopener';
        p.appendChild(a);
        track.appendChild(p);
        updateNav();
    }

    function readCache() {
        try {
            var cached = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
            if (cached && Date.now() - cached.time < CACHE_TTL &&
                Array.isArray(cached.repos)) {
                return cached.repos;
            }
        } catch (e) { /* ignore corrupt cache */ }
        return null;
    }

    function writeCache(repos) {
        try {
            localStorage.setItem(cacheKey(), JSON.stringify({
                time: Date.now(),
                repos: repos
            }));
        } catch (e) { /* storage may be full or blocked */ }
    }

    function load() {
        var embedded = (window.__REPOS__ && window.__REPOS__.length)
            ? window.__REPOS__
            : null;

        // file:// blocks cross-origin fetch, so use the bundled snapshot.
        if (window.location.protocol === 'file:') {
            if (embedded) render(embedded);
            else showError();
            return;
        }

        var cached = readCache();
        if (cached) {
            render(cached);
            return;
        }

        fetch(apiUrl(), { headers: { Accept: 'application/vnd.github+json' } })
            .then(function (res) {
                if (!res.ok) throw new Error('GitHub API responded ' + res.status);
                return res.json();
            })
            .then(function (repos) {
                if (!Array.isArray(repos)) throw new Error('Unexpected response');
                writeCache(repos);
                render(repos);
            })
            .catch(function (err) {
                console.error('Could not load GitHub repositories:', err);
                if (embedded) render(embedded);
                else showError();
            });
    }

    function scrollCards(direction) {
        var card = track.querySelector('.repo-card');
        var step = card
            ? card.getBoundingClientRect().width + 20
            : Math.round(track.clientWidth * 0.8);
        track.scrollBy({ left: direction * step, behavior: 'smooth' });
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { scrollCards(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { scrollCards(1); });

    track.addEventListener('scroll', updateNav, { passive: true });
    window.addEventListener('resize', updateNav);

    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(updateNav).observe(track);
    }

    track.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            scrollCards(1);
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            scrollCards(-1);
        }
    });

    // Click-and-drag scrolling with a mouse.
    var dragging = false;
    var dragged = false;
    var startX = 0;
    var startScroll = 0;

    track.addEventListener('mousedown', function (e) {
        dragging = true;
        dragged = false;
        startX = e.pageX;
        startScroll = track.scrollLeft;
    });

    window.addEventListener('mouseup', function () {
        dragging = false;
        track.classList.remove('is-dragging');
    });

    track.addEventListener('mousemove', function (e) {
        if (!dragging) return;
        var delta = e.pageX - startX;
        if (Math.abs(delta) > 3) {
            dragged = true;
            track.classList.add('is-dragging');
        }
        track.scrollLeft = startScroll - delta;
    });

    // Prevent accidental link opens at the end of a drag.
    track.addEventListener('click', function (e) {
        if (dragged) {
            e.preventDefault();
            dragged = false;
        }
    }, true);

    window.PortfolioRepos = {
        init: function (content) {
            var projects = (content && content.projects) || {};
            config.user = projects.githubUser || 'sivanesh-dev';
            config.showAll = projects.showAll !== false;
            config.visible = Array.isArray(projects.visible) ? projects.visible : [];
            load();
        }
    };
})();
