/* Renders the portfolio from data/content.json.
 *
 * The page loads data/content.js first as an offline fallback, then this
 * script fetches the fresher data/content.json when served over http(s).
 * The admin page regenerates both files on every save.
 */
(function () {
    'use strict';

    var FALLBACK = window.__CONTENT__ || null;

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function text(selector, value) {
        var node = document.querySelector(selector);
        if (node && value != null) node.textContent = value;
    }

    function filled(value) {
        return typeof value === 'string' && value.trim() !== '';
    }

    function renderProfile(profile) {
        if (!profile) return;

        text('.eyebrow', profile.eyebrow);
        text('.hero-name', profile.name);
        text('.hero-role', profile.role);
        text('.intro', profile.bio);

        var image = document.querySelector('.profile img');
        if (image && filled(profile.image)) {
            image.src = profile.image;
            image.alt = filled(profile.name)
                ? 'Portrait of ' + profile.name
                : 'Profile photo';
        }

        var button = document.querySelector('.button');
        if (button) {
            if (filled(profile.cvUrl)) {
                button.hidden = false;
                button.addEventListener('click', function () {
                    window.open(profile.cvUrl, '_blank', 'noopener');
                });
            } else {
                button.hidden = true;
            }
        }
    }

    function renderSkills(groups) {
        var host = document.getElementById('skills-groups');
        var section = document.getElementById('skills');
        if (!host) return;

        host.innerHTML = '';
        groups = Array.isArray(groups) ? groups : [];

        groups.forEach(function (group) {
            if (!group) return;
            var card = el('div', 'skill-group');
            card.appendChild(el('h3', 'skill-group-title', group.title || 'Skills'));

            var grid = el('div', 'skill-grid');
            (group.items || []).forEach(function (item) {
                if (!item || !filled(item.name)) return;
                var skill = el('div', 'skill');
                if (filled(item.icon)) {
                    var icon = document.createElement('img');
                    icon.className = 'skill-logo';
                    icon.src = item.icon;
                    icon.alt = '';
                    icon.width = 40;
                    icon.height = 40;
                    icon.loading = 'lazy';
                    icon.addEventListener('error', function () { icon.hidden = true; });
                    skill.appendChild(icon);
                }
                skill.appendChild(el('span', 'skill-name', item.name));
                grid.appendChild(skill);
            });

            card.appendChild(grid);
            host.appendChild(card);
        });

        if (section) section.hidden = groups.length === 0;
    }

    function renderProjects(projects) {
        if (!projects) return;
        if (filled(projects.heading)) text('#projects .section-title', projects.heading);
        if (filled(projects.subtitle)) text('#projects .section-subtitle', projects.subtitle);
    }

    function period(entry) {
        var start = filled(entry.start) ? entry.start.trim() : '';
        var end = entry.current ? 'Present' : (filled(entry.end) ? entry.end.trim() : '');
        if (start && end) return start + ' \u2013 ' + end;
        return start || end;
    }

    function renderTimeline(entries, listId, sectionId, isExperience) {
        var host = document.getElementById(listId);
        var section = document.getElementById(sectionId);
        if (!host) return;

        host.innerHTML = '';
        entries = Array.isArray(entries) ? entries : [];

        entries.forEach(function (entry) {
            if (!entry) return;

            var item = el('div', 'timeline-item');
            var card = el('div', 'timeline-card');

            var range = period(entry);
            if (range) card.appendChild(el('p', 'timeline-period', range));

            var title = isExperience ? entry.role : (entry.degree || entry.field);
            if (filled(title)) {
                card.appendChild(el('h3', 'timeline-title', title.trim()));
            }

            var subtitleParts = isExperience
                ? [entry.company, entry.location]
                : [entry.institution, entry.field];
            subtitleParts = subtitleParts.filter(filled);
            if (subtitleParts.length) {
                card.appendChild(el('p', 'timeline-sub', subtitleParts.join(' \u00b7 ')));
            }

            if (filled(entry.description)) {
                card.appendChild(el('p', 'timeline-desc', entry.description));
            }

            item.appendChild(card);
            host.appendChild(item);
        });

        if (section) section.hidden = entries.length === 0;
    }

    function renderContact(contact) {
        contact = contact || {};

        var links = document.getElementById('contact-links');
        if (links) {
            links.innerHTML = '';
            if (filled(contact.email)) {
                var mail = el('a');
                mail.href = 'mailto:' + contact.email;
                mail.appendChild(el('i', 'fa fa-envelope'));
                mail.lastChild.setAttribute('aria-hidden', 'true');
                mail.appendChild(el('span', null, contact.email));
                links.appendChild(mail);
            }
            if (filled(contact.phone)) {
                var phone = el('a');
                phone.href = 'tel:' + contact.phone.replace(/[^\d+]/g, '');
                phone.appendChild(el('i', 'fa fa-phone'));
                phone.lastChild.setAttribute('aria-hidden', 'true');
                phone.appendChild(el('span', null, contact.phone));
                links.appendChild(phone);
            }
        }

        var socials = document.getElementById('social-media');
        if (socials) {
            socials.innerHTML = '';
            var list = Array.isArray(contact.socials) ? contact.socials : [];
            if (list.length) {
                socials.appendChild(el('span', 'social-label', 'Follow me on'));
            }
            list.forEach(function (social) {
                if (!social || !filled(social.url)) return;
                var link = el('a');
                link.href = social.url;
                link.target = '_blank';
                link.rel = 'noopener';
                if (filled(social.icon)) {
                    var icon = el('i', social.icon);
                    icon.setAttribute('aria-hidden', 'true');
                    link.appendChild(icon);
                }
                link.appendChild(document.createTextNode(' ' + (social.label || social.url)));
                socials.appendChild(link);
            });
        }
    }

    function render(content) {
        if (!content) return;
        renderProfile(content.profile);
        renderSkills(content.skills);
        renderProjects(content.projects);
        renderTimeline(content.experience, 'experience-list', 'experience', true);
        renderTimeline(content.education, 'education-list', 'education', false);
        renderContact(content.contact);

        if (window.PortfolioRepos) {
            window.PortfolioRepos.init(content);
        }
    }

    function fetchLocal() {
        return fetch('data/content.json', { cache: 'no-store' })
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .catch(function (err) {
                console.warn('Using bundled content (live fetch failed):', err);
                return FALLBACK;
            });
    }

    function fetchContent() {
        if (window.location.protocol === 'file:') {
            return Promise.resolve(FALLBACK);
        }

        if (window.db) {
            return window.db.collection('portfolio').doc('content').get()
                .then(function (doc) {
                    if (doc.exists) return doc.data();
                    throw new Error('No content in Firestore');
                })
                .catch(function (err) {
                    console.warn('Firestore read failed, trying local:', err);
                    return fetchLocal();
                });
        }

        return fetchLocal();
    }

    fetchContent().then(function (content) {
        render(content);
    });

    window.PortfolioApp = { render: render };
})();
