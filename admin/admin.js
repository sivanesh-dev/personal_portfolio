/* Portfolio admin editor — local password lock + manual export.
 *
 * IMPORTANT: this password check runs in the browser. GitHub Pages is static,
 * so the check can be read and bypassed by anyone who views the page source.
 * It is a casual lock, not real authentication.
 *
 * The admin cannot commit to GitHub. "Export files" generates the two content
 * files; you replace them in the repository yourself (GitHub web editor, or a
 * local clone + git push). GitHub Pages then redeploys automatically.
 *
 * All portfolio data is rendered with DOM APIs and textContent, so a value
 * from the content file can never inject markup into the admin page.
 */
(function () {
    'use strict';

    var OWNER = 'sivanesh-dev';
    var REPO = 'personal_portfolio';
    var BRANCH = 'main';
    var ADMIN_USER = 'sivanesh-dev';

    /* SHA-256 of the admin password. This only keeps the password out of
     * plain sight; it is not real authentication. */
    var PASSWORD_HASH =
        'bab253cc1061dcc54fa07a276bf47051678e8cae4927522f609190cbf1b45c16';

    var UNLOCK_KEY = 'pf-admin-unlocked';
    var MAX_IMAGE = 800;

    var EDIT_BASE = 'https://github.com/' + OWNER + '/' + REPO +
        '/edit/' + BRANCH + '/';

    var ICON_SUGGESTIONS = [
        'images/skills/html5.svg',
        'images/skills/css3.svg',
        'images/skills/javascript.svg',
        'images/skills/react.svg',
        'images/skills/php.svg',
        'images/skills/java.svg',
        'images/skills/spring.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/vuejs/vuejs-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/angularjs/angularjs-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/bootstrap/bootstrap-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/tailwindcss/tailwindcss-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/sass/sass-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mysql/mysql-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postgresql/postgresql-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mongodb/mongodb-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/docker/docker-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/git/git-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/figma/figma-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/laravel/laravel-original.svg',
        'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/amazonwebservices/amazonwebservices-original-wordmark.svg'
    ];

    /* ---------- Element references ---------- */
    var loginView = document.getElementById('login-view');
    var appView = document.getElementById('app-view');
    var loginForm = document.getElementById('login-form');
    var loginUser = document.getElementById('login-user');
    var loginPassword = document.getElementById('login-password');
    var loginRemember = document.getElementById('login-remember');
    var loginError = document.getElementById('login-error');
    var loginSubmit = document.getElementById('login-submit');
    var who = document.getElementById('who');
    var logoutBtn = document.getElementById('logout');
    var tabs = document.getElementById('tabs');
    var statusEl = document.getElementById('status');
    var exportBtn = document.getElementById('save');
    var exportDialog = document.getElementById('export-dialog');
    var exportBody = document.getElementById('export-body');
    var exportClose = document.getElementById('export-close');

    var panels = {
        profile: document.getElementById('panel-profile'),
        skills: document.getElementById('panel-skills'),
        projects: document.getElementById('panel-projects'),
        experience: document.getElementById('panel-experience'),
        education: document.getElementById('panel-education'),
        contact: document.getElementById('panel-contact')
    };

    /* ---------- State ---------- */
    var state = null;
    var pendingImage = null;
    var loaded = false;
    var dirty = false;
    var activeTab = 'profile';

    var repoCache = null;
    var repoCacheUser = '';
    var repoError = null;
    var repoLoading = false;
    var repoQuery = '';

    /* =========================================================
       Small DOM helpers
       ========================================================= */
    function el(tag, className, children) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        append(node, children);
        return node;
    }

    function append(parent, children) {
        if (children == null) return;
        if (!Array.isArray(children)) children = [children];
        children.forEach(function (child) {
            if (child == null || child === false) return;
            parent.appendChild(
                typeof child === 'string' || typeof child === 'number'
                    ? document.createTextNode(String(child))
                    : child
            );
        });
    }

    function input(value, onInput, attrs) {
        attrs = attrs || {};
        var node = document.createElement('input');
        node.type = attrs.type || 'text';
        if (attrs.placeholder) node.placeholder = attrs.placeholder;
        if (attrs.list) node.setAttribute('list', attrs.list);
        if (attrs.autocomplete) node.autocomplete = attrs.autocomplete;
        node.value = value == null ? '' : String(value);
        if (onInput) {
            node.addEventListener('input', function () {
                onInput(node.value);
            });
        }
        return node;
    }

    function textarea(value, onInput, placeholder) {
        var node = document.createElement('textarea');
        if (placeholder) node.placeholder = placeholder;
        node.value = value == null ? '' : String(value);
        node.addEventListener('input', function () {
            onInput(node.value);
        });
        return node;
    }

    function checkboxNode(checked, onChange, labelText) {
        var wrap = el('label', 'checkbox');
        var box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = !!checked;
        box.addEventListener('change', function () {
            onChange(box.checked);
        });
        wrap.appendChild(box);
        wrap.appendChild(document.createTextNode(labelText));
        return wrap;
    }

    function field(labelText, control, help) {
        var wrap = el('label', 'field');
        wrap.appendChild(el('span', 'field-label', labelText));
        wrap.appendChild(control);
        if (help) wrap.appendChild(el('span', 'hint', help));
        return wrap;
    }

    function button(className, icon, label, onClick) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn' + (className ? ' ' + className : '');
        if (icon) {
            var i = document.createElement('i');
            i.className = 'fa ' + icon;
            i.setAttribute('aria-hidden', 'true');
            btn.appendChild(i);
        }
        if (label) btn.appendChild(document.createTextNode(label));
        if (onClick) btn.addEventListener('click', onClick);
        return btn;
    }

    function iconButton(icon, label, onClick, danger, disabled) {
        var btn = button('icon' + (danger ? ' danger' : ''), icon, '', onClick);
        btn.title = label;
        btn.setAttribute('aria-label', label);
        if (disabled) btn.disabled = true;
        return btn;
    }

    function actions(options) {
        var wrap = el('div', 'mini-actions');
        wrap.appendChild(iconButton('fa-arrow-up', 'Move up', options.onUp, false, options.upDisabled));
        wrap.appendChild(iconButton('fa-arrow-down', 'Move down', options.onDown, false, options.downDisabled));
        wrap.appendChild(iconButton('fa-trash', options.removeLabel || 'Remove', options.onRemove, true, false));
        return wrap;
    }

    function panelHead(title, subtitle) {
        var head = el('div', 'panel-head');
        head.appendChild(el('h2', null, title));
        head.appendChild(el('p', null, subtitle));
        return head;
    }

    function empty(text) {
        return el('div', 'empty', text);
    }

    function hint(text) {
        var p = el('p', 'hint', text);
        p.style.marginTop = '0.6rem';
        return p;
    }

    function errorCard(title, message, onRetry) {
        var card = el('div', 'card');
        card.appendChild(el('h3', 'card-title', title));
        card.appendChild(el('p', 'hint', message));
        if (onRetry) {
            var retry = button('primary', 'fa-sync-alt', 'Try again', onRetry);
            retry.style.marginTop = '0.85rem';
            card.appendChild(retry);
        }
        return card;
    }

    function moveItem(list, index, direction) {
        var target = index + direction;
        if (target < 0 || target >= list.length) return false;
        var item = list.splice(index, 1)[0];
        list.splice(target, 0, item);
        return true;
    }

    function clean(value) {
        return (value == null ? '' : String(value)).trim();
    }

    function assetUrl(path) {
        path = String(path || '');
        if (!path) return '';
        if (/^(https?:|data:|blob:)/i.test(path)) return path;
        return '../' + path.replace(/^\.?\//, '');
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

    /* =========================================================
       Status + dirty state
       ========================================================= */
    function setStatus(message, kind) {
        statusEl.className = 'status' + (kind ? ' ' + kind : '');
        statusEl.textContent = message || '';
    }

    function setStatusBusy(message) {
        statusEl.className = 'status';
        statusEl.textContent = '';
        statusEl.appendChild(el('span', 'spinner'));
        statusEl.appendChild(document.createTextNode(message));
    }

    function updateExportButton() {
        exportBtn.disabled = !(loaded && state);
    }

    function markDirty() {
        if (!loaded) return;
        dirty = true;
        updateExportButton();
        setStatus('Unsaved changes. Export the files when you are ready.');
    }

    /* =========================================================
       Local password gate
       ========================================================= */
    function readUnlocked() {
        try {
            if (sessionStorage.getItem(UNLOCK_KEY) === '1') return true;
        } catch (e) { /* storage blocked */ }
        try {
            if (localStorage.getItem(UNLOCK_KEY) === '1') return true;
        } catch (e) { /* storage blocked */ }
        return false;
    }

    function setUnlocked(remember) {
        try {
            sessionStorage.setItem(UNLOCK_KEY, '1');
        } catch (e) { /* storage blocked */ }
        try {
            if (remember) localStorage.setItem(UNLOCK_KEY, '1');
            else localStorage.removeItem(UNLOCK_KEY);
        } catch (e) { /* storage blocked */ }
    }

    function clearUnlocked() {
        try { sessionStorage.removeItem(UNLOCK_KEY); } catch (e) { /* ignore */ }
        try { localStorage.removeItem(UNLOCK_KEY); } catch (e) { /* ignore */ }
    }

    async function sha256Hex(text) {
        if (!window.crypto || !window.crypto.subtle) {
            throw new Error(
                'The password check needs a secure page. ' +
                'Open the GitHub Pages URL or http://localhost.'
            );
        }
        var buffer = await window.crypto.subtle.digest(
            'SHA-256',
            new TextEncoder().encode(text)
        );
        return Array.prototype.map.call(
            new Uint8Array(buffer),
            function (byte) {
                return byte.toString(16).padStart(2, '0');
            }
        ).join('');
    }

    function showLogin() {
        appView.hidden = true;
        loginView.hidden = false;
    }

    function showApp() {
        loginView.hidden = true;
        appView.hidden = false;
        who.textContent = '@' + ADMIN_USER;
    }

    async function onLogin(event) {
        event.preventDefault();
        var user = loginUser.value.trim();
        var password = loginPassword.value;
        loginError.textContent = '';

        if (!user || !password) {
            loginError.textContent = 'Enter the username and password.';
            return;
        }

        loginSubmit.disabled = true;
        try {
            var hash = await sha256Hex(password);
            if (user !== ADMIN_USER || hash !== PASSWORD_HASH) {
                loginPassword.value = '';
                loginPassword.focus();
                loginError.textContent = 'Incorrect username or password.';
                return;
            }

            setUnlocked(loginRemember.checked);
            loginPassword.value = '';
            showApp();
            await startApp();
        } catch (error) {
            loginError.textContent = error.message || 'Could not sign in.';
        } finally {
            loginSubmit.disabled = false;
        }
    }

    function logout() {
        if (dirty && !window.confirm('You have unsaved changes. Sign out anyway?')) {
            return;
        }
        clearUnlocked();
        state = null;
        loaded = false;
        dirty = false;
        pendingImage = null;
        repoCache = null;
        repoError = null;
        loginPassword.value = '';
        loginError.textContent = '';
        setStatus('');
        updateExportButton();
        showLogin();
    }

    function resumeSession() {
        if (!readUnlocked()) return;
        showApp();
        startApp();
    }

    /* =========================================================
       Content normalisation
       ========================================================= */
    function stringValue(value) {
        return typeof value === 'string' ? value : (value == null ? '' : String(value));
    }

    function normaliseExperience(entry) {
        entry = entry || {};
        return {
            start: stringValue(entry.start),
            end: stringValue(entry.end),
            current: !!entry.current,
            role: stringValue(entry.role),
            company: stringValue(entry.company),
            location: stringValue(entry.location),
            description: stringValue(entry.description)
        };
    }

    function normaliseEducation(entry) {
        entry = entry || {};
        return {
            start: stringValue(entry.start),
            end: stringValue(entry.end),
            current: !!entry.current,
            degree: stringValue(entry.degree),
            field: stringValue(entry.field),
            institution: stringValue(entry.institution),
            description: stringValue(entry.description)
        };
    }

    function normaliseSocial(social) {
        social = social || {};
        return {
            label: stringValue(social.label),
            icon: stringValue(social.icon),
            url: stringValue(social.url)
        };
    }

    function normalise(raw) {
        raw = raw || {};
        var profile = raw.profile || {};
        var projects = raw.projects || {};
        var contact = raw.contact || {};

        return {
            profile: {
                eyebrow: stringValue(profile.eyebrow),
                name: stringValue(profile.name),
                role: stringValue(profile.role),
                bio: stringValue(profile.bio),
                image: stringValue(profile.image),
                cvUrl: stringValue(profile.cvUrl)
            },
            skills: Array.isArray(raw.skills)
                ? raw.skills.map(function (group) {
                    group = group || {};
                    return {
                        title: stringValue(group.title),
                        items: Array.isArray(group.items)
                            ? group.items.map(function (item) {
                                item = item || {};
                                return {
                                    name: stringValue(item.name),
                                    icon: stringValue(item.icon)
                                };
                            })
                            : []
                    };
                })
                : [],
            projects: {
                githubUser: stringValue(projects.githubUser) || OWNER,
                heading: stringValue(projects.heading),
                subtitle: stringValue(projects.subtitle),
                showAll: projects.showAll !== false,
                visible: Array.isArray(projects.visible)
                    ? projects.visible.map(stringValue).filter(Boolean)
                    : []
            },
            experience: Array.isArray(raw.experience)
                ? raw.experience.map(normaliseExperience)
                : [],
            education: Array.isArray(raw.education)
                ? raw.education.map(normaliseEducation)
                : [],
            contact: {
                email: stringValue(contact.email),
                phone: stringValue(contact.phone),
                socials: Array.isArray(contact.socials)
                    ? contact.socials.map(normaliseSocial)
                    : []
            }
        };
    }

    function snapshot() {
        return {
            profile: {
                eyebrow: clean(state.profile.eyebrow),
                name: clean(state.profile.name),
                role: clean(state.profile.role),
                bio: clean(state.profile.bio),
                image: clean(state.profile.image),
                cvUrl: clean(state.profile.cvUrl)
            },
            skills: state.skills
                .map(function (group) {
                    return {
                        title: clean(group.title),
                        items: group.items
                            .map(function (item) {
                                return {
                                    name: clean(item.name),
                                    icon: clean(item.icon)
                                };
                            })
                            .filter(function (item) {
                                return item.name || item.icon;
                            })
                    };
                })
                .filter(function (group) {
                    return group.title || group.items.length;
                }),
            projects: {
                githubUser: clean(state.projects.githubUser),
                heading: clean(state.projects.heading),
                subtitle: clean(state.projects.subtitle),
                showAll: !!state.projects.showAll,
                visible: state.projects.visible.map(clean).filter(Boolean)
            },
            experience: state.experience
                .map(function (entry) {
                    return {
                        start: clean(entry.start),
                        end: clean(entry.end),
                        current: !!entry.current,
                        role: clean(entry.role),
                        company: clean(entry.company),
                        location: clean(entry.location),
                        description: clean(entry.description)
                    };
                })
                .filter(function (entry) {
                    return entry.role || entry.company || entry.description;
                }),
            education: state.education
                .map(function (entry) {
                    return {
                        start: clean(entry.start),
                        end: clean(entry.end),
                        current: !!entry.current,
                        degree: clean(entry.degree),
                        field: clean(entry.field),
                        institution: clean(entry.institution),
                        description: clean(entry.description)
                    };
                })
                .filter(function (entry) {
                    return entry.degree || entry.institution || entry.description;
                }),
            contact: {
                email: clean(state.contact.email),
                phone: clean(state.contact.phone),
                socials: state.contact.socials
                    .map(function (social) {
                        return {
                            label: clean(social.label),
                            icon: clean(social.icon),
                            url: clean(social.url)
                        };
                    })
                    .filter(function (social) {
                        return social.url || social.label;
                    })
            }
        };
    }

    /* =========================================================
       Profile panel
       ========================================================= */
    function renderProfile() {
        var panel = panels.profile;
        panel.textContent = '';
        panel.appendChild(panelHead('Profile', 'Hero text, portrait and CV link.'));

        var photoCard = el('div', 'card');
        photoCard.appendChild(el('h3', 'card-title', 'Profile photo'));

        var editor = el('div', 'image-editor');
        var preview = el('div', 'image-preview');
        var actionsWrap = el('div', 'image-actions');
        var buttons = el('div', 'btn-row');

        var fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'image/png,image/jpeg,image/webp,image/gif';
        fileInput.hidden = true;

        function applyPreview(src) {
            preview.textContent = '';
            preview.classList.toggle('empty', !src);
            if (!src) return;
            var img = document.createElement('img');
            img.alt = 'Profile photo preview';
            img.src = src;
            img.addEventListener('error', function () {
                preview.textContent = '';
                preview.classList.add('empty');
            });
            preview.appendChild(img);
        }

        applyPreview(
            pendingImage
                ? pendingImage.dataUrl
                : (state.profile.image ? assetUrl(state.profile.image) : '')
        );

        buttons.appendChild(button('ghost', 'fa-upload', 'Choose image', function () {
            fileInput.click();
        }));

        if (state.profile.image || pendingImage) {
            buttons.appendChild(button('danger', 'fa-trash', 'Remove', function () {
                pendingImage = null;
                state.profile.image = '';
                markDirty();
                renderProfile();
            }));
        }

        fileInput.addEventListener('change', function () {
            var file = fileInput.files && fileInput.files[0];
            fileInput.value = '';
            if (file) handleImageFile(file);
        });

        actionsWrap.appendChild(buttons);
        actionsWrap.appendChild(el('p', 'hint',
            'Resized to at most ' + MAX_IMAGE + 'px and embedded in ' +
            'content.json. No separate image upload is needed.'));

        editor.appendChild(preview);
        editor.appendChild(actionsWrap);
        photoCard.appendChild(editor);

        if (pendingImage) {
            var ready = el('p', 'hint',
                'New photo ready (' + Math.max(1, Math.round(pendingImage.bytes / 1024)) +
                ' KB) — it is embedded when you export.');
            ready.style.marginTop = '0.75rem';
            ready.style.color = 'var(--accent)';
            photoCard.appendChild(ready);
        } else if (/^data:/i.test(state.profile.image)) {
            var embedded = el('p', 'hint',
                'This photo is currently embedded in content.json.');
            embedded.style.marginTop = '0.75rem';
            embedded.style.color = 'var(--accent)';
            photoCard.appendChild(embedded);
        }

        var pathValue = /^data:/i.test(state.profile.image)
            ? ''
            : state.profile.image;
        var pathInput = input(pathValue, function (value) {
            state.profile.image = value;
            pendingImage = null;
            markDirty();
        }, { placeholder: 'images/developer.jpg' });
        pathInput.addEventListener('change', function () {
            renderProfile();
        });
        var pathField = field('Image path or URL', pathInput,
            'Alternatively, point at a file already in the repository, or an https:// URL.');
        pathField.style.marginTop = '0.9rem';
        photoCard.appendChild(pathField);

        panel.appendChild(photoCard);
        panel.appendChild(fileInput);

        var heroCard = el('div', 'card');
        heroCard.appendChild(el('h3', 'card-title', 'Hero'));

        var grid = el('div', 'grid two');
        grid.appendChild(field('Eyebrow', input(state.profile.eyebrow, function (value) {
            state.profile.eyebrow = value;
            markDirty();
        }, { placeholder: "Hello, I'm" })));
        grid.appendChild(field('Name', input(state.profile.name, function (value) {
            state.profile.name = value;
            markDirty();
        }, { placeholder: 'Your name' })));
        grid.appendChild(field('Role', input(state.profile.role, function (value) {
            state.profile.role = value;
            markDirty();
        }, { placeholder: 'Web Developer' })));
        grid.appendChild(field('CV link', input(state.profile.cvUrl, function (value) {
            state.profile.cvUrl = value;
            markDirty();
        }, { placeholder: 'https://… or files/cv.pdf' }),
            'Leave empty to hide the Download CV button.'));
        heroCard.appendChild(grid);

        var bio = field('Bio', textarea(state.profile.bio, function (value) {
            state.profile.bio = value;
            markDirty();
        }, 'A short introduction…'));
        bio.style.marginTop = '0.9rem';
        heroCard.appendChild(bio);

        panel.appendChild(heroCard);
    }

    async function handleImageFile(file) {
        setStatus('Preparing image…');
        try {
            var processed = await resizeImage(file);
            pendingImage = processed;
            markDirty();
            renderProfile();
            setStatus('New photo ready. It is embedded when you export.');
        } catch (error) {
            setStatus(error.message || 'Could not process that image.', 'error');
        }
    }

    function resizeImage(file) {
        return new Promise(function (resolve, reject) {
            if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
                reject(new Error('Choose a PNG, JPEG, WebP or GIF image.'));
                return;
            }

            var reader = new FileReader();
            reader.onerror = function () {
                reject(new Error('Could not read that file.'));
            };
            reader.onload = function () {
                var image = new Image();
                image.onerror = function () {
                    reject(new Error('That image could not be decoded.'));
                };
                image.onload = function () {
                    try {
                        var scale = Math.min(
                            1,
                            MAX_IMAGE / Math.max(image.width, image.height)
                        );
                        var width = Math.max(1, Math.round(image.width * scale));
                        var height = Math.max(1, Math.round(image.height * scale));

                        var canvas = document.createElement('canvas');
                        canvas.width = width;
                        canvas.height = height;
                        var context = canvas.getContext('2d');
                        context.drawImage(image, 0, 0, width, height);

                        canvas.toBlob(function (blob) {
                            if (!blob) {
                                reject(new Error('Could not prepare the image.'));
                                return;
                            }

                            function finish(finalBlob) {
                                var blobReader = new FileReader();
                                blobReader.onerror = function () {
                                    reject(new Error('Could not encode the image.'));
                                };
                                blobReader.onload = function () {
                                    resolve({
                                        dataUrl: String(blobReader.result),
                                        bytes: finalBlob.size
                                    });
                                };
                                blobReader.readAsDataURL(finalBlob);
                            }

                            // Browsers without WebP encoding fall back to PNG,
                            // which can be large. Flatten those to JPEG so the
                            // exported JSON stays editable in GitHub's web UI.
                            var tooLarge = blob.size > 800 * 1024 ||
                                (blob.type !== 'image/webp' && blob.size > 400 * 1024);
                            if (tooLarge) {
                                var flat = document.createElement('canvas');
                                flat.width = width;
                                flat.height = height;
                                var flatContext = flat.getContext('2d');
                                flatContext.fillStyle = '#ffffff';
                                flatContext.fillRect(0, 0, width, height);
                                flatContext.drawImage(canvas, 0, 0);
                                flat.toBlob(function (jpeg) {
                                    finish(jpeg || blob);
                                }, 'image/jpeg', 0.85);
                                return;
                            }

                            finish(blob);
                        }, 'image/webp', 0.85);
                    } catch (error) {
                        reject(new Error('Could not process that image.'));
                    }
                };
                image.src = String(reader.result);
            };
            reader.readAsDataURL(file);
        });
    }

    /* =========================================================
       Skills panel
       ========================================================= */
    function renderSkills() {
        var panel = panels.skills;
        panel.textContent = '';
        panel.appendChild(panelHead('Skills', 'Groups and items shown in the Skills section.'));

        if (!state.skills.length) {
            panel.appendChild(empty('No skill groups yet. Add one to show the Skills section.'));
        }

        state.skills.forEach(function (group, groupIndex) {
            var card = el('div', 'card');

            var head = el('div', 'card-head');
            var titleField = field('Group title', input(group.title, function (value) {
                group.title = value;
                markDirty();
            }, { placeholder: 'Frontend' }));
            titleField.style.flex = '1';
            head.appendChild(titleField);
            head.appendChild(actions({
                upDisabled: groupIndex === 0,
                downDisabled: groupIndex === state.skills.length - 1,
                onUp: function () {
                    moveItem(state.skills, groupIndex, -1);
                    markDirty();
                    renderSkills();
                },
                onDown: function () {
                    moveItem(state.skills, groupIndex, 1);
                    markDirty();
                    renderSkills();
                },
                onRemove: function () {
                    if (group.items.length &&
                        !window.confirm('Remove this skill group and its items?')) {
                        return;
                    }
                    state.skills.splice(groupIndex, 1);
                    markDirty();
                    renderSkills();
                },
                removeLabel: 'Remove group'
            }));
            card.appendChild(head);

            var list = el('div', 'stack compact');
            list.style.marginTop = '0.9rem';

            group.items.forEach(function (item, itemIndex) {
                var row = el('div', 'skill-row');

                var iconPreview = document.createElement('img');
                iconPreview.className = 'icon-preview';
                iconPreview.alt = '';
                iconPreview.hidden = true;
                iconPreview.addEventListener('error', function () {
                    iconPreview.hidden = true;
                });

                function updateIconPreview() {
                    if (item.icon) {
                        iconPreview.src = assetUrl(item.icon);
                        iconPreview.hidden = false;
                    } else {
                        iconPreview.hidden = true;
                        iconPreview.removeAttribute('src');
                    }
                }
                updateIconPreview();

                row.appendChild(iconPreview);
                row.appendChild(field('Skill', input(item.name, function (value) {
                    item.name = value;
                    markDirty();
                }, { placeholder: 'React' })));
                row.appendChild(field('Icon URL or path', input(item.icon, function (value) {
                    item.icon = value;
                    updateIconPreview();
                    markDirty();
                }, {
                    placeholder: 'images/skills/react.svg',
                    list: 'skill-icons'
                })));
                row.appendChild(actions({
                    upDisabled: itemIndex === 0,
                    downDisabled: itemIndex === group.items.length - 1,
                    onUp: function () {
                        moveItem(group.items, itemIndex, -1);
                        markDirty();
                        renderSkills();
                    },
                    onDown: function () {
                        moveItem(group.items, itemIndex, 1);
                        markDirty();
                        renderSkills();
                    },
                    onRemove: function () {
                        group.items.splice(itemIndex, 1);
                        markDirty();
                        renderSkills();
                    }
                }));

                list.appendChild(row);
            });

            card.appendChild(list);

            var addSkill = button('ghost', 'fa-plus', 'Add skill', function () {
                group.items.push({ name: '', icon: '' });
                markDirty();
                renderSkills();
            });
            addSkill.style.marginTop = '0.9rem';
            card.appendChild(addSkill);

            panel.appendChild(card);
        });

        var footer = el('div', 'panel-footer');
        footer.appendChild(button('primary', 'fa-plus', 'Add skill group', function () {
            state.skills.push({ title: '', items: [] });
            markDirty();
            renderSkills();
        }));
        panel.appendChild(footer);

        var datalist = document.createElement('datalist');
        datalist.id = 'skill-icons';
        ICON_SUGGESTIONS.forEach(function (value) {
            var option = document.createElement('option');
            option.value = value;
            datalist.appendChild(option);
        });
        panel.appendChild(datalist);
    }

    /* =========================================================
       Projects panel
       ========================================================= */
    function renderProjects() {
        var panel = panels.projects;
        panel.textContent = '';
        panel.appendChild(panelHead('Projects', 'Choose which GitHub repositories appear in the carousel.'));

        var general = el('div', 'card');
        general.appendChild(el('h3', 'card-title', 'Section'));

        var grid = el('div', 'grid two');
        var userInput = input(state.projects.githubUser, function (value) {
            state.projects.githubUser = value;
            if (repoCacheUser && value !== repoCacheUser) {
                repoCache = null;
                repoError = null;
            }
            markDirty();
        }, { placeholder: 'octocat' });
        userInput.addEventListener('change', function () {
            if (activeTab === 'projects') renderProjects();
        });
        grid.appendChild(field('GitHub username', userInput));
        grid.appendChild(field('Heading', input(state.projects.heading, function (value) {
            state.projects.heading = value;
            markDirty();
        }, { placeholder: 'My Projects' })));

        var subtitle = field('Subtitle', input(state.projects.subtitle, function (value) {
            state.projects.subtitle = value;
            markDirty();
        }, { placeholder: 'A short line under the heading' }));
        subtitle.style.gridColumn = '1 / -1';
        grid.appendChild(subtitle);
        general.appendChild(grid);

        var toggle = checkboxNode(state.projects.showAll, function (checked) {
            state.projects.showAll = checked;
            markDirty();
            renderProjects();
        }, 'Show all public repositories (most recently updated first)');
        toggle.style.marginTop = '1rem';
        general.appendChild(toggle);
        general.appendChild(hint(
            'When off, only the repositories you pick below appear, in that order.'
        ));
        panel.appendChild(general);

        if (state.projects.showAll) {
            var note = el('div', 'card');
            note.appendChild(el('h3', 'card-title', 'Repository selection'));
            note.appendChild(el('p', 'hint',
                'All public repositories for @' + state.projects.githubUser +
                ' are shown automatically. Turn the option off to hand-pick and order them.'
            ));
            panel.appendChild(note);
            return;
        }

        panel.appendChild(selectedReposCard());
        panel.appendChild(repoPickerCard());

        if (!repoCache && !repoLoading && !repoError) {
            loadRepos();
        }
    }

    function selectedReposCard() {
        var card = el('div', 'card');
        card.appendChild(el('h3', 'card-title', 'Selected repositories'));

        var list = el('div', 'stack compact');
        if (!state.projects.visible.length) {
            list.appendChild(empty('None selected yet. Tick repositories below.'));
        }

        state.projects.visible.forEach(function (name, index) {
            var row = el('div', 'row selected-row');
            row.appendChild(el('span', 'order', String(index + 1)));
            row.appendChild(el('span', 'repo-name', name));
            row.appendChild(actions({
                upDisabled: index === 0,
                downDisabled: index === state.projects.visible.length - 1,
                onUp: function () {
                    moveItem(state.projects.visible, index, -1);
                    markDirty();
                    renderProjects();
                },
                onDown: function () {
                    moveItem(state.projects.visible, index, 1);
                    markDirty();
                    renderProjects();
                },
                onRemove: function () {
                    state.projects.visible.splice(index, 1);
                    markDirty();
                    renderProjects();
                }
            }));
            list.appendChild(row);
        });

        card.appendChild(list);
        return card;
    }

    function repoPickerCard() {
        var card = el('div', 'card');

        var head = el('div', 'card-head');
        head.appendChild(el('h3', 'card-title', 'Public repositories'));
        head.appendChild(button('ghost', 'fa-sync-alt', 'Refresh', function () {
            repoCache = null;
            repoError = null;
            renderProjects();
        }));
        card.appendChild(head);

        var tools = el('div', 'picker-tools');
        tools.style.marginTop = '0.75rem';
        var search = input(repoQuery, null, { placeholder: 'Filter repositories…' });
        tools.appendChild(search);
        card.appendChild(tools);

        if (repoLoading) {
            card.appendChild(empty('Loading repositories…'));
            return card;
        }

        if (repoError) {
            var errorBox = el('div', 'empty');
            errorBox.appendChild(document.createTextNode(repoError + ' '));
            errorBox.appendChild(button('ghost', 'fa-sync-alt', 'Retry', function () {
                repoError = null;
                renderProjects();
            }));
            card.appendChild(errorBox);
            return card;
        }

        if (!repoCache) {
            card.appendChild(empty('Loading repositories…'));
            return card;
        }

        if (!repoCache.length) {
            card.appendChild(empty('No public repositories found for this user.'));
            return card;
        }

        var list = el('div', 'repo-list');
        var rows = [];

        sortRepos(repoCache).forEach(function (repo) {
            var selectedIndex = state.projects.visible.indexOf(repo.name);
            var option = el('label', 'repo-option' +
                (selectedIndex !== -1 ? ' is-selected' : ''));

            var box = document.createElement('input');
            box.type = 'checkbox';
            box.checked = selectedIndex !== -1;
            box.addEventListener('change', function () {
                var index = state.projects.visible.indexOf(repo.name);
                if (box.checked && index === -1) {
                    state.projects.visible.push(repo.name);
                } else if (!box.checked && index !== -1) {
                    state.projects.visible.splice(index, 1);
                }
                markDirty();
                renderProjects();
            });
            option.appendChild(box);

            var main = el('div', 'repo-option-main');
            var nameRow = el('div', 'repo-option-name', repo.name);
            if (repo.fork) nameRow.appendChild(el('span', 'badge', 'Fork'));
            main.appendChild(nameRow);

            if (repo.description) {
                main.appendChild(el('div', 'repo-option-desc', repo.description));
            }

            var meta = el('div', 'repo-meta');
            if (repo.language) meta.appendChild(el('span', null, repo.language));
            var updated = formatDate(repo.pushed_at || repo.updated_at);
            if (updated) meta.appendChild(el('span', null, 'Updated ' + updated));
            if (meta.childNodes.length) main.appendChild(meta);

            option.appendChild(main);
            list.appendChild(option);

            rows.push({
                node: option,
                text: (repo.name + ' ' + (repo.description || '') + ' ' +
                    (repo.language || '')).toLowerCase()
            });
        });

        function applyFilter() {
            var query = repoQuery.trim().toLowerCase();
            rows.forEach(function (row) {
                row.node.hidden = !!query && row.text.indexOf(query) === -1;
            });
        }

        search.value = repoQuery;
        search.addEventListener('input', function () {
            repoQuery = search.value;
            applyFilter();
        });
        applyFilter();

        card.appendChild(list);
        return card;
    }

    async function loadRepos() {
        if (repoLoading) return;
        repoLoading = true;
        repoError = null;

        var user = state.projects.githubUser || OWNER;
        try {
            var response = await fetch(
                'https://api.github.com/users/' + encodeURIComponent(user) +
                '/repos?per_page=100&sort=pushed',
                { headers: { Accept: 'application/vnd.github+json' } }
            );
            if (!response.ok) {
                var error = new Error(
                    response.status === 403
                        ? 'GitHub rate limit reached. Wait a minute and retry.'
                        : 'GitHub responded ' + response.status + '.'
                );
                error.status = response.status;
                throw error;
            }
            var repos = await response.json();
            if (!Array.isArray(repos)) throw new Error('Unexpected response from GitHub.');
            repoCache = repos;
            repoCacheUser = user;
        } catch (error) {
            repoError = error.message || 'Could not load repositories.';
        } finally {
            repoLoading = false;
            if (activeTab === 'projects' && state) renderProjects();
        }
    }

    /* =========================================================
       Experience / education panels
       ========================================================= */
    function renderExperience() {
        renderTimeline('experience');
    }

    function renderEducation() {
        renderTimeline('education');
    }

    function renderTimeline(kind) {
        var isExperience = kind === 'experience';
        var panel = panels[kind];
        var entries = state[kind];

        panel.textContent = '';
        panel.appendChild(panelHead(
            isExperience ? 'Experience' : 'Education',
            isExperience
                ? 'Roles and jobs. The section stays hidden until there is an entry.'
                : 'Degrees and study history. The section stays hidden until there is an entry.'
        ));

        var list = el('div', 'stack');
        if (!entries.length) {
            list.appendChild(empty(
                isExperience
                    ? 'No experience entries yet.'
                    : 'No education entries yet.'
            ));
        }

        entries.forEach(function (entry, index) {
            var card = el('div', 'card');

            var head = el('div', 'card-head');
            var summary = el('div', 'entry-summary');

            var title = isExperience ? entry.role : entry.degree;
            var secondary = isExperience
                ? [entry.company, entry.location].filter(Boolean).join(' \u00b7 ')
                : [entry.institution, entry.field].filter(Boolean).join(' \u00b7 ');

            summary.appendChild(el('strong', null, title || 'Untitled entry'));
            if (secondary) summary.appendChild(el('span', null, secondary));
            head.appendChild(summary);
            head.appendChild(actions({
                upDisabled: index === 0,
                downDisabled: index === entries.length - 1,
                onUp: function () {
                    moveItem(entries, index, -1);
                    markDirty();
                    renderTimeline(kind);
                },
                onDown: function () {
                    moveItem(entries, index, 1);
                    markDirty();
                    renderTimeline(kind);
                },
                onRemove: function () {
                    if ((title || secondary) &&
                        !window.confirm('Remove this entry?')) {
                        return;
                    }
                    entries.splice(index, 1);
                    markDirty();
                    renderTimeline(kind);
                },
                removeLabel: 'Remove entry'
            }));
            card.appendChild(head);

            var body = el('div', 'row-fields entry-body');

            if (isExperience) {
                body.appendChild(field('Job title', input(entry.role, function (value) {
                    entry.role = value;
                    markDirty();
                }, { placeholder: 'Web Developer' })));
                body.appendChild(field('Company', input(entry.company, function (value) {
                    entry.company = value;
                    markDirty();
                }, { placeholder: 'Company name' })));
                body.appendChild(field('Location', input(entry.location, function (value) {
                    entry.location = value;
                    markDirty();
                }, { placeholder: 'City or Remote' })));
            } else {
                body.appendChild(field('Degree', input(entry.degree, function (value) {
                    entry.degree = value;
                    markDirty();
                }, { placeholder: 'BSc Computer Science' })));
                body.appendChild(field('Field of study', input(entry.field, function (value) {
                    entry.field = value;
                    markDirty();
                }, { placeholder: 'Computer Science' })));
                body.appendChild(field('Institution', input(entry.institution, function (value) {
                    entry.institution = value;
                    markDirty();
                }, { placeholder: 'University or school' })));
            }

            body.appendChild(field('Start', input(entry.start, function (value) {
                entry.start = value;
                markDirty();
            }, { placeholder: 'Jan 2023' })));

            body.appendChild(field('End', input(entry.end, function (value) {
                entry.end = value;
                markDirty();
            }, { placeholder: 'Dec 2024' })));

            var statusField = el('div', 'field');
            statusField.appendChild(el('span', 'field-label', 'Status'));
            statusField.appendChild(checkboxNode(
                entry.current,
                function (checked) {
                    entry.current = checked;
                    markDirty();
                },
                isExperience ? 'Current role' : 'In progress'
            ));
            body.appendChild(statusField);

            var description = field('Description', textarea(
                entry.description,
                function (value) {
                    entry.description = value;
                    markDirty();
                },
                'Optional details, achievements or coursework…'
            ));
            description.classList.add('wide');
            body.appendChild(description);

            card.appendChild(body);
            list.appendChild(card);
        });

        panel.appendChild(list);

        var footer = el('div', 'panel-footer');
        footer.appendChild(button('primary', 'fa-plus',
            isExperience ? 'Add experience' : 'Add education',
            function () {
                if (isExperience) {
                    state.experience.push({
                        start: '',
                        end: '',
                        current: false,
                        role: '',
                        company: '',
                        location: '',
                        description: ''
                    });
                } else {
                    state.education.push({
                        start: '',
                        end: '',
                        current: false,
                        degree: '',
                        field: '',
                        institution: '',
                        description: ''
                    });
                }
                markDirty();
                renderTimeline(kind);
            }
        ));
        panel.appendChild(footer);
    }

    /* =========================================================
       Contact panel
       ========================================================= */
    function renderContact() {
        var panel = panels.contact;
        panel.textContent = '';
        panel.appendChild(panelHead('Contact', 'Email, phone and social links shown in the footer.'));

        var details = el('div', 'card');
        details.appendChild(el('h3', 'card-title', 'Details'));

        var grid = el('div', 'grid two');
        grid.appendChild(field('Email', input(state.contact.email, function (value) {
            state.contact.email = value;
            markDirty();
        }, { type: 'email', placeholder: 'you@example.com' })));
        grid.appendChild(field('Phone', input(state.contact.phone, function (value) {
            state.contact.phone = value;
            markDirty();
        }, { type: 'tel', placeholder: '+1 555 123 4567' })));
        details.appendChild(grid);
        panel.appendChild(details);

        var socials = el('div', 'card');
        socials.appendChild(el('h3', 'card-title', 'Social links'));

        var list = el('div', 'stack compact');

        state.contact.socials.forEach(function (social, index) {
            var row = el('div', 'social-row');

            row.appendChild(field('Label', input(social.label, function (value) {
                social.label = value;
                markDirty();
            }, { placeholder: 'GitHub' })));
            row.appendChild(field('Icon class', input(social.icon, function (value) {
                social.icon = value;
                markDirty();
            }, { placeholder: 'fab fa-github' })));
            row.appendChild(field('URL', input(social.url, function (value) {
                social.url = value;
                markDirty();
            }, { type: 'url', placeholder: 'https://…' })));
            row.appendChild(actions({
                upDisabled: index === 0,
                downDisabled: index === state.contact.socials.length - 1,
                onUp: function () {
                    moveItem(state.contact.socials, index, -1);
                    markDirty();
                    renderContact();
                },
                onDown: function () {
                    moveItem(state.contact.socials, index, 1);
                    markDirty();
                    renderContact();
                },
                onRemove: function () {
                    state.contact.socials.splice(index, 1);
                    markDirty();
                    renderContact();
                }
            }));

            list.appendChild(row);
        });

        socials.appendChild(list);
        socials.appendChild(hint(
            'Icon classes come from Font Awesome, for example fab fa-github or fas fa-envelope.'
        ));

        var addSocial = button('ghost', 'fa-plus', 'Add social link', function () {
            state.contact.socials.push({ label: '', icon: 'fab fa-link', url: '' });
            markDirty();
            renderContact();
        });
        addSocial.style.marginTop = '0.9rem';
        socials.appendChild(addSocial);

        panel.appendChild(socials);
    }

    /* =========================================================
       Rendering / tabs
       ========================================================= */
    var renderers = {
        profile: renderProfile,
        skills: renderSkills,
        projects: renderProjects,
        experience: renderExperience,
        education: renderEducation,
        contact: renderContact
    };

    function renderPanel(name) {
        if (!state || !renderers[name]) return;
        renderers[name]();
    }

    function renderAll() {
        Object.keys(renderers).forEach(renderPanel);
    }

    function syncTabs() {
        Array.prototype.forEach.call(
            tabs.querySelectorAll('.tab'),
            function (tab) {
                tab.classList.toggle(
                    'active',
                    tab.getAttribute('data-tab') === activeTab
                );
            }
        );
        Object.keys(panels).forEach(function (name) {
            panels[name].hidden = name !== activeTab;
        });
    }

    function activateTab(name) {
        activeTab = name;
        syncTabs();
        renderPanel(name);
    }

    function onTabClick(event) {
        var tab = event.target.closest('.tab');
        if (!tab || !tabs.contains(tab)) return;
        activateTab(tab.getAttribute('data-tab'));
    }

    /* =========================================================
       Load content
       ========================================================= */
    async function startApp() {
        loaded = false;
        state = null;
        pendingImage = null;
        repoCache = null;
        repoCacheUser = '';
        repoError = null;
        repoLoading = false;
        repoQuery = '';
        dirty = false;
        activeTab = 'profile';
        syncTabs();
        updateExportButton();

        setStatusBusy('Loading content…');

        try {
            var response = await fetch(
                '../data/content.json?t=' + Date.now(),
                { cache: 'no-store' }
            );
            if (!response.ok) throw new Error('HTTP ' + response.status);

            var data = await response.json();
            state = normalise(data);
            loaded = true;
            dirty = false;

            renderAll();
            updateExportButton();
            setStatus('Loaded content. Edit and export the files when ready.');
        } catch (error) {
            loaded = false;
            updateExportButton();
            setStatus('Could not load content: ' +
                (error.message || 'unknown error'), 'error');

            panels.profile.textContent = '';
            panels.profile.appendChild(panelHead('Profile', 'Hero text, portrait and CV link.'));
            panels.profile.appendChild(errorCard(
                'Content could not be loaded',
                (error.message || 'Unknown error.') +
                ' If you opened this file directly, start a local server instead ' +
                '(python3 -m http.server) or use the GitHub Pages URL.',
                function () { startApp(); }
            ));
        }
    }

    /* =========================================================
       Export (manual publish)
       ========================================================= */
    function buildExport() {
        var content = snapshot();
        if (pendingImage) content.profile.image = pendingImage.dataUrl;

        var jsonText = JSON.stringify(content, null, 2) + '\n';
        var jsText = '/* Auto-generated from data/content.json — do not edit by hand. */\n' +
            'window.__CONTENT__ = ' + JSON.stringify(content, null, 2) + ';\n';

        return {
            content: content,
            jsonText: jsonText,
            jsText: jsText
        };
    }

    function onExport() {
        if (!loaded || !state) return;

        var bundle = buildExport();

        if (pendingImage) {
            state.profile.image = pendingImage.dataUrl;
            pendingImage = null;
            renderProfile();
        }

        dirty = false;
        updateExportButton();
        setStatus('Export prepared — upload the two files to GitHub to publish.', 'warn');
        showExportDialog(bundle);
    }

    function downloadText(name, text) {
        var type = /\.json$/.test(name)
            ? 'application/json'
            : 'text/javascript';
        var blob = new Blob([text], { type: type });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () {
            URL.revokeObjectURL(url);
        }, 4000);
    }

    function flashButton(btn, message) {
        var original = btn.textContent;
        btn.textContent = message;
        setTimeout(function () {
            btn.textContent = original;
        }, 1600);
    }

    function copyText(text, btn) {
        function done(ok) {
            if (btn) flashButton(btn, ok ? 'Copied!' : 'Press Ctrl+C');
        }

        function fallback() {
            var area = document.createElement('textarea');
            area.value = text;
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            try {
                done(document.execCommand('copy'));
            } catch (error) {
                done(false);
            }
            area.remove();
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(
                function () { done(true); },
                fallback
            );
        } else {
            fallback();
        }
    }

    function exportStep(name, path, text) {
        var step = el('div', 'export-step');

        var head = el('div', 'export-step-head');
        var title = el('div', 'export-step-title');
        var icon = document.createElement('i');
        icon.className = 'fa fa-file-code';
        icon.setAttribute('aria-hidden', 'true');
        title.appendChild(icon);
        title.appendChild(el('code', null, path));
        head.appendChild(title);

        var actionsWrap = el('div', 'export-step-actions');
        actionsWrap.appendChild(button('ghost', 'fa-download', 'Download', function () {
            downloadText(name, text);
        }));
        var copyBtn = button('ghost', 'fa-copy', 'Copy', function () {
            copyText(text, copyBtn);
        });
        actionsWrap.appendChild(copyBtn);

        var edit = document.createElement('a');
        edit.className = 'btn ghost';
        edit.href = EDIT_BASE + path;
        edit.target = '_blank';
        edit.rel = 'noopener';
        var editIcon = document.createElement('i');
        editIcon.className = 'fa fa-arrow-up-right-from-square';
        editIcon.setAttribute('aria-hidden', 'true');
        edit.appendChild(editIcon);
        edit.appendChild(document.createTextNode('Edit on GitHub'));
        actionsWrap.appendChild(edit);

        head.appendChild(actionsWrap);
        step.appendChild(head);

        var note = el('p');
        note.appendChild(document.createTextNode(
            'Open the GitHub link, select everything, paste the new contents, and commit to '
        ));
        note.appendChild(el('code', null, BRANCH));
        note.appendChild(document.createTextNode(
            '. Or download the file and upload it over the old one.'
        ));
        step.appendChild(note);

        return step;
    }

    function showExportDialog(bundle) {
        exportBody.textContent = '';

        var intro = el('p', 'export-intro',
            'This admin cannot write to GitHub. Download or copy both files, then ' +
            'replace them in the repository. The public site updates after GitHub ' +
            'Pages redeploys — usually within a minute.');
        exportBody.appendChild(intro);

        var downloadBoth = button('primary', 'fa-download', 'Download both files', function () {
            downloadText('content.json', bundle.jsonText);
            setTimeout(function () {
                downloadText('content.js', bundle.jsText);
            }, 300);
        });
        downloadBoth.style.marginBottom = '1rem';
        exportBody.appendChild(downloadBoth);

        exportBody.appendChild(exportStep('content.json', 'data/content.json', bundle.jsonText));
        exportBody.appendChild(exportStep('content.js', 'data/content.js', bundle.jsText));

        var note = el('div', 'export-note');
        note.appendChild(el('strong', null, 'Photos: '));
        note.appendChild(document.createTextNode(
            'an uploaded portrait is embedded in content.json as a data URL, so ' +
            'there is nothing else to upload. Keep the files small: the editor ' +
            'already resizes images to ' + MAX_IMAGE + 'px.'
        ));
        exportBody.appendChild(note);

        var security = el('div', 'export-note');
        security.appendChild(el('strong', null, 'Reminder: '));
        security.appendChild(document.createTextNode(
            'the password on this page is a local lock only. Anyone can read the ' +
            'page source, and this page has no permission to update GitHub by itself.'
        ));
        exportBody.appendChild(security);

        if (typeof exportDialog.showModal === 'function') {
            if (!exportDialog.open) exportDialog.showModal();
        } else {
            exportDialog.setAttribute('open', '');
        }
    }

    function closeExportDialog() {
        if (typeof exportDialog.close === 'function' && exportDialog.open) {
            exportDialog.close();
        } else {
            exportDialog.removeAttribute('open');
        }
    }

    /* =========================================================
       Boot
       ========================================================= */
    loginForm.addEventListener('submit', onLogin);
    logoutBtn.addEventListener('click', logout);
    exportBtn.addEventListener('click', onExport);
    tabs.addEventListener('click', onTabClick);
    exportClose.addEventListener('click', closeExportDialog);

    exportDialog.addEventListener('click', function (event) {
        if (event.target === exportDialog) closeExportDialog();
    });

    window.addEventListener('beforeunload', function (event) {
        if (!dirty) return;
        event.preventDefault();
        event.returnValue = '';
    });

    updateExportButton();
    resumeSession();
})();
