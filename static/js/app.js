// ==========================================================================
// App State
// ==========================================================================
let state = {
    releases: [],
    filteredReleases: [],
    currentFilter: 'all',
    searchQuery: '',
    layoutMode: 'timeline',
    activeTweetRelease: null,
    activeTweetTemplate: 'standard'
};

// ==========================================================================
// DOM Elements
// ==========================================================================
const DOM = {
    btnRefresh: document.getElementById('btn-refresh'),
    cacheStatus: document.getElementById('cache-status'),
    statusText: document.getElementById('status-text'),
    searchInput: document.getElementById('search-input'),
    searchClear: document.getElementById('search-clear'),
    btnViewTimeline: document.getElementById('btn-view-timeline'),
    btnViewGrid: document.getElementById('btn-view-grid'),
    filterTabs: document.querySelectorAll('.filter-tab'),
    notesList: document.getElementById('notes-list'),
    loadingSkeleton: document.getElementById('loading-skeleton'),
    emptyState: document.getElementById('empty-state'),
    btnResetFilters: document.getElementById('btn-reset-filters'),
    
    // Tweet Modal Elements
    tweetModal: document.getElementById('tweet-modal'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCount: document.getElementById('char-count'),
    charProgress: document.getElementById('char-progress'),
    charCountContainer: document.querySelector('.char-count-container'),
    templateButtons: document.querySelectorAll('.template-btn'),
    modalClose: document.getElementById('modal-close'),
    modalCancel: document.getElementById('modal-cancel'),
    btnTweetSend: document.getElementById('btn-tweet-send'),
    originalPreview: document.getElementById('original-preview-content')
};

// Progress ring circumference (2 * PI * r) where r = 10
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * 10;

// ==========================================================================
// Initialization & Event Listeners
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Progress Ring
    DOM.charProgress.style.strokeDasharray = PROGRESS_CIRCUMFERENCE;
    DOM.charProgress.style.strokeDashoffset = PROGRESS_CIRCUMFERENCE;
    
    // Fetch initial data
    fetchData(false);

    // Event: Refresh Button
    DOM.btnRefresh.addEventListener('click', () => {
        fetchData(true);
    });

    // Event: Search Input
    DOM.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.trim().toLowerCase();
        toggleClearSearchButton();
        filterAndRender();
    });

    // Event: Clear Search
    DOM.searchClear.addEventListener('click', () => {
        DOM.searchInput.value = '';
        state.searchQuery = '';
        toggleClearSearchButton();
        filterAndRender();
        DOM.searchInput.focus();
    });

    // Event: Layout Toggles
    DOM.btnViewTimeline.addEventListener('click', () => {
        switchLayout('timeline');
    });
    DOM.btnViewGrid.addEventListener('click', () => {
        switchLayout('grid');
    });

    // Event: Category Filter Tabs
    DOM.filterTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            DOM.filterTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            state.currentFilter = tab.getAttribute('data-category');
            filterAndRender();
        });
    });

    // Event: Reset Filters (from empty state)
    DOM.btnResetFilters.addEventListener('click', resetFilters);

    // Event: Tweet Modal Textarea Input
    DOM.tweetTextarea.addEventListener('input', () => {
        updateTweetCharCount();
    });

    // Event: Tweet Modal Template Selection
    DOM.templateButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            DOM.templateButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.activeTweetTemplate = btn.getAttribute('data-template');
            
            if (state.activeTweetRelease) {
                const text = generateTweetText(state.activeTweetRelease, state.activeTweetTemplate);
                DOM.tweetTextarea.value = text;
                updateTweetCharCount();
            }
        });
    });

    // Event: Modal Close/Cancel
    DOM.modalClose.addEventListener('click', closeTweetModal);
    DOM.modalCancel.addEventListener('click', closeTweetModal);
    DOM.tweetModal.addEventListener('click', (e) => {
        if (e.target === DOM.tweetModal) closeTweetModal();
    });

    // Event: Share to X
    DOM.btnTweetSend.addEventListener('click', sendTweet);
});

// ==========================================================================
// Core Functions
// ==========================================================================

async function fetchData(forceRefresh = false) {
    // Show loading UI
    DOM.btnRefresh.classList.add('loading');
    DOM.btnRefresh.disabled = true;
    DOM.notesList.style.display = 'none';
    DOM.emptyState.style.display = 'none';
    DOM.loadingSkeleton.style.display = 'block';
    
    const statusDot = DOM.cacheStatus.querySelector('.status-dot');
    statusDot.classList.add('loading');
    DOM.statusText.textContent = forceRefresh ? "Fetching latest feed..." : "Loading release notes...";

    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Server returned ${response.status}`);
        
        const result = await response.json();
        
        if (result.status === 'error') {
            throw new Error(result.error);
        }
        
        state.releases = result.updates;
        
        // Update status text
        DOM.statusText.textContent = `Feed updated: ${result.last_updated} (${result.source === 'live' ? 'Fresh' : 'Cached'})`;
        statusDot.className = 'status-dot'; // Reset class
        
        // Update Tab Category Counts
        updateTabCounts();
        
        // Render
        filterAndRender();

    } catch (error) {
        console.error("Failed to fetch release notes:", error);
        DOM.statusText.textContent = `Error loading notes: ${error.message}`;
        statusDot.style.backgroundColor = 'var(--color-breaking)';
        statusDot.style.boxShadow = '0 0 8px var(--color-breaking)';
        
        // Create an error card or show empty state with error message
        DOM.notesList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon" style="color: var(--color-breaking)">⚠️</div>
                <h3>Failed to load release notes</h3>
                <p>${error.message}</p>
                <button onclick="fetchData(true)" class="btn-primary">Try Again</button>
            </div>
        `;
        DOM.loadingSkeleton.style.display = 'none';
        DOM.notesList.style.display = 'block';
    } finally {
        DOM.btnRefresh.classList.remove('loading');
        DOM.btnRefresh.disabled = false;
    }
}

function updateTabCounts() {
    const counts = {
        all: state.releases.length,
        Feature: 0,
        Change: 0,
        Breaking: 0,
        Announcement: 0,
        Issue: 0
    };
    
    state.releases.forEach(r => {
        if (counts.hasOwnProperty(r.category)) {
            counts[r.category]++;
        } else {
            // General or other categories
            counts['all']++;
        }
    });

    document.getElementById('count-all').textContent = counts.all;
    document.getElementById('count-feature').textContent = counts.Feature;
    document.getElementById('count-change').textContent = counts.Change;
    document.getElementById('count-breaking').textContent = counts.Breaking;
    document.getElementById('count-announcement').textContent = counts.Announcement;
    document.getElementById('count-issue').textContent = counts.Issue;
}

function toggleClearSearchButton() {
    if (state.searchQuery) {
        DOM.searchClear.style.display = 'block';
    } else {
        DOM.searchClear.style.display = 'none';
    }
}

function switchLayout(mode) {
    if (state.layoutMode === mode) return;
    
    state.layoutMode = mode;
    
    if (mode === 'timeline') {
        DOM.btnViewTimeline.classList.add('active');
        DOM.btnViewGrid.classList.remove('active');
        DOM.notesList.className = 'notes-list timeline-view';
    } else {
        DOM.btnViewTimeline.classList.remove('active');
        DOM.btnViewGrid.classList.add('active');
        DOM.notesList.className = 'notes-list grid-view';
    }
    
    render();
}

function resetFilters() {
    DOM.searchInput.value = '';
    state.searchQuery = '';
    toggleClearSearchButton();
    
    DOM.filterTabs.forEach(t => t.classList.remove('active'));
    document.querySelector('[data-category="all"]').classList.add('active');
    state.currentFilter = 'all';
    
    filterAndRender();
}

// ==========================================================================
// Filtering & Rendering
// ==========================================================================

function filterAndRender() {
    state.filteredReleases = state.releases.filter(item => {
        // Tab Category Filter
        const matchesCategory = state.currentFilter === 'all' || item.category === state.currentFilter;
        
        // Search Query Filter
        let matchesSearch = true;
        if (state.searchQuery) {
            const dateStr = item.date.toLowerCase();
            const categoryStr = item.category.toLowerCase();
            const bodyStr = item.body.toLowerCase();
            const query = state.searchQuery;
            
            matchesSearch = dateStr.includes(query) || 
                            categoryStr.includes(query) || 
                            bodyStr.includes(query);
        }
        
        return matchesCategory && matchesSearch;
    });

    render();
}

function render() {
    DOM.loadingSkeleton.style.display = 'none';
    
    if (state.filteredReleases.length === 0) {
        DOM.notesList.style.display = 'none';
        DOM.emptyState.style.display = 'block';
        return;
    }
    
    DOM.emptyState.style.display = 'none';
    DOM.notesList.style.display = state.layoutMode === 'timeline' ? 'block' : 'grid';

    if (state.layoutMode === 'grid') {
        renderGridView();
    } else {
        renderTimelineView();
    }
}

function renderGridView() {
    DOM.notesList.innerHTML = state.filteredReleases.map(release => createCardHTML(release)).join('');
}

function renderTimelineView() {
    // Group updates by date
    const groups = {};
    state.filteredReleases.forEach(release => {
        if (!groups[release.date]) {
            groups[release.date] = [];
        }
        groups[release.date].push(release);
    });

    let html = '';
    for (const date in groups) {
        const cardsHtml = groups[date].map(release => createCardHTML(release)).join('');
        html += `
            <div class="timeline-group">
                <div class="timeline-date-header">
                    <span>${date}</span>
                    <span class="badge-tech" style="font-size: 10px; padding: 2px 6px;">${groups[date].length} update${groups[date].length > 1 ? 's' : ''}</span>
                </div>
                <div class="timeline-cards">
                    ${cardsHtml}
                </div>
            </div>
        `;
    }
    
    DOM.notesList.innerHTML = html;
}

function createCardHTML(release) {
    return `
        <div class="release-card animate-card" data-category="${release.category}" id="card-${release.id}">
            <div class="card-header">
                <div class="card-meta">
                    <span class="badge-category">${release.category}</span>
                    <span class="card-date">${release.date}</span>
                </div>
            </div>
            
            <div class="card-body">
                ${release.body}
            </div>
            
            <div class="card-actions">
                <button class="btn-card-action btn-tweet-action" onclick="openTweetModal('${release.id}')" title="Tweet about this update">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                </button>
                ${release.link ? `
                <a href="${release.link}" target="_blank" class="btn-card-action btn-link-action" title="View original release notes documentation">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                        <polyline points="15 3 21 3 21 9"></polyline>
                        <line x1="10" y1="14" x2="21" y2="3"></line>
                    </svg>
                </a>` : ''}
            </div>
        </div>
    `;
}

// ==========================================================================
// Tweet Composer & Web Intent
// ==========================================================================

function openTweetModal(id) {
    const release = state.releases.find(r => r.id === id);
    if (!release) return;

    state.activeTweetRelease = release;
    state.activeTweetTemplate = 'standard';

    // Reset template buttons active state
    DOM.templateButtons.forEach(btn => {
        if (btn.getAttribute('data-template') === 'standard') {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Populate preview box
    DOM.originalPreview.textContent = release.text;

    // Generate tweet text
    const text = generateTweetText(release, 'standard');
    DOM.tweetTextarea.value = text;
    
    // Update character count
    updateTweetCharCount();

    // Show modal
    DOM.tweetModal.classList.add('open');
    DOM.tweetModal.style.display = 'flex';
    DOM.tweetTextarea.focus();
}

function closeTweetModal() {
    DOM.tweetModal.classList.remove('open');
    setTimeout(() => {
        DOM.tweetModal.style.display = 'none';
        state.activeTweetRelease = null;
    }, 250);
}

function generateTweetText(release, template) {
    const date = release.date;
    const cat = release.category;
    const link = release.link || 'https://cloud.google.com/bigquery/docs/release-notes';
    
    // Twitter counts any URL as exactly 23 characters (t.co redirection)
    const urlLength = 23;
    
    // Compute prefix and suffix based on template
    let prefix = '';
    let suffix = '';
    
    if (template === 'standard') {
        prefix = `BigQuery Update (${date}): `;
        suffix = `\n\nRead more: ${link}`;
    } else if (template === 'highlight') {
        const emoji = getCategoryEmoji(cat);
        prefix = `${emoji} BigQuery ${cat} Alert! `;
        suffix = `\n\nCheck it out: ${link}`;
    } else if (template === 'short') {
        prefix = '';
        suffix = ` #BigQuery\n${link}`;
    }

    // Characters left for the actual body text
    // 280 - prefix.length - urlLength - (suffix_without_url).length
    const suffixWithoutUrl = suffix.replace(link, '');
    const maxBodyLength = 280 - prefix.length - urlLength - suffixWithoutUrl.length - 4; // 4 extra chars buffer for "..."

    let bodyText = release.text;
    if (bodyText.length > maxBodyLength) {
        // Truncate at word boundary
        let truncated = bodyText.substring(0, maxBodyLength);
        const lastSpace = truncated.lastIndexOf(' ');
        if (lastSpace > 0) {
            truncated = truncated.substring(0, lastSpace);
        }
        bodyText = truncated + '...';
    }

    // Construct final tweet output (we construct with real link for textarea, 
    // but the count system counts it properly with the 23 chars rule)
    if (template === 'standard') {
        return `BigQuery Update (${date}): ${bodyText}\n\nRead more: ${link}`;
    } else if (template === 'highlight') {
        const emoji = getCategoryEmoji(cat);
        return `${emoji} BigQuery ${cat} Alert! ${bodyText}\n\nCheck it out: ${link}`;
    } else if (template === 'short') {
        return `${bodyText} #BigQuery\n${link}`;
    }
}

function getCategoryEmoji(category) {
    switch (category) {
        case 'Feature': return '🚀';
        case 'Change': return '🔄';
        case 'Breaking': return '⚠️';
        case 'Announcement': return '📢';
        case 'Issue': return '🐛';
        default: return '📊';
    }
}

function updateTweetCharCount() {
    const rawText = DOM.tweetTextarea.value;
    
    // Twitter's character count logic counts URLs as 23 characters regardless of actual length
    const linkRegex = /(https?:\/\/[^\s]+)/g;
    let urlCount = 0;
    let textWithoutUrls = rawText.replace(linkRegex, () => {
        urlCount++;
        return '';
    });
    
    const calculatedLength = textWithoutUrls.length + (urlCount * 23);
    
    DOM.charCount.textContent = calculatedLength;

    // Visual Indicator (Progress Ring)
    const percentage = Math.min(100, (calculatedLength / 280) * 100);
    const strokeDashoffset = PROGRESS_CIRCUMFERENCE - (percentage / 100) * PROGRESS_CIRCUMFERENCE;
    DOM.charProgress.style.strokeDashoffset = strokeDashoffset;

    // Warning / Danger Threshold Color Coding
    DOM.charCountContainer.className = 'char-count-container';
    
    if (calculatedLength > 280) {
        DOM.charCountContainer.classList.add('danger');
        DOM.btnTweetSend.disabled = true;
    } else if (calculatedLength >= 260) {
        DOM.charCountContainer.classList.add('warning');
        DOM.btnTweetSend.disabled = false;
    } else {
        DOM.btnTweetSend.disabled = false;
    }
    
    // Disable send if empty
    if (calculatedLength === 0 || rawText.trim() === '') {
        DOM.btnTweetSend.disabled = true;
    }
}

function sendTweet() {
    const tweetText = DOM.tweetTextarea.value;
    if (!tweetText) return;
    
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(twitterIntentUrl, '_blank');
    closeTweetModal();
}
