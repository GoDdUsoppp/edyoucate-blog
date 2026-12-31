document.addEventListener('DOMContentLoaded', () => {
    // =========================================================================
    // 1. Smart Header - Slides out of the way on scroll down, reappears on scroll up
    // =========================================================================
    let lastScrollY = window.scrollY;
    const header = document.querySelector('.site-header');
    const mobileMenuToggle = document.getElementById('mobileMenuToggle');
    const mobileNavDrawer = document.getElementById('mobileNavDrawer');
    const mobileNavOverlay = document.getElementById('mobileNavOverlay');
    const mobileNavClose = document.getElementById('mobileNavClose');

    window.addEventListener('scroll', () => {
        if (!header) return;

        // Never hide header when mobile drawer menu is open
        if (mobileNavDrawer && mobileNavDrawer.classList.contains('active')) {
            return;
        }

        const currentScrollY = window.scrollY;

        // Near top of page: always visible without shadow
        if (currentScrollY <= 15) {
            header.classList.remove('header-hidden');
            header.classList.remove('scrolled');
        }
        // Scrolling down: hide menubar so it doesn't get stuck over page content
        else if (currentScrollY > lastScrollY && currentScrollY > 80) {
            header.classList.add('header-hidden');
        }
        // Scrolling up: smoothly reappear with subtle shadow
        else if (currentScrollY < lastScrollY) {
            header.classList.remove('header-hidden');
            header.classList.add('scrolled');
        }

        lastScrollY = currentScrollY;
    }, { passive: true });

    // =========================================================================
    // 2. Mobile Navigation Drawer
    // =========================================================================
    function openMobileMenu() {
        if (!mobileNavDrawer) return;
        mobileNavDrawer.classList.add('active');
        if (mobileNavOverlay) mobileNavOverlay.classList.add('active');
        if (mobileMenuToggle) {
            mobileMenuToggle.classList.add('menu-active');
            mobileMenuToggle.setAttribute('aria-expanded', 'true');
        }
        document.body.classList.add('menu-locked');
    }

    function closeMobileMenu() {
        if (!mobileNavDrawer) return;
        mobileNavDrawer.classList.remove('active');
        if (mobileNavOverlay) mobileNavOverlay.classList.remove('active');
        if (mobileMenuToggle) {
            mobileMenuToggle.classList.remove('menu-active');
            mobileMenuToggle.setAttribute('aria-expanded', 'false');
        }
        document.body.classList.remove('menu-locked');
    }

    if (mobileMenuToggle) {
        mobileMenuToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (mobileNavDrawer.classList.contains('active')) {
                closeMobileMenu();
            } else {
                openMobileMenu();
            }
        });
    }

    if (mobileNavClose) {
        mobileNavClose.addEventListener('click', closeMobileMenu);
    }

    if (mobileNavOverlay) {
        mobileNavOverlay.addEventListener('click', closeMobileMenu);
    }

    // Close mobile menu on Escape key press
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && mobileNavDrawer && mobileNavDrawer.classList.contains('active')) {
            closeMobileMenu();
        }
    });

    // Close mobile menu when tapping internal links
    const mobileLinks = document.querySelectorAll('.mobile-nav-link');
    mobileLinks.forEach(link => {
        link.addEventListener('click', () => {
            closeMobileMenu();
        });
    });

    // Highlight active link in header & mobile drawer based on current page
    const currentPath = window.location.pathname.toLowerCase();
    const navAnchors = document.querySelectorAll('.main-nav a, .mobile-nav-link');
    navAnchors.forEach(anchor => {
        const href = anchor.getAttribute('href');
        if (!href || href.startsWith('http') || href.startsWith('#')) return;
        const cleanHref = href.toLowerCase().split('#')[0];
        if (!cleanHref || cleanHref === 'index.html' || cleanHref === '/index.html' || cleanHref === '/') return;
        const normalizedHref = cleanHref.startsWith('/') ? cleanHref : `/${cleanHref}`;
        const sectionPrefix = normalizedHref.replace(/\.html$/, '') + '/';
        if (currentPath === normalizedHref || currentPath.endsWith(normalizedHref) || currentPath.startsWith(sectionPrefix)) {
            anchor.classList.add('active');
        }
    });

    // =========================================================================
    // 3. Homepage Filter Tabs, Real-time Search & Layout-Preserving Pagination
    // =========================================================================
    const postsDataEl = document.getElementById('allPostsData');
    if (postsDataEl) {
        let allPosts = [];
        try {
            allPosts = JSON.parse(postsDataEl.textContent.trim());
        } catch (e) {
            console.error('Failed to parse allPostsData:', e);
        }

        // Dynamic Horizontal Hero Carousel (auto-populated from latest posts)
        const heroSlider = document.getElementById('heroSlider');
        const heroTrack = document.getElementById('heroTrack');
        const heroDotsEl = document.getElementById('heroDots');
        const heroPrevBtn = document.getElementById('heroPrevBtn');
        const heroNextBtn = document.getElementById('heroNextBtn');
        const heroBottomNav = document.getElementById('heroSliderControls');

        if (heroSlider && heroTrack) {
            const heroSlides = heroTrack.querySelectorAll('.hero-slide');
            const totalSlides = heroSlides.length;
            let currentHeroIdx = 0;
            let visualIdx = 1;
            let heroTimer = null;
            let snapFallbackTimer = null;
            const HERO_INTERVAL_MS = 5000;

            function setTrackPosition(idx, animate) {
                if (!animate) {
                    heroTrack.style.transition = 'none';
                    heroTrack.style.transform = `translate3d(-${idx * 100}%, 0, 0)`;
                    void heroTrack.offsetWidth;
                    heroTrack.style.transition = '';
                } else {
                    heroTrack.style.transform = `translate3d(-${idx * 100}%, 0, 0)`;
                }
            }

            function prepareClone(slideEl) {
                const clone = slideEl.cloneNode(true);
                clone.setAttribute('aria-hidden', 'true');
                const h1 = clone.querySelector('h1');
                if (h1) {
                    const h2 = document.createElement('h2');
                    h2.className = 'hero-slide-title';
                    h2.innerHTML = h1.innerHTML;
                    h1.replaceWith(h2);
                }
                clone.querySelectorAll('a, button').forEach(el => {
                    el.setAttribute('tabindex', '-1');
                });
                return clone;
            }

            if (totalSlides > 1) {
                const firstClone = prepareClone(heroSlides[0]);
                const lastClone = prepareClone(heroSlides[totalSlides - 1]);
                heroTrack.insertBefore(lastClone, heroSlides[0]);
                heroTrack.appendChild(firstClone);
                setTrackPosition(visualIdx, false);
            }

            function updateHeroDots() {
                if (!heroDotsEl) return;
                const dots = heroDotsEl.querySelectorAll('.hero-dot');
                dots.forEach((dot, idx) => {
                    dot.classList.toggle('active', idx === currentHeroIdx);
                    dot.setAttribute('aria-current', idx === currentHeroIdx ? 'true' : 'false');
                });
            }

            function snapIfAtBoundary() {
                if (snapFallbackTimer) {
                    clearTimeout(snapFallbackTimer);
                    snapFallbackTimer = null;
                }
                if (totalSlides <= 1) return;
                if (visualIdx >= totalSlides + 1) {
                    visualIdx = 1;
                    setTrackPosition(visualIdx, false);
                } else if (visualIdx <= 0) {
                    visualIdx = totalSlides;
                    setTrackPosition(visualIdx, false);
                }
            }

            function stepHeroSlide(delta) {
                if (totalSlides <= 1) return;
                snapIfAtBoundary();
                visualIdx += delta;
                currentHeroIdx = (visualIdx - 1 + totalSlides) % totalSlides;
                updateHeroDots();
                setTrackPosition(visualIdx, true);

                if (visualIdx === 0 || visualIdx === totalSlides + 1) {
                    snapFallbackTimer = setTimeout(snapIfAtBoundary, 720);
                }
            }

            function goToRealSlide(realIndex) {
                if (totalSlides <= 1) return;
                snapIfAtBoundary();
                currentHeroIdx = (realIndex + totalSlides) % totalSlides;
                visualIdx = currentHeroIdx + 1;
                updateHeroDots();
                setTrackPosition(visualIdx, true);
            }

            heroTrack.addEventListener('transitionend', (e) => {
                if (e.target === heroTrack && e.propertyName === 'transform') {
                    snapIfAtBoundary();
                }
            });

            function startHeroAutoplay() {
                stopHeroAutoplay();
                if (totalSlides <= 1) return;
                heroTimer = setInterval(() => {
                    stepHeroSlide(1);
                }, HERO_INTERVAL_MS);
            }

            function stopHeroAutoplay() {
                if (heroTimer) {
                    clearInterval(heroTimer);
                    heroTimer = null;
                }
            }

            if (heroDotsEl && totalSlides > 1) {
                heroDotsEl.innerHTML = Array.from(heroSlides).map((slide, idx) => {
                    const headingEl = slide.querySelector('h1, h2');
                    const label = headingEl ? headingEl.textContent.trim() : `Slide ${idx + 1}`;
                    return `<button type="button" class="hero-dot${idx === 0 ? ' active' : ''}" data-slide="${idx}" aria-label="Show featured story ${idx + 1}: ${escapeHtml(label)}"></button>`;
                }).join('');

                heroDotsEl.querySelectorAll('.hero-dot').forEach(dot => {
                    dot.addEventListener('click', () => {
                        const idx = parseInt(dot.getAttribute('data-slide'), 10);
                        if (idx === currentHeroIdx) return;
                        goToRealSlide(idx);
                        startHeroAutoplay();
                    });
                });
            }

            if (heroPrevBtn) {
                heroPrevBtn.addEventListener('click', () => {
                    stepHeroSlide(-1);
                    startHeroAutoplay();
                });
            }

            if (heroNextBtn) {
                heroNextBtn.addEventListener('click', () => {
                    stepHeroSlide(1);
                    startHeroAutoplay();
                });
            }

            // Touch swipe support for mobile/tablet
            let touchStartX = 0;
            heroSlider.addEventListener('touchstart', (e) => {
                touchStartX = e.changedTouches[0].screenX;
            }, { passive: true });

            heroSlider.addEventListener('touchend', (e) => {
                const diff = touchStartX - e.changedTouches[0].screenX;
                if (Math.abs(diff) > 45) {
                    stepHeroSlide(diff > 0 ? 1 : -1);
                    startHeroAutoplay();
                }
            }, { passive: true });

            const heroSectionArea = heroSlider.parentElement;
            if (heroSectionArea) {
                heroSectionArea.addEventListener('mouseenter', stopHeroAutoplay);
                heroSectionArea.addEventListener('mouseleave', startHeroAutoplay);
                heroSectionArea.addEventListener('focusin', stopHeroAutoplay);
                heroSectionArea.addEventListener('focusout', startHeroAutoplay);
            }

            if (heroBottomNav && totalSlides <= 1) {
                heroBottomNav.style.display = 'none';
            }

            startHeroAutoplay();
        }

        const filterBtns = document.querySelectorAll('.filter-btn');
        const featuredGridLayout = document.getElementById('featuredGridLayout');
        const storiesGrid = document.getElementById('storiesGrid') || document.querySelector('.stories-grid');
        const archiveCountEl = document.getElementById('archiveCountMeta');
        const viewMoreBtn = document.getElementById('viewMoreStoriesBtn');
        const viewMoreContainer = document.getElementById('viewMoreContainer');
        const searchBtn = document.getElementById('searchToggleBtn') || document.querySelector('.search-btn');
        const searchInputContainer = document.getElementById('searchInputContainer');
        const searchInput = document.getElementById('storySearchInput');
        const searchClearBtn = document.getElementById('searchClearBtn');

        let currentCategoryFilter = 'ALL STORIES';
        let currentSearchQuery = '';

        // 3 rows on desktop grid (3 columns x 3 rows = 9 blogs)
        const GRID_PAGE_SIZE = 9;
        let visibleGridLimit = GRID_PAGE_SIZE;

        function escapeHtml(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function getDimAttrs(post) {
            return (post.image_width && post.image_height)
                ? ` width="${post.image_width}" height="${post.image_height}"`
                : '';
        }

        function createLargeCardHtml(post) {
            const encodedImg = encodeURI(post.image);
            const category = (post.category || '').toUpperCase();
            return `
                <article class="featured-large-card">
                    <div class="card-image">
                        <div class="card-badge">${escapeHtml(category)}</div>
                        <img src="${encodedImg}" alt="${escapeHtml(post.image_alt || post.title)}"${getDimAttrs(post)} loading="lazy">
                    </div>
                    <div class="card-content">
                        <h3><a href="${post.slug}.html">${escapeHtml(post.title)} <svg class="arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg></a></h3>
                        <p>${escapeHtml(post.description)}</p>
                        <div class="card-meta">${post.date} &nbsp;&bull;&nbsp; ${post.read_time || '11 MIN READ'}</div>
                    </div>
                </article>`;
        }

        function createSidePostsHtml(posts) {
            return posts.map((post, idx) => `
                <article class="small-list-card">
                    <div class="small-card-image">
                        <div class="card-badge">${escapeHtml((post.category || '').toUpperCase())}</div>
                        <img src="${encodeURI(post.image)}" alt="${escapeHtml(post.image_alt || post.title)}"${getDimAttrs(post)} loading="lazy">
                    </div>
                    <div class="small-card-content">
                        <span class="small-card-eyebrow">${escapeHtml((post.category || '').toUpperCase())}</span>
                        <h4><a href="${post.slug}.html">${escapeHtml(post.title)} <svg class="arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg></a></h4>
                        <p>${escapeHtml(post.description)}</p>
                        <div class="card-meta">${post.date} &nbsp;&bull;&nbsp; ${post.read_time || '11 MIN READ'}</div>
                    </div>
                </article>${idx < posts.length - 1 ? '\n\n                    <div class="list-divider"></div>' : ''}`).join('\n');
        }

        function createGridPostHtml(post) {
            return `
                <article class="story-card">
                    <div class="card-image">
                        <div class="card-badge">${escapeHtml((post.category || '').toUpperCase())}</div>
                        <img src="${encodeURI(post.image)}" alt="${escapeHtml(post.image_alt || post.title)}"${getDimAttrs(post)} loading="lazy">
                    </div>
                    <div class="card-content">
                        <h3><a href="${post.slug}.html">${escapeHtml(post.title)} <svg class="arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg></a></h3>
                        <p>${escapeHtml(post.description)}</p>
                        <div class="card-meta">${post.date} &nbsp;&bull;&nbsp; ${post.read_time || '11 MIN READ'}</div>
                    </div>
                </article>`;
        }

        function renderFilteredView() {
            if (!allPosts || allPosts.length === 0) return;

            const matching = allPosts.filter(post => {
                const cat = (post.category || '').trim().toLowerCase();
                let matchesCat = true;
                if (currentCategoryFilter !== 'ALL STORIES') {
                    const filterKey = currentCategoryFilter.trim().toLowerCase();
                    matchesCat = cat === filterKey || (filterKey === 'distance learning' && cat.includes('distance'));
                }

                const title = (post.title || '').toLowerCase();
                const desc = (post.description || '').toLowerCase();
                const matchesSearch = (!currentSearchQuery || title.includes(currentSearchQuery) || desc.includes(currentSearchQuery));

                return matchesCat && matchesSearch;
            });

            // 1. Featured Section (Preserves layout on any filter)
            if (matching.length === 0) {
                if (featuredGridLayout) featuredGridLayout.style.display = 'none';
                if (storiesGrid) {
                    storiesGrid.innerHTML = `
                        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; color: var(--color-text-muted);">
                            <p style="font-size: 1.1rem; font-weight: 500;">No stories found matching your selection.</p>
                        </div>`;
                }
                if (archiveCountEl) archiveCountEl.textContent = 'THE ARCHIVE / 0';
                if (viewMoreContainer) viewMoreContainer.style.display = 'none';
                return;
            }

            if (featuredGridLayout) {
                featuredGridLayout.style.display = '';
                const featuredLargePost = matching[0];
                const sidePosts = matching.slice(1, 4);

                let largeHtml = createLargeCardHtml(featuredLargePost);
                let sideHtml = '';
                if (sidePosts.length > 0) {
                    sideHtml = `
                        <div class="featured-list" id="featuredList">
                            ${createSidePostsHtml(sidePosts)}
                        </div>`;
                }
                featuredGridLayout.innerHTML = largeHtml + sideHtml;
            }

            // 2. More Stories Grid
            const gridPosts = matching.slice(4);
            if (archiveCountEl) {
                archiveCountEl.textContent = `THE ARCHIVE / ${matching.length}`;
            }

            if (storiesGrid) {
                const visibleInGrid = gridPosts.slice(0, visibleGridLimit);
                storiesGrid.innerHTML = visibleInGrid.map(createGridPostHtml).join('\n');
            }

            // 3. View More Button
            if (viewMoreContainer) {
                if (gridPosts.length > visibleGridLimit) {
                    viewMoreContainer.style.display = 'flex';
                } else {
                    viewMoreContainer.style.display = 'none';
                }
            }
        }

        // View More Button
        if (viewMoreBtn) {
            viewMoreBtn.addEventListener('click', () => {
                visibleGridLimit += GRID_PAGE_SIZE;
                renderFilteredView();
            });
        }

        // Category Filter Buttons
        if (filterBtns.length > 0) {
            filterBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    filterBtns.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    currentCategoryFilter = btn.textContent.trim().toUpperCase();
                    visibleGridLimit = GRID_PAGE_SIZE; // Reset to 3 rows
                    renderFilteredView();
                });
            });
        }

        // Search Toggle & Live Input
        if (searchBtn && searchInputContainer) {
            searchBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = searchInputContainer.classList.toggle('open');
                searchBtn.classList.toggle('active', isOpen);
                if (isOpen && searchInput) {
                    searchInput.focus();
                }
            });

            if (searchInput) {
                searchInput.addEventListener('input', (e) => {
                    currentSearchQuery = e.target.value.trim().toLowerCase();
                    if (searchClearBtn) {
                        searchClearBtn.style.display = currentSearchQuery ? 'inline-block' : 'none';
                    }
                    visibleGridLimit = GRID_PAGE_SIZE; // Reset to 3 rows
                    renderFilteredView();
                });
            }

            if (searchClearBtn && searchInput) {
                searchClearBtn.addEventListener('click', () => {
                    searchInput.value = '';
                    currentSearchQuery = '';
                    searchClearBtn.style.display = 'none';
                    visibleGridLimit = GRID_PAGE_SIZE;
                    renderFilteredView();
                    searchInput.focus();
                });
            }

            document.addEventListener('click', (e) => {
                if (!searchInputContainer.contains(e.target) && !searchBtn.contains(e.target)) {
                    if (!searchInput.value.trim()) {
                        searchInputContainer.classList.remove('open');
                        searchBtn.classList.remove('active');
                    }
                }
            });
        }

        // Initial run to ensure grid pagination starts at 3 rows
        renderFilteredView();
    }

    // =========================================================================
    // 4. Category Page Sorting Dropdown
    // =========================================================================
    const dropdown = document.querySelector('.custom-dropdown');
    const toggle = document.querySelector('.dropdown-toggle');
    const items = document.querySelectorAll('.dropdown-item');
    const categoryGrid = document.querySelector('.category-grid');

    if (dropdown && toggle) {
        toggle.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdown.classList.toggle('open');
        });

        document.addEventListener('click', () => {
            dropdown.classList.remove('open');
        });

        items.forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                items.forEach(i => i.classList.remove('active'));
                item.classList.add('active');

                const text = item.textContent;
                toggle.innerHTML = `${text} <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
                dropdown.classList.remove('open');

                const val = item.getAttribute('data-value');
                if (categoryGrid) {
                    const cards = Array.from(categoryGrid.querySelectorAll('.cat-card'));
                    cards.forEach((card, index) => {
                        if (val === 'newest') {
                            card.style.order = index;
                        } else if (val === 'oldest') {
                            card.style.order = cards.length - index;
                        } else if (val === 'popular') {
                            card.style.order = (index * 3) % cards.length;
                        }
                    });
                }
            });
        });
    }

    // =========================================================================
    // 5. Story Navigation: Interactive TOC ScrollSpy & Collapsible Mobile TOC
    // =========================================================================
    const mobileTocToggle = document.querySelector('.mobile-toc-toggle');
    const mobileTocAccordion = document.querySelector('.mobile-toc-accordion');

    if (mobileTocToggle && mobileTocAccordion) {
        mobileTocToggle.addEventListener('click', () => {
            const isCurrentlyOpen = mobileTocAccordion.classList.toggle('open');
            mobileTocToggle.setAttribute('aria-expanded', isCurrentlyOpen ? 'true' : 'false');
        });

        // Close accordion when clicking TOC anchor
        const tocLinks = mobileTocAccordion.querySelectorAll('a');
        tocLinks.forEach(link => {
            link.addEventListener('click', () => {
                mobileTocAccordion.classList.remove('open');
                mobileTocToggle.setAttribute('aria-expanded', 'false');
            });
        });
    }

    // Dynamic TOC ScrollSpy (Highlights headings as the reader scrolls)
    const storyHeadings = Array.from(document.querySelectorAll('.story-text h2[id]'));
    const desktopTocLinks = Array.from(document.querySelectorAll('.toc a'));
    const mobileTocLinks = Array.from(document.querySelectorAll('.mobile-toc-content a'));

    if (storyHeadings.length > 0 && (desktopTocLinks.length > 0 || mobileTocLinks.length > 0)) {
        function setActiveTocItem(activeId) {
            if (!activeId) return;

            desktopTocLinks.forEach(link => {
                const href = link.getAttribute('href') || '';
                const targetId = href.startsWith('#') ? href.slice(1) : href.split('#')[1];
                if (targetId === activeId) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            });

            mobileTocLinks.forEach(link => {
                const href = link.getAttribute('href') || '';
                const targetId = href.startsWith('#') ? href.slice(1) : href.split('#')[1];
                if (targetId === activeId) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            });
        }

        function updateActiveToc() {
            const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
            const windowHeight = window.innerHeight || document.documentElement.clientHeight;
            const docHeight = document.documentElement.scrollHeight;

            // 1. If at bottom of page, activate the last heading
            if (scrollY + windowHeight >= docHeight - 60) {
                const lastHeading = storyHeadings[storyHeadings.length - 1];
                if (lastHeading) {
                    setActiveTocItem(lastHeading.getAttribute('id'));
                    return;
                }
            }

            // 2. Target activation line: 180px from top of viewport (below header)
            const targetActivationY = 180;
            let currentActiveHeading = storyHeadings[0];

            for (let i = 0; i < storyHeadings.length; i++) {
                const heading = storyHeadings[i];
                const rect = heading.getBoundingClientRect();

                // If heading is above or at the target line, it is candidate for active
                if (rect.top <= targetActivationY) {
                    currentActiveHeading = heading;
                } else {
                    // Headings are in DOM order; subsequent ones are further down
                    break;
                }
            }

            if (currentActiveHeading) {
                setActiveTocItem(currentActiveHeading.getAttribute('id'));
            }
        }

        // Click handler to immediately set active and smooth scroll with header offset
        const allTocLinks = [...desktopTocLinks, ...mobileTocLinks];
        allTocLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                const href = link.getAttribute('href') || '';
                const targetId = href.startsWith('#') ? href.slice(1) : href.split('#')[1];
                if (targetId) {
                    const targetEl = document.getElementById(targetId);
                    if (targetEl) {
                        e.preventDefault();
                        const headerOffset = 85;
                        const elementPosition = targetEl.getBoundingClientRect().top;
                        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

                        window.scrollTo({
                            top: offsetPosition,
                            behavior: 'smooth'
                        });

                        setActiveTocItem(targetId);
                    }
                }
            });
        });

        // Throttle scroll listener with requestAnimationFrame
        let scrollTimeout = null;
        window.addEventListener('scroll', () => {
            if (!scrollTimeout) {
                scrollTimeout = requestAnimationFrame(() => {
                    updateActiveToc();
                    scrollTimeout = null;
                });
            }
        }, { passive: true });

        // Initial check on page load
        updateActiveToc();
    }

    // Copy link / Share handling
    const copyLinkBtn = document.getElementById('copyStoryLinkBtn');
    if (copyLinkBtn) {
        copyLinkBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            if (navigator.share) {
                try {
                    await navigator.share({
                        title: document.title,
                        url: window.location.href
                    });
                    return;
                } catch (err) {
                    // Fall back to clipboard if user dismissed or unsupported
                }
            }

            if (navigator.clipboard) {
                try {
                    await navigator.clipboard.writeText(window.location.href);
                    const originalText = copyLinkBtn.textContent;
                    copyLinkBtn.textContent = 'Copied!';
                    setTimeout(() => {
                        copyLinkBtn.textContent = originalText;
                    }, 2000);
                } catch (err) {
                    // ignore
                }
            }
        });
    }

    // =========================================================================
    // 6. Interactive FAQ Accordion, Live Search & Category Jump
    // =========================================================================
    const faqContainer = document.querySelector('.faq-column');
    if (faqContainer) {
        // Event delegation for accordion items
        faqContainer.addEventListener('click', (e) => {
            const btn = e.target.closest('.faq-question-btn');
            if (!btn) return;
            const currentItem = btn.closest('.faq-item');
            if (!currentItem) return;
            const collapse = currentItem.querySelector('.faq-answer-collapse');
            const isOpen = currentItem.classList.contains('active');

            // Close all other FAQ items in this specific section group
            const parentList = currentItem.closest('.faq-accordion-list');
            if (parentList) {
                const allItems = parentList.querySelectorAll('.faq-item');
                allItems.forEach(item => {
                    if (item !== currentItem && item.classList.contains('active')) {
                        item.classList.remove('active');
                        const itemBtn = item.querySelector('.faq-question-btn');
                        if (itemBtn) itemBtn.setAttribute('aria-expanded', 'false');
                        const itemCollapse = item.querySelector('.faq-answer-collapse');
                        if (itemCollapse) itemCollapse.style.maxHeight = null;
                    }
                });
            }

            // Toggle current item
            if (isOpen) {
                currentItem.classList.remove('active');
                btn.setAttribute('aria-expanded', 'false');
                if (collapse) collapse.style.maxHeight = null;
            } else {
                currentItem.classList.add('active');
                btn.setAttribute('aria-expanded', 'true');
                if (collapse) collapse.style.maxHeight = (collapse.scrollHeight + 40) + 'px';
            }
        });

        // Live Search within the FAQ independent container
        const faqSearchInput = document.getElementById('faqSearchInput');
        const faqSearchClear = document.getElementById('faqSearchClear');
        const scrollContainer = document.querySelector('.faq-accordion-scroll-container');
        const pillButtons = document.querySelectorAll('.faq-pill-btn');

        if (faqSearchInput) {
            faqSearchInput.addEventListener('input', (e) => {
                const query = e.target.value.trim().toLowerCase();
                if (faqSearchClear) faqSearchClear.style.display = query ? 'block' : 'none';

                const sectionGroups = document.querySelectorAll('.faq-section-group');
                sectionGroups.forEach(group => {
                    const items = group.querySelectorAll('.faq-item');
                    let groupMatchCount = 0;
                    items.forEach(item => {
                        const qText = item.querySelector('.faq-question-btn')?.textContent.toLowerCase() || '';
                        const aText = item.querySelector('.faq-answer-inner')?.textContent.toLowerCase() || '';
                        if (!query || qText.includes(query) || aText.includes(query)) {
                            item.style.display = '';
                            groupMatchCount++;
                        } else {
                            item.style.display = 'none';
                        }
                    });
                    group.style.display = (groupMatchCount > 0) ? '' : 'none';
                });
            });

            if (faqSearchClear) {
                faqSearchClear.addEventListener('click', () => {
                    faqSearchInput.value = '';
                    faqSearchClear.style.display = 'none';
                    faqSearchInput.dispatchEvent(new Event('input'));
                });
            }
        }

        // Quick Category Jump Pills
        if (pillButtons.length > 0 && scrollContainer) {
            pillButtons.forEach(pill => {
                pill.addEventListener('click', () => {
                    pillButtons.forEach(p => p.classList.remove('active'));
                    pill.classList.add('active');
                    const targetSecId = pill.getAttribute('data-target');
                    if (targetSecId === 'all') {
                        scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
                    } else {
                        const targetElem = document.getElementById(targetSecId);
                        if (targetElem) {
                            const offsetTop = targetElem.offsetTop - scrollContainer.offsetTop;
                            scrollContainer.scrollTo({ top: Math.max(0, offsetTop - 10), behavior: 'smooth' });
                        }
                    }
                });
            });
        }
    }

    // =========================================================================
    // =========================================================================
    // 7. Simplified Consultation Form (Service Dropdown & Dynamic Sub-Options)
    // =========================================================================
    const consultForm = document.getElementById('consultationForm');
    const serviceSelect = document.getElementById('consultService');
    const requirementSelect = document.getElementById('consultRequirement');
    const requirementLabel = document.getElementById('requirementLabel');
    const requirementPrefixIcon = document.getElementById('requirementPrefixIcon');
    const btnMainText = document.getElementById('btnMainText');

    const businessMeta = {
        'open_schooling': {
            name: 'Open Schooling',
            label: 'Select Open Schooling Program',
            icon: '<i class="fa-solid fa-graduation-cap fa-svg-host" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg></i>',
            btnText: 'Get Free Expert Counselling on WhatsApp',
            courses: [
                { val: 'Class 10th (Secondary) Admission & Coaching', text: 'Class 10th (Secondary) Admission & Coaching' },
                { val: 'Class 12th Senior Secondary (Science / Commerce / Arts)', text: 'Class 12th Senior Secondary (Science / Commerce / Arts)' },
                { val: 'On-Demand Examination (ODE - Fast Result)', text: 'On-Demand Examination (ODE - Fast Result)' },
                { val: 'Failed / Dropout Support (Stream 2 / TOC)', text: 'Failed / Dropout Support (Stream 2 / Credit Transfer)' },
                { val: 'Improvement Exam / Extra Subject Addition', text: 'Improvement Exam / Extra Subject Addition' },
                { val: 'General Open Schooling Consultation', text: 'General Open Schooling Consultation' }
            ]
        },
        'online_distance': {
            name: 'Online Distance',
            label: 'Select Degree / Course Level',
            icon: '<i class="fa-solid fa-building-columns fa-svg-host" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><polygon points="12 2 20 7 4 7"/></svg></i>',
            btnText: 'Get Free Expert Counselling on WhatsApp',
            courses: [
                { val: "Bachelor's Degree (BBA / BCA / B.Com / BA / B.Sc)", text: "Bachelor's Degree (BBA / BCA / B.Com / BA / B.Sc)" },
                { val: "Master's Degree (MBA / MCA / M.Com / MA / M.Sc)", text: "Master's Degree (MBA / MCA / M.Com / MA / M.Sc)" },
                { val: "Executive MBA for Working Adults", text: "Executive MBA (Fast-Track for Working Professionals)" },
                { val: "Post-Graduate & Professional Diplomas", text: "Post-Graduate & Professional Diplomas" },
                { val: "UGC-DEB University Selection & Fees Guidance", text: "UGC-DEB University Selection & Fees Guidance" },
                { val: "Credit Transfer & Lateral Entry Admission", text: "Credit Transfer & Lateral Entry Admission" }
            ]
        },
        'eng_med_admission': {
            name: 'Engineering and Medical Admission',
            label: 'Select Admission Stream / Quota',
            icon: '<i class="fa-solid fa-user-doctor fa-svg-host" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/><path d="M12 15v4M10 17h4"/></svg></i>',
            btnText: 'Get Free Expert Counselling on WhatsApp',
            courses: [
                { val: 'Engineering Admission (B.Tech / BE - Top Colleges)', text: 'Engineering Admission (B.Tech / BE - Top Colleges)' },
                { val: 'Medical Admission (MBBS / BDS / BAMS / BHMS)', text: 'Medical Admission (MBBS / BDS / BAMS / BHMS)' },
                { val: 'NEET & JEE Counseling & Cutoff Guidance', text: 'NEET & JEE Counseling & Cutoff Guidance' },
                { val: 'Management / Institutional Quota Counseling', text: 'Management / Institutional Quota Counseling' },
                { val: 'Direct Admission & Fee Structure Assistance', text: 'Direct Admission & Fee Structure Assistance' },
                { val: 'College Shortlisting & Verification Support', text: 'College Shortlisting & Verification Support' }
            ]
        },
        'career_counseling': {
            name: 'Career Counseling',
            label: 'Select Career Counseling Service',
            icon: '<i class="fa-solid fa-compass fa-svg-host" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg></i>',
            btnText: 'Get Free Expert Counselling on WhatsApp',
            courses: [
                { val: 'Post-10th Stream Selection Guidance', text: 'Post-10th Stream Selection Guidance' },
                { val: 'Post-12th Career Path & College Selection', text: 'Post-12th Career Path & College Selection' },
                { val: 'Higher Education & Career Switch Roadmap', text: 'Higher Education & Career Switch Roadmap' },
                { val: 'Psychometric & Aptitude Assessment', text: 'Psychometric & Aptitude Assessment' },
                { val: '1-on-1 Personalized Career Mentorship', text: '1-on-1 Personalized Career Mentorship' },
                { val: 'Study Abroad & Global Degree Counseling', text: 'Study Abroad & Global Degree Counseling' }
            ]
        },
        'dmit_report': {
            name: 'DMIT Report',
            label: 'Select DMIT Assessment Type',
            icon: '<i class="fa-solid fa-brain fa-svg-host" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.04z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.04z"/></svg></i>',
            btnText: 'Get Free Expert Counselling on WhatsApp',
            courses: [
                { val: 'Comprehensive DMIT Brain Mapping Analysis', text: 'Comprehensive DMIT Brain Mapping Analysis' },
                { val: 'Multiple Intelligence & Learning Style Test', text: 'Multiple Intelligence & Learning Style Test' },
                { val: 'Child & Student Potential Assessment (Age 4-18)', text: 'Child & Student Potential Assessment (Age 4-18)' },
                { val: 'Inborn Talents & Brain Dominance Report', text: 'Inborn Talents & Brain Dominance Report' },
                { val: 'Adult Career Strengths & Profiling', text: 'Adult Career Strengths & Profiling' },
                { val: 'Full DMIT Report with Expert Counseling Session', text: 'Full DMIT Report with Expert Counseling Session' }
            ]
        }
    };

    const serviceContainer = document.getElementById('serviceDropdownContainer');
    const serviceTrigger = document.getElementById('serviceDropdownTrigger');
    const serviceSelectedLabel = document.getElementById('serviceSelectedLabel');
    const serviceOptionsList = document.getElementById('serviceOptionsList');

    const requirementContainer = document.getElementById('requirementDropdownContainer');
    const requirementTrigger = document.getElementById('requirementDropdownTrigger');
    const requirementSelectedLabel = document.getElementById('requirementSelectedLabel');
    const requirementOptionsList = document.getElementById('requirementOptionsList');

    function selectRequirementOption(val, text) {
        if (requirementSelect) {
            requirementSelect.value = val;
        }
        if (requirementSelectedLabel) {
            requirementSelectedLabel.textContent = text;
        }
        if (requirementOptionsList) {
            const options = requirementOptionsList.querySelectorAll('.custom-select-option');
            options.forEach(opt => {
                const isMatch = opt.getAttribute('data-value') === val;
                opt.classList.toggle('active', isMatch);
                opt.setAttribute('aria-selected', isMatch ? 'true' : 'false');
            });
        }
        if (requirementContainer) {
            requirementContainer.classList.remove('open');
            if (requirementTrigger) requirementTrigger.setAttribute('aria-expanded', 'false');
        }
    }

    function updateServiceRequirements(serviceKey) {
        const meta = businessMeta[serviceKey] || businessMeta['open_schooling'];

        if (serviceSelect && serviceSelect.value !== serviceKey) {
            serviceSelect.value = serviceKey;
        }

        if (serviceSelectedLabel) {
            serviceSelectedLabel.textContent = meta.name;
        }

        // Highlight matching option in custom service options list
        if (serviceOptionsList) {
            const options = serviceOptionsList.querySelectorAll('.custom-select-option');
            options.forEach(opt => {
                const isMatch = opt.getAttribute('data-value') === serviceKey;
                opt.classList.toggle('active', isMatch);
                opt.setAttribute('aria-selected', isMatch ? 'true' : 'false');
            });
        }

        if (requirementLabel) {
            requirementLabel.innerHTML = `${meta.label} <span class="required-star">*</span>`;
        }
        if (requirementPrefixIcon) {
            requirementPrefixIcon.innerHTML = meta.icon;
        }
        if (btnMainText) {
            btnMainText.textContent = meta.btnText;
        }

        // Sync hidden native select
        if (requirementSelect) {
            requirementSelect.innerHTML = '';
            meta.courses.forEach(opt => {
                const optElem = document.createElement('option');
                optElem.value = opt.val;
                optElem.textContent = opt.text;
                requirementSelect.appendChild(optElem);
            });
            if (meta.courses.length > 0) {
                requirementSelect.value = meta.courses[0].val;
            }
        }

        // Set default requirement label
        if (requirementSelectedLabel && meta.courses.length > 0) {
            requirementSelectedLabel.textContent = meta.courses[0].text;
        }

        // Populate custom requirement options list
        if (requirementOptionsList) {
            requirementOptionsList.innerHTML = '';
            meta.courses.forEach((course, index) => {
                const li = document.createElement('li');
                li.className = `custom-select-option ${index === 0 ? 'active' : ''}`;
                li.setAttribute('data-value', course.val);
                li.setAttribute('role', 'option');
                li.setAttribute('aria-selected', index === 0 ? 'true' : 'false');
                li.innerHTML = `<span class="option-text">${course.text}</span><span class="option-check"><i class="fa-solid fa-check fa-svg-host" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg></i></span>`;

                li.addEventListener('click', (e) => {
                    e.stopPropagation();
                    selectRequirementOption(course.val, course.text);
                });

                requirementOptionsList.appendChild(li);
            });
        }
    }

    // Toggle service dropdown
    if (serviceTrigger && serviceContainer) {
        serviceTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (requirementContainer) {
                requirementContainer.classList.remove('open');
                if (requirementTrigger) requirementTrigger.setAttribute('aria-expanded', 'false');
            }
            const isOpen = serviceContainer.classList.toggle('open');
            serviceTrigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
    }

    // Toggle requirement dropdown
    if (requirementTrigger && requirementContainer) {
        requirementTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (serviceContainer) {
                serviceContainer.classList.remove('open');
                if (serviceTrigger) serviceTrigger.setAttribute('aria-expanded', 'false');
            }
            const isOpen = requirementContainer.classList.toggle('open');
            requirementTrigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
    }

    // Select service option
    if (serviceOptionsList) {
        const serviceOptions = serviceOptionsList.querySelectorAll('.custom-select-option');
        serviceOptions.forEach(opt => {
            opt.addEventListener('click', (e) => {
                e.stopPropagation();
                const serviceKey = opt.getAttribute('data-value');
                updateServiceRequirements(serviceKey);
                if (serviceContainer) {
                    serviceContainer.classList.remove('open');
                    if (serviceTrigger) serviceTrigger.setAttribute('aria-expanded', 'false');
                }
            });
        });
    }

    // Close any open custom dropdown on click outside
    document.addEventListener('click', (e) => {
        if (serviceContainer && !serviceContainer.contains(e.target)) {
            serviceContainer.classList.remove('open');
            if (serviceTrigger) serviceTrigger.setAttribute('aria-expanded', 'false');
        }
        if (requirementContainer && !requirementContainer.contains(e.target)) {
            requirementContainer.classList.remove('open');
            if (requirementTrigger) requirementTrigger.setAttribute('aria-expanded', 'false');
        }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (serviceContainer) {
                serviceContainer.classList.remove('open');
                if (serviceTrigger) serviceTrigger.setAttribute('aria-expanded', 'false');
            }
            if (requirementContainer) {
                requirementContainer.classList.remove('open');
                if (requirementTrigger) requirementTrigger.setAttribute('aria-expanded', 'false');
            }
        }
    });

    // Default initialization based on current page URL
    const pageUrl = window.location.pathname.toLowerCase();
    let initialService = 'open_schooling';
    if (pageUrl.includes('distance-learning') || pageUrl.includes('online-degree') || pageUrl.includes('graduation-while-working') || pageUrl.includes('ugc') || pageUrl.includes('online-mba') || pageUrl.includes('online-bba') || pageUrl.includes('online-bca')) {
        initialService = 'online_distance';
    } else if (pageUrl.includes('career-guidance') || pageUrl.includes('choosing-career') || pageUrl.includes('career-options')) {
        initialService = 'career_counseling';
    } else if (serviceSelect && serviceSelect.value) {
        initialService = serviceSelect.value;
    }
    updateServiceRequirements(initialService);

    let formStarted = false;
    let isSubmitting = false;
    function emitAnalyticsEvent(eventName, params) {
        if (typeof gtag === 'function') {
            gtag('event', eventName, {
                site_host: window.location.hostname,
                page_path: window.location.pathname,
                ...params
            });
        }
    }

    if (consultForm) {
        const nameInput = document.getElementById('consultName');
        const phoneInput = document.getElementById('consultPhone');
        const cityInput = document.getElementById('consultCity');
        const consentInput = document.getElementById('consultConsent');
        const consentLabel = consentInput ? consentInput.closest('.form-consent-label') : null;

        function getOrCreateErrorEl(containerEl, id) {
            let errEl = document.getElementById(id);
            if (!errEl && containerEl) {
                errEl = document.createElement('span');
                errEl.id = id;
                errEl.className = 'field-error';
                errEl.setAttribute('role', 'alert');
                errEl.setAttribute('aria-live', 'polite');
                containerEl.appendChild(errEl);
            }
            return errEl;
        }

        function setFieldState(controlEl, errorEl, message, visualEl) {
            const targetVisual = visualEl || controlEl;
            if (message) {
                if (targetVisual) targetVisual.classList.add('is-invalid');
                if (controlEl) {
                    controlEl.setAttribute('aria-invalid', 'true');
                    if (errorEl) controlEl.setAttribute('aria-describedby', errorEl.id);
                }
                if (errorEl) {
                    errorEl.textContent = message;
                    errorEl.classList.add('visible');
                }
                return false;
            } else {
                if (targetVisual) targetVisual.classList.remove('is-invalid');
                if (controlEl) {
                    controlEl.removeAttribute('aria-invalid');
                    controlEl.removeAttribute('aria-describedby');
                }
                if (errorEl) {
                    errorEl.textContent = '';
                    errorEl.classList.remove('visible');
                }
                return true;
            }
        }

        const serviceErrEl = getOrCreateErrorEl(serviceTrigger?.closest('.form-group'), 'consultServiceError');
        const reqErrEl = getOrCreateErrorEl(requirementTrigger?.closest('.form-group'), 'consultRequirementError');
        const nameErrEl = getOrCreateErrorEl(nameInput?.closest('.form-group'), 'consultNameError');
        const phoneErrEl = getOrCreateErrorEl(phoneInput?.closest('.form-group'), 'consultPhoneError');
        const cityErrEl = getOrCreateErrorEl(cityInput?.closest('.form-group'), 'consultCityError');
        const consentErrEl = getOrCreateErrorEl(consentInput?.closest('.form-consent-group'), 'consultConsentError');

        function validateName() {
            if (!nameInput) return true;
            const val = nameInput.value.trim();
            if (!val) {
                return setFieldState(nameInput, nameErrEl, 'Please enter your full name.');
            }
            const hasLetters = /[A-Za-z\u0900-\u097F\u0A80-\u0AFF]/.test(val);
            const validChars = /^[A-Za-z\u0900-\u097F\u0A80-\u0AFF .'-]{2,80}$/.test(val);
            if (val.length < 2 || !hasLetters || !validChars) {
                return setFieldState(nameInput, nameErrEl, 'Enter a valid name (at least 2 letters, no numbers).');
            }
            return setFieldState(nameInput, nameErrEl, '');
        }

        function validatePhone() {
            if (!phoneInput) return true;
            const raw = phoneInput.value.trim();
            if (!raw) {
                return setFieldState(phoneInput, phoneErrEl, 'Please enter your WhatsApp number.');
            }
            const cleaned = raw.replace(/[\s().-]/g, '');
            let valid = false;
            if (cleaned.startsWith('+')) {
                if (cleaned.startsWith('+91')) {
                    const local = cleaned.slice(3);
                    valid = /^[6-9]\d{9}$/.test(local) && !/^(.)\1{9}$/.test(local);
                } else {
                    valid = /^\+[1-9]\d{7,14}$/.test(cleaned);
                }
            } else {
                let local = cleaned;
                if (local.startsWith('91') && local.length === 12) local = local.slice(2);
                else if (local.startsWith('0') && local.length === 11) local = local.slice(1);
                valid = /^[6-9]\d{9}$/.test(local) && !/^(.)\1{9}$/.test(local);
            }
            if (!valid) {
                return setFieldState(phoneInput, phoneErrEl, 'Enter a valid 10-digit WhatsApp mobile number (e.g. 9876543210).');
            }
            return setFieldState(phoneInput, phoneErrEl, '');
        }

        function validateCity() {
            if (!cityInput) return true;
            const val = cityInput.value.trim();
            if (!val) return setFieldState(cityInput, cityErrEl, '');
            const hasLetters = /[A-Za-z\u0900-\u097F\u0A80-\u0AFF]/.test(val);
            const validChars = /^[A-Za-z\u0900-\u097F\u0A80-\u0AFF ,.'-]{2,60}$/.test(val);
            if (val.length < 2 || !hasLetters || !validChars) {
                return setFieldState(cityInput, cityErrEl, 'Enter a valid city or state name (letters only).');
            }
            return setFieldState(cityInput, cityErrEl, '');
        }

        function validateConsent() {
            if (!consentInput) return true;
            if (!consentInput.checked) {
                return setFieldState(consentInput, consentErrEl, 'Please confirm your consent and accept the Privacy Policy & Terms.', consentLabel);
            }
            return setFieldState(consentInput, consentErrEl, '', consentLabel);
        }

        function validateServiceAndReq() {
            const sOk = Boolean(serviceSelect && serviceSelect.value && businessMeta[serviceSelect.value]);
            const rOk = Boolean(requirementSelect && requirementSelect.value);
            setFieldState(serviceTrigger, serviceErrEl, sOk ? '' : 'Please select a service.');
            setFieldState(requirementTrigger, reqErrEl, rOk ? '' : 'Please select a programme or requirement.');
            return sOk && rOk;
        }

        if (nameInput) {
            nameInput.addEventListener('blur', validateName);
            nameInput.addEventListener('input', () => {
                if (nameInput.classList.contains('is-invalid')) validateName();
            });
        }
        if (phoneInput) {
            phoneInput.addEventListener('blur', validatePhone);
            phoneInput.addEventListener('input', () => {
                if (phoneInput.classList.contains('is-invalid')) validatePhone();
            });
        }
        if (cityInput) {
            cityInput.addEventListener('blur', validateCity);
            cityInput.addEventListener('input', () => {
                if (cityInput.classList.contains('is-invalid')) validateCity();
            });
        }
        if (consentInput) {
            consentInput.addEventListener('change', validateConsent);
        }

        consultForm.addEventListener('focusin', () => {
            if (!formStarted) {
                formStarted = true;
                emitAnalyticsEvent('form_start', { form_id: 'consultationForm' });
            }
        });

        consultForm.addEventListener('submit', (e) => {
            e.preventDefault();
            if (isSubmitting) return;

            const srOk = validateServiceAndReq();
            const nOk = validateName();
            const pOk = validatePhone();
            const cOk = validateCity();
            const conOk = validateConsent();

            const serviceKey = serviceSelect ? serviceSelect.value : 'open_schooling';
            const meta = businessMeta[serviceKey] || businessMeta['open_schooling'];
            const serviceLabel = meta.name;

            if (!srOk || !nOk || !pOk || !cOk || !conOk) {
                const invalidFields = [];
                if (!srOk) invalidFields.push('service_requirement');
                if (!nOk) invalidFields.push('name');
                if (!pOk) invalidFields.push('phone');
                if (!cOk) invalidFields.push('city');
                if (!conOk) invalidFields.push('consent');
                emitAnalyticsEvent('form_error', {
                    error_type: invalidFields.join(','),
                    service: serviceLabel
                });

                const firstInvalid = !nOk ? nameInput
                    : !pOk ? phoneInput
                    : !cOk ? cityInput
                    : !conOk ? consentInput
                    : serviceTrigger;
                if (firstInvalid) firstInvalid.focus();
                return;
            }

            isSubmitting = true;
            const name = nameInput ? nameInput.value.trim() : '';
            const phone = phoneInput ? phoneInput.value.trim() : '';
            const requirement = requirementSelect && requirementSelect.value
                ? requirementSelect.value
                : 'General Inquiry';
            const city = cityInput && cityInput.value.trim() ? cityInput.value.trim() : 'Surat';

            const waText =
                `👋 *Hello EDYOUCATE Team!*
I would like a consultation from your blog:

👤 *Full Name:* ${name}
📱 *Phone / WhatsApp:* ${phone}
🏢 *Service:* ${serviceLabel}
🎯 *Requirement / Program:* ${requirement}
📍 *City / Location:* ${city}

Please connect with me with complete details and admission guidance. Thank you!`;

            const waUrl = `https://wa.me/918866230077?text=${encodeURIComponent(waText)}`;

            // Track non-PII intent click only after validation passes (confirmed Lead requires CRM/backend webhook verification)
            emitAnalyticsEvent('whatsapp_click', {
                link_target: 'consultation_form',
                service: serviceLabel,
                requirement: requirement
            });

            if (window.__edyoucateConsent && window.__edyoucateConsent.marketing && typeof fbq === 'function') {
                fbq('track', 'Contact', {
                    content_name: serviceLabel,
                    content_category: requirement
                });
            }

            window.open(waUrl, '_blank', 'noopener,noreferrer');

            const submitBtn = consultForm.querySelector('.consult-submit-btn');
            if (submitBtn) {
                const originalHtml = submitBtn.innerHTML;
                submitBtn.innerHTML = '<span class="btn-wa-icon"><i class="fa-solid fa-check fa-svg-host" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg></i></span><span class="btn-text-content"><span class="btn-main-text">Opening WhatsApp...</span><span class="btn-sub-text">Redirecting to counselor</span></span>';
                submitBtn.disabled = true;
                setTimeout(() => {
                    submitBtn.innerHTML = originalHtml;
                    submitBtn.disabled = false;
                    isSubmitting = false;
                }, 3500);
            } else {
                isSubmitting = false;
            }
        });
    }

    // Track outbound WhatsApp and phone intent clicks (PII-free, debounced against double-clicks)
    let lastOutboundEventAt = 0;
    document.addEventListener('click', (e) => {
        const anchor = e.target.closest('a[href]');
        if (!anchor) return;
        const href = anchor.getAttribute('href') || '';
        const now = Date.now();
        if (now - lastOutboundEventAt < 400) return;

        if (href.startsWith('https://wa.me/') || href.startsWith('https://whatsapp.com/')) {
            lastOutboundEventAt = now;
            emitAnalyticsEvent('whatsapp_click', {
                link_target: href.includes('whatsapp.com/channel') ? 'channel' : 'direct_chat'
            });
        } else if (href.startsWith('tel:')) {
            lastOutboundEventAt = now;
            const office = href.includes('8866230088') ? 'kamrej' : 'surat';
            emitAnalyticsEvent('click_to_call', { office });
        }
    });

    // =========================================================================
    // 8. Privacy & Cookie Consent Banner (Google Consent Mode v2 + Optional Tags)
    // =========================================================================
    const CONSENT_KEY = 'edyoucate_consent_v1';

    function getSavedConsent() {
        try {
            const raw = localStorage.getItem(CONSENT_KEY);
            if (!raw) return { hasSaved: false, analytics: false, marketing: false };
            if (raw === 'granted') return { hasSaved: true, analytics: true, marketing: false };
            if (raw === 'denied') return { hasSaved: true, analytics: false, marketing: false };
            if (raw.charAt(0) === '{') {
                const parsed = JSON.parse(raw);
                return {
                    hasSaved: true,
                    analytics: parsed && parsed.analytics === true,
                    marketing: parsed && parsed.marketing === true
                };
            }
        } catch (err) {
            // Ignore storage restrictions
        }
        return { hasSaved: false, analytics: false, marketing: false };
    }

    function expireCookiesByPrefixes(prefixes) {
        if (!document.cookie) return;
        const hostParts = window.location.hostname ? window.location.hostname.split('.') : [];
        const domains = [''];
        if (hostParts.length >= 2) {
            domains.push(window.location.hostname);
            domains.push('.' + hostParts.slice(-2).join('.'));
        }
        const pairs = document.cookie.split(';');
        for (const pair of pairs) {
            const name = pair.split('=')[0].trim();
            if (!name) continue;
            if (prefixes.some(prefix => name === prefix || name.startsWith(prefix))) {
                for (const d of domains) {
                    const domAttr = d ? `; domain=${d}` : '';
                    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domAttr}`;
                }
            }
        }
    }

    function applyConsentPreferences(prefs) {
        const analytics = !!(prefs && prefs.analytics);
        const marketing = !!(prefs && prefs.marketing);
        const record = { analytics, marketing, updatedAt: new Date().toISOString() };
        try {
            localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
        } catch (err) {
            // Ignore storage restrictions
        }
        window.__edyoucateConsent = { analytics, marketing };

        if (typeof gtag === 'function') {
            gtag('consent', 'update', {
                ad_storage: marketing ? 'granted' : 'denied',
                ad_user_data: marketing ? 'granted' : 'denied',
                ad_personalization: marketing ? 'granted' : 'denied',
                analytics_storage: analytics ? 'granted' : 'denied'
            });
        }
        if (typeof window.clarity === 'function') {
            window.clarity('consentv2', {
                ad_Storage: marketing ? 'granted' : 'denied',
                analytics_Storage: analytics ? 'granted' : 'denied'
            });
        }
        if (!analytics) {
            expireCookiesByPrefixes(['_clck', '_clsk', '_ga', '_gid', '_gat']);
        }
        if (marketing) {
            if (typeof window.__loadMarketingTags === 'function' && !window.__marketingTagsLoaded) {
                window.__loadMarketingTags();
            } else if (typeof window.fbq === 'function') {
                window.fbq('consent', 'grant');
            }
        } else {
            if (typeof window.fbq === 'function') {
                window.fbq('consent', 'revoke');
            }
            expireCookiesByPrefixes(['_fbp', '_fbc']);
        }

        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
            event: 'consent_update',
            analytics_consent: analytics ? 'granted' : 'denied',
            marketing_consent: marketing ? 'granted' : 'denied'
        });
    }

    function showConsentBanner(openPreferences = false) {
        const existing = document.getElementById('cookieConsentBanner');
        if (existing) existing.remove();
        const saved = getSavedConsent();

        const banner = document.createElement('div');
        banner.id = 'cookieConsentBanner';
        banner.className = 'cookie-consent-banner';
        banner.setAttribute('role', 'dialog');
        banner.setAttribute('aria-label', 'Cookie and privacy preferences');

        const detailsMarkup = `
            <div class="cookie-consent-options">
                <label class="consent-toggle-label consent-toggle-locked">
                    <input type="checkbox" checked disabled>
                    <span><strong>Essential</strong> (Always active)</span>
                </label>
                <label class="consent-toggle-label">
                    <input type="checkbox" id="consentAnalyticsToggle" ${saved.analytics ? 'checked' : ''}>
                    <span><strong>Analytics</strong> (GA4 &amp; Clarity)</span>
                </label>
                <label class="consent-toggle-label">
                    <input type="checkbox" id="consentMarketingToggle" ${saved.marketing ? 'checked' : ''}>
                    <span><strong>Marketing</strong> (Meta Pixel)</span>
                </label>
            </div>
            <div class="cookie-consent-save-row">
                <button type="button" class="consent-btn-primary" id="consentSaveBtn">Save preferences</button>
            </div>`;

        banner.innerHTML = `
            <div class="cookie-consent-content">
                <div class="cookie-consent-top">
                    <p>We use essential cookies to keep the site working and optional cookies with your consent. <a href="/privacy-policy.html">Privacy Policy</a></p>
                    <div class="cookie-consent-actions">
                        <button type="button" class="consent-link-btn" id="consentCustomizeBtn" aria-expanded="${openPreferences ? 'true' : 'false'}" aria-controls="cookieConsentDetails">Manage preferences</button>
                        <button type="button" class="consent-btn-secondary" id="consentRejectBtn">Reject optional</button>
                        <button type="button" class="consent-btn-primary" id="consentAcceptAllBtn">Accept all</button>
                    </div>
                </div>
                <div class="cookie-consent-details" id="cookieConsentDetails"${openPreferences ? '' : ' hidden'}></div>
            </div>`;
        document.body.appendChild(banner);

        const customizeBtn = document.getElementById('consentCustomizeBtn');
        const detailsEl = document.getElementById('cookieConsentDetails');

        function mountPreferencesPanel() {
            if (!detailsEl.hasChildNodes()) {
                detailsEl.innerHTML = detailsMarkup;
                document.getElementById('consentSaveBtn').addEventListener('click', () => {
                    const analyticsToggle = document.getElementById('consentAnalyticsToggle');
                    const marketingToggle = document.getElementById('consentMarketingToggle');
                    applyConsentPreferences({
                        analytics: !!(analyticsToggle && analyticsToggle.checked),
                        marketing: !!(marketingToggle && marketingToggle.checked)
                    });
                    banner.remove();
                });
            }
            detailsEl.removeAttribute('hidden');
            customizeBtn.setAttribute('aria-expanded', 'true');
        }

        if (openPreferences) {
            mountPreferencesPanel();
        }

        customizeBtn.addEventListener('click', () => {
            if (detailsEl.hasAttribute('hidden')) {
                mountPreferencesPanel();
            } else {
                detailsEl.setAttribute('hidden', '');
                detailsEl.innerHTML = '';
                customizeBtn.setAttribute('aria-expanded', 'false');
            }
        });

        document.getElementById('consentRejectBtn').addEventListener('click', () => {
            applyConsentPreferences({ analytics: false, marketing: false });
            banner.remove();
        });
        document.getElementById('consentAcceptAllBtn').addEventListener('click', () => {
            applyConsentPreferences({ analytics: true, marketing: true });
            banner.remove();
        });
    }

    const initialConsent = getSavedConsent();
    if (!initialConsent.hasSaved) {
        showConsentBanner(false);
    }

    const manageConsentBtn = document.getElementById('manageConsentBtn');
    if (manageConsentBtn) {
        manageConsentBtn.addEventListener('click', () => showConsentBanner(true));
    }
});

