import { EventBus } from './event-bus.js';

let currentNavId = 0;

export function initSPA() {
    if (window.spaInitialized) return;
    window.spaInitialized = true;

    window.spaNavigate = async (url, pushState = true) => {
        const navId = ++currentNavId;
        try {
            // Unbind active page listeners to prevent ghosting
            EventBus.clearGroup('page:');
            if (EventBus.listeners['dataUpdated']) EventBus.listeners['dataUpdated'] = [];

            const response = await fetch(url);
            if (navId !== currentNavId) return; // Prevent rapid click race conditions!
            
            if (!response.ok) throw new Error('Page not found');
            const text = await response.text();
            
            const parser = new DOMParser();
            const doc = parser.parseFromString(text, 'text/html');
            
            const newContent = doc.querySelector('.admin-content');
            if (!newContent) {
                window.location.assign(url);
                return;
            }
            
            // Swap content
            document.querySelector('.admin-content').innerHTML = newContent.innerHTML;
            
            if (window.lucide) {
                window.lucide.createIcons();
            }
            
            const pageName = url.split('/').pop().replace('.html', '');
            if (window.adminUI) {
                window.adminUI.activePage = pageName;
                window.adminUI.updateActiveLink(); 
                document.title = doc.title;
            }
            
            if (pushState) window.history.pushState({ page: url }, '', url);

            // Wait for browser to commit DOM updates before calling scripts!
            requestAnimationFrame(() => {
                setTimeout(async () => {
                    await loadPageLogic(pageName);
                }, 0);
            });

        } catch (e) {
            console.error("SPA failed", e);
            window.location.assign(url);
        }
    };

    document.addEventListener('click', async (e) => {
        const link = e.target.closest('a.nav-item, a[href$=".html"]');
        if (!link) return;
        
        const href = link.getAttribute('href');
        // Ignore external, empty, or relative up
        if (!href || href === '#' || href.startsWith('http') || href.startsWith('../')) return;

        e.preventDefault();
        await window.spaNavigate(href);
    });

    window.addEventListener('popstate', async (e) => {
        if (e.state && e.state.page) {
            await window.spaNavigate(e.state.page, false);
        } else {
            window.location.reload();
        }
    });

    // Cleanup when leaving entirely
    window.addEventListener('beforeunload', () => {
        EventBus.clearGroup('page:');
    });

    // Cross-tab auto-refresh guarantee
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            EventBus.emit('dataUpdated', { source: 'tab_focus' });
        }
    });
}

export async function loadPageLogic(pageName) {
    try {
        const module = await import(`./pages/${pageName}.js`);
        if (module.render) {
            await module.render();
        }
    } catch (e) {
        console.warn(`Error compiling module ${pageName} or missing module`, e);
    }
}
