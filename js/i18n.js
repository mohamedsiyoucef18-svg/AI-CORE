// i18n.js
export const translations = {
    en: {
        "nav_home": "Home",
        "nav_computers": "Computers",
        "nav_admin": "Admin Login",
        "hero_title": "WELCOME TO THE FUTURE",
        "hero_subtitle": "Discover a legacy of practical innovation and technical excellence designed for global industry challenges.",
        "btn_start": "LET'S START",
        "comp_title": "High-Performance Systems",
        "comp_subtitle": "Engineered for next-generation applications and extreme computing.",
        "btn_buy": "Buy",
        "btn_details": "Details",
        "no_systems": "No systems available at the moment."
    },
    fr: {
        "nav_home": "Accueil",
        "nav_computers": "Ordinateurs",
        "nav_admin": "Connexion Admin",
        "hero_title": "BIENVENUE DANS LE FUTUR",
        "hero_subtitle": "Découvrez un héritage d'innovation pratique et d'excellence technique conçu pour les défis industriels mondiaux.",
        "btn_start": "COMMENCER",
        "comp_title": "Systèmes Haute Performance",
        "comp_subtitle": "Conçu pour les applications de nouvelle génération et le calcul extrême.",
        "btn_buy": "Acheter",
        "btn_details": "Détails",
        "no_systems": "Aucun système disponible pour le moment."
    },
    ar: {
        "nav_home": "الرئيسية",
        "nav_computers": "الحواسيب",
        "nav_admin": "دخول المسؤول",
        "hero_title": "مرحباً بك في المستقبل",
        "hero_subtitle": "اكتشف إرثاً من الابتكار العملي والتميز التقني المصمم لتحديات الصناعة العالمية.",
        "btn_start": "ابدأ الآن",
        "comp_title": "أنظمة عالية الأداء",
        "comp_subtitle": "مصممة لتطبيقات الجيل التالي والحوسبة الفائقة.",
        "btn_buy": "شراء",
        "btn_details": "التفاصيل",
        "no_systems": "لا توجد أنظمة متاحة حالياً."
    }
};

export let currentLang = localStorage.getItem('shop_lang') || 'en';

export function applyLanguage(lang) {
    if (!translations[lang]) return;
    currentLang = lang;
    
    // Save preference
    localStorage.setItem('shop_lang', lang);
    
    // Set direction and document language
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

    // Translate DOM elements marked with data-i18n
    translateDOM();

    // Update active state in language selector
    document.querySelectorAll('.lang-option').forEach(el => {
        el.classList.toggle('active', el.getAttribute('data-lang') === lang);
    });

    // Update current selected language text in the main button if it exists
    const currentLangText = document.getElementById('current-lang-text');
    if (currentLangText) {
        currentLangText.textContent = lang.toUpperCase();
    }
}

export function translateDOM() {
    const t = translations[currentLang];
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key]) {
            // Keep icons intact if button contains child icons inside standard tags, 
            // but for simplicity, we usually replace full text node or just innerHTML.
            // Wait, if it has lucide icons, we should use a span specifically for text
            el.innerHTML = t[key];
        }
    });

    // We have elements like LET'S START <i data-lucide="..."> We need to re-render lucide icons if overriden
    if (window.lucide && window.lucide.createIcons) {
        window.lucide.createIcons();
    }
}

// Bind clicks to language options
export function initLanguageSelector() {
    document.querySelectorAll('.lang-option').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const lang = btn.getAttribute('data-lang');
            applyLanguage(lang);
            
            // Re-render products if we are on computers.html to update dynamic buttons
            if (window.renderProducts) {
                window.renderProducts();
            }
        });
    });

    // Toggle dropdown on click
    document.querySelectorAll('.toggle-lang').forEach(t => {
        t.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent document click listener from firing immediately
            const dropdown = t.nextElementSibling;
            if (dropdown && dropdown.classList.contains('language-dropdown')) {
                dropdown.classList.toggle('show');
            }
        });
    });

    // Close dropdown when clicking anywhere else on the page
    document.addEventListener('click', () => {
        document.querySelectorAll('.language-dropdown.show').forEach(d => {
            d.classList.remove('show');
        });
    });

    // Initial load
    applyLanguage(currentLang);
}
