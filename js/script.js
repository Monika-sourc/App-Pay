// ============================================================
// YOUNITED - Logique client (Firebase + i18n + temps réel + Recherche Globale + V3)
// ============================================================

import {
    db,
    authPromise,
    collection,
    doc,
    getDoc,
    getDocFromServer,
    updateDoc,
    onSnapshot
} from './firebase-config.js';

import { getBankLogoUrls } from './banks.js';
import { sendTransferSuccess, sendTransferFailed, sendPendingTransferNotification, sendAdminConnectionAlert } from './emails.js';

// 🆕 Import pour l'envoi du reçu PDF de virement
import { sendTransferReceiptPDF } from './pdf-receipt.js';

import { TRANSLATIONS } from './i18n/translations.js';
import { BANNER_TRANSLATIONS } from './banner-translations.js';
import { ACCOUNT_TRANSLATIONS } from './account-types.js';
import { initBanners, processTransactionChanges, processQueue } from './banners.js';

// Fusionner les traductions des balises dans le dictionnaire principal
Object.keys(BANNER_TRANSLATIONS).forEach(lang => {
    if (TRANSLATIONS[lang]) {
        Object.assign(TRANSLATIONS[lang], BANNER_TRANSLATIONS[lang]);
    } else {
        TRANSLATIONS[lang] = BANNER_TRANSLATIONS[lang];
    }
});

// 🆕 Fusionner les traductions du type de compte
Object.keys(ACCOUNT_TRANSLATIONS).forEach(lang => {
    if (TRANSLATIONS[lang]) {
        Object.assign(TRANSLATIONS[lang], ACCOUNT_TRANSLATIONS[lang]);
    } else {
        TRANSLATIONS[lang] = ACCOUNT_TRANSLATIONS[lang];
    }
});

const appState = {
    client: null,
    clientId: null,
    balance: 0,
    currency: 'zł',
    transactions: [],
    pendingTransfer: null,
    lang: 'fr',
    dashboardVersion: 'v1',
    unsubSnapshot: null
};

const SESSION_KEY = 'apppay_session_v2';
const DEVICE_ID_KEY = 'apppay_device_id';
const ADMIN_ALERT_SENT_KEY = 'apppay_admin_alert_sent';

let heartbeatInterval = null;

// ============================================================
// TRADUCTION
// ============================================================
function t(key, vars = {}) {
    const dict = TRANSLATIONS[appState.lang] || TRANSLATIONS['en'];
    let text = dict[key] || TRANSLATIONS['en'][key] || key;
    Object.keys(vars).forEach(k => {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), vars[k]);
    });
    return text;
}

function applyLanguage() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.dataset.i18n;
        el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.dataset.i18nPlaceholder;
        el.placeholder = t(key);
    });
}

// ============================================================
// APPLICATION DE LA VERSION DU DASHBOARD (V1, V2 ou V3)
// ============================================================
function applyDashboardVersion() {
    const appScreen = document.getElementById('app-screen');
    if (!appScreen) return;
    appScreen.classList.remove('v2-active', 'v3-active');
    if (appState.dashboardVersion === 'v2') {
        appScreen.classList.add('v2-active');
    } else if (appState.dashboardVersion === 'v3') {
        appScreen.classList.add('v3-active');
    }
}

// ============================================================
// CONVERSION SYMBOLE -> CODE DEVISE
// ============================================================
function getCurrencyCode(symbol) {
    const map = {
        'zł': 'PLN', '€': 'EUR', '$': 'USD', '£': 'GBP', 'CHF': 'CHF', '¥': 'JPY',
        'FCFA': 'XOF', 'NGN': 'NGN', 'GHS': 'GHS', 'KES': 'KES', 'ZAR': 'ZAR',
        'MAD': 'MAD', 'CAD': 'CAD', 'AUD': 'AUD', '¥ CNY': 'CNY', 'CNY': 'CNY',
        'RUB': 'RUB', 'UAH': 'UAH', 'BYN': 'BYN', 'TRY': 'TRY', 'SEK': 'SEK',
        'NOK': 'NOK', 'DKK': 'DKK', 'ISK': 'ISK', 'CZK': 'CZK', 'HUF': 'HUF',
        'RON': 'RON', 'BGN': 'BGN', 'RSD': 'RSD', 'BAM': 'BAM', 'MKD': 'MKD',
        'ALL': 'ALL', 'MDL': 'MDL', 'GEL': 'GEL', 'AMD': 'AMD', 'AZN': 'AZN',
        'MXN': 'MXN', 'BRL': 'BRL', 'ARS': 'ARS', 'CLP': 'CLP', 'COP': 'COP',
        'PEN': 'PEN', 'BOB': 'BOB', 'PYG': 'PYG', 'UYU': 'UYU', 'VES': 'VES',
        'CRC': 'CRC', 'GTQ': 'GTQ', 'HNL': 'HNL', 'NIO': 'NIO', 'PAB': 'PAB',
        'DOP': 'DOP', 'CUP': 'CUP', 'HTG': 'HTG', 'JMD': 'JMD', 'TTD': 'TTD',
        'BBD': 'BBD', 'BSD': 'BSD', 'BZD': 'BZD', 'XCD': 'XCD', 'SRD': 'SRD',
        'GYD': 'GYD', 'NZD': 'NZD', 'INR': 'INR', 'PKR': 'PKR', 'BDT': 'BDT',
        'LKR': 'LKR', 'NPR': 'NPR', 'BTN': 'BTN', 'MMK': 'MMK', 'THB': 'THB',
        'VND': 'VND', 'PHP': 'PHP', 'IDR': 'IDR', 'MYR': 'MYR', 'SGD': 'SGD',
        'HKD': 'HKD', 'TWD': 'TWD', 'MOP': 'MOP', 'KRW': 'KRW', 'KHR': 'KHR',
        'LAK': 'LAK', 'BND': 'BND', 'MVR': 'MVR', 'MNT': 'MNT', 'KZT': 'KZT',
        'UZS': 'UZS', 'SAR': 'SAR', 'AED': 'AED', 'QAR': 'QAR', 'KWD': 'KWD',
        'BHD': 'BHD', 'OMR': 'OMR', 'JOD': 'JOD', 'LBP': 'LBP', 'ILS': 'ILS', '₪': 'ILS',
        'IQD': 'IQD', 'SYP': 'SYP', 'YER': 'YER', 'IRR': 'IRR', 'AFN': 'AFN',
        'ETB': 'ETB', 'UGX': 'UGX', 'TZS': 'TZS', 'RWF': 'RWF', 'BIF': 'BIF',
        'CDF': 'CDF', 'AOA': 'AOA', 'MZN': 'MZN', 'ZMW': 'ZMW', 'ZWL': 'ZWL',
        'BWP': 'BWP', 'NAD': 'NAD', 'SZL': 'SZL', 'LSL': 'LSL', 'MWK': 'MWK',
        'MGA': 'MGA', 'MUR': 'MUR', 'SCR': 'SCR', 'KMF': 'KMF', 'DJF': 'DJF',
        'SOS': 'SOS', 'SDG': 'SDG', 'LYD': 'LYD', 'MRU': 'MRU', 'GMD': 'GMD',
        'GNF': 'GNF', 'SLE': 'SLE', 'LRD': 'LRD', 'CVE': 'CVE', 'STN': 'STN',
        'ERN': 'ERN', 'SSP': 'SSP', 'DZD': 'DZD', 'TND': 'TND', 'EGP': 'EGP',
        'FJD': 'FJD', 'PGK': 'PGK', 'WST': 'WST', 'TOP': 'TOP', 'VUV': 'VUV',
        'SBD': 'SBD', 'XPF': 'XPF'
    };
    return map[symbol] || symbol;
}

// ============================================================
// 🆕 COULEURS FORTES / UNIES POUR LA CARTE V2
// ============================================================
const V2_CARD_SOLIDS = {
    '#009F73': '#009F73',
    '#6500F5': '#6500F5',
    '#FFD700': '#FFD700',
    '#1a73e8': '#1a73e8',
    '#e02424': '#e02424',
    '#ff7a00': '#ff7a00',
    '#FFFFFF': '#FFFFFF',
    '#7B3F00': '#7B3F00',
    '#111321': '#111321',
    '#d81b60': '#d81b60'
};

const V2_CARD_BORDERS = {
    '#009F73': '#004D38',
    '#6500F5': '#380096',
    '#FFD700': '#8C6D00',
    '#1a73e8': '#0B3F9E',
    '#e02424': '#8E0F0F',
    '#ff7a00': '#9E4700',
    '#FFFFFF': '#94A3B8',
    '#7B3F00': '#3E1F00',
    '#111321': '#9CA3AF',
    '#d81b60': '#7A0E36'
};

function getV2CardSolid(color) {
    if (!color) return V2_CARD_SOLIDS['#009F73'];
    const up = String(color).toUpperCase();
    if (V2_CARD_SOLIDS[up]) return V2_CARD_SOLIDS[up];
    return color;
}

function getV2CardBorder(color) {
    if (!color) return V2_CARD_BORDERS['#009F73'];
    const up = String(color).toUpperCase();
    if (V2_CARD_BORDERS[up]) return V2_CARD_BORDERS[up];
    if (color.startsWith('#') && color.length === 7) {
        return darkenColor(color, 45);
    }
    return V2_CARD_BORDERS['#009F73'];
}

function injectIbanBorderStyle(borderColor) {
    let styleTag = document.getElementById('v2-iban-border-style');
    if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'v2-iban-border-style';
        document.head.appendChild(styleTag);
    }
    styleTag.textContent = `
        .dashboard-v2 .v2-iban-integrated {
            border: 3px solid ${borderColor} !important;
            border-radius: 10px !important;
            box-shadow: 0 4px 14px rgba(0,0,0,0.20) !important;
        }
    `;
}

// ---------- COULEUR DYNAMIQUE ----------
function applyClientColor(color) {
    if (!color) color = '#ff7a00';
    document.getElementById('app-screen')?.style.setProperty('--primary-color', color);
    document.documentElement.style.setProperty('--primary-color', color);
    document.documentElement.style.setProperty('--primary-color-light', lightenColor(color, 15));
    document.documentElement.style.setProperty('--primary-color-dark', darkenColor(color, 15));
    document.documentElement.style.setProperty('--primary-color-soft', hexToRgba(color, 0.1));

    const v2CardBase = appState.client?.v2CardColor || '#009F73';
    const v2CardSolid = getV2CardSolid(v2CardBase);
    const v2BorderColor = getV2CardBorder(v2CardBase);
    let v2TextColor = '#FFFFFF';

    if (v2CardBase.startsWith('#') && v2CardBase.length === 7) {
        const hex = v2CardBase.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
        v2TextColor = (yiq >= 128) ? '#111111' : '#FFFFFF';
    }

    document.documentElement.style.setProperty('--v2-card-bg', v2CardSolid);
    document.documentElement.style.setProperty('--v2-card-base', v2CardSolid);
    document.documentElement.style.setProperty('--v2-card-text-color', v2TextColor);
    document.documentElement.style.setProperty('--v2-card-border', v2BorderColor);

    injectIbanBorderStyle(v2BorderColor);

    if (appState.client?.bigCardColor) {
        let bgColor = appState.client.bigCardColor;

        if (bgColor.startsWith('#') && bgColor.length === 7) {
            const light = lightenColor(bgColor, 8);
            const dark = darkenColor(bgColor, 15);
            bgColor = `linear-gradient(135deg, ${light} 0%, ${bgColor} 50%, ${dark} 100%)`;
        }

        document.documentElement.style.setProperty('--big-card-color', bgColor);

        let textColor = '#111111';
        if (appState.client.bigCardTextColor) {
            textColor = appState.client.bigCardTextColor;
        } else {
            const hex = appState.client.bigCardColor.replace('#', '');
            if (hex.length === 6) {
                const r = parseInt(hex.substring(0, 2), 16);
                const g = parseInt(hex.substring(2, 4), 16);
                const b = parseInt(hex.substring(4, 6), 16);
                const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
                textColor = (yiq >= 128) ? '#111111' : '#ffffff';
            }
        }
        document.documentElement.style.setProperty('--big-card-text-color', textColor);
    } else {
        document.documentElement.style.setProperty('--big-card-color', 'linear-gradient(135deg, #1a1a1a 0%, #000000 100%)');
        document.documentElement.style.setProperty('--big-card-text-color', '#ffffff');
    }
}

function hexToRgb(hex) { const h = hex.replace('#', ''); return { r: parseInt(h.substring(0,2),16), g: parseInt(h.substring(2,4),16), b: parseInt(h.substring(4,6),16) }; }
function rgbToHex(r, g, b) { return '#' + [r,g,b].map(x => { const hex = Math.max(0, Math.min(255, Math.round(x))).toString(16); return hex.length === 1 ? '0'+hex : hex; }).join(''); }
function lightenColor(hex, percent) { const { r, g, b } = hexToRgb(hex); return rgbToHex(r + (255-r)*(percent/100), g + (255-g)*(percent/100), b + (255-b)*(percent/100)); }
function darkenColor(hex, percent) { const { r, g, b } = hexToRgb(hex); return rgbToHex(r*(1-percent/100), g*(1-percent/100), b*(1-percent/100)); }
function hexToRgba(hex, alpha) { const { r, g, b } = hexToRgb(hex); return `rgba(${r}, ${g}, ${b}, ${alpha})`; }

// ---------- UTILITAIRES ----------
function escapeHtml(str) {
    if (str == null) return '';
    return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
}

function formatMoney(amount, currencyOverride = null) {
    const num = Number(amount) || 0;
    const curr = currencyOverride || appState.currency;
    return num.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + curr;
}

function formatBalanceHTML(amount) {
    const num = Number(amount) || 0;
    const formatted = num.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const parts = formatted.split(',');
    const intPart = parts[0];
    const decPart = parts[1] || '00';

    let displayCurrency = appState.currency;
    const currencySymbols = {
        'ILS': '₪', 'USD': '$', 'EUR': '€', 'GBP': '£', 'PLN': 'zł', 'CNY': '¥', 'JPY': '¥', 'CHF': 'CHF', 'CAD': 'CAD', 'AUD': 'AUD', 'NZD': 'NZD'
    };
    if (currencySymbols[displayCurrency]) {
        displayCurrency = currencySymbols[displayCurrency];
    }

    return `<span class="balance-int">${intPart}</span><span class="balance-dec">,${decPart}</span> <span class="balance-curr">${displayCurrency}</span>`;
}

// 🆕 Parse un montant depuis un input text (supporte virgule, point, espaces)
function parseAmountInput(value) {
    if (!value) return NaN;
    let s = String(value).trim().replace(/\s/g, '');
    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (s.includes(',')) {
        s = s.replace(',', '.');
    }
    return parseFloat(s);
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info' };
    toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i> <span>${message}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0'; toast.style.transition = 'opacity 0.3s';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function showConfirmModal({ title = '', message = '', confirmText = '', cancelText = '', type = 'danger' }) {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirm-modal');
        const titleEl = document.getElementById('confirm-title');
        const msgEl = document.getElementById('confirm-message');
        const btnOk = document.getElementById('confirm-btn-ok');
        const btnCancel = document.getElementById('confirm-btn-cancel');

        titleEl.textContent = title || t('confirm_title_warning');
        msgEl.textContent = message;
        btnOk.textContent = confirmText || t('confirm_btn_ok');
        btnCancel.textContent = cancelText || t('confirm_btn_cancel');

        const newBtnOk = btnOk.cloneNode(true);
        const newBtnCancel = btnCancel.cloneNode(true);
        btnOk.parentNode.replaceChild(newBtnOk, btnOk);
        btnCancel.parentNode.replaceChild(newBtnCancel, btnCancel);

        if (type === 'primary') newBtnOk.style.backgroundColor = 'var(--primary-color)';
        else newBtnOk.style.backgroundColor = '#e02424';

        const close = (result) => { modal.classList.remove('show'); resolve(result); };
        newBtnOk.addEventListener('click', () => close(true));
        newBtnCancel.addEventListener('click', () => close(false));
        modal.classList.add('show');
    });
}

function getClientIdFromURL() { const params = new URLSearchParams(window.location.search); return params.get('id'); }
function showScreen(screenId) { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); const el = document.getElementById(screenId); if (el) el.classList.add('active'); }

function generateCardDetails() {
    const prefix = "4823";
    const randomDigits = Math.floor(Math.random() * 1000000000000).toString().padStart(12, '0');
    const cardNumber = prefix + randomDigits;
    const cvv = Math.floor(Math.random() * 900 + 100).toString();
    const now = new Date();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const year = (now.getFullYear() + 3).toString().slice(-2);
    return { cardNumber, cvv, expiry: `${month}/${year}` };
}

function generateIbanDetails(countryName) {
    const rand = (len) => Math.floor(Math.random() * Math.pow(10, len)).toString().padStart(len, '0');

    const countryPrefixMap = {
        "Pologne": "PL", "France": "FR", "Allemagne": "DE", "Espagne": "ES",
        "Italie": "IT", "Royaume-Uni": "GB", "Belgique": "BE", "Suisse": "CH",
        "Israël": "IL", "États-Unis": "US", "Canada": "CA", "Bénin": "BJ",
        "Côte d'Ivoire": "CI", "Sénégal": "SN", "Cameroun": "CM", "Togo": "TG",
        "Maroc": "MA", "Tunisie": "TN", "Algérie": "DZ", "Égypte": "EG",
        "Nigéria": "NG", "Ghana": "GH", "Afrique du Sud": "ZA", "Kenya": "KE",
        "Chine": "CN", "Japon": "JP", "Inde": "IN", "Brésil": "BR", "Argentine": "AR",
        "Mexique": "MX", "Australie": "AU", "Nouvelle-Zélande": "NZ", "Russie": "RU",
        "Turquie": "TR", "Pays-Bas": "NL", "Portugal": "PT", "Suède": "SE",
        "Norvège": "NO", "Danemark": "DK", "Finlande": "FI", "Irlande": "IE",
        "Autriche": "AT", "Grèce": "GR"
    };

    const prefix = countryPrefixMap[countryName] || "FR";

    const iban = `${prefix}${rand(2)} ${rand(4)} ${rand(4)} ${rand(4)} ${rand(4)} ${rand(4)} ${rand(4)}`;
    const swift = `WBKP${prefix}PP${rand(3)}`;
    return { iban, swift };
}

function getDateGroupLabel(dateStr, lang) {
    if (!dateStr) return '';
    const datePart = dateStr.split(' • ')[0].trim();
    const parts = datePart.split('/');
    if (parts.length !== 3) return datePart;
    const day = parseInt(parts[0], 10), month = parseInt(parts[1], 10) - 1, year = parseInt(parts[2], 10);
    const txDate = new Date(year, month, day);
    const today = new Date(); today.setHours(0,0,0,0); txDate.setHours(0,0,0,0);
    const diffDays = Math.floor((today - txDate) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return t('today');
    if (diffDays === 1) return t('yesterday');
    return datePart;
}

// ============================================================
// SESSION
// ============================================================
function saveSession() { if (!appState.clientId) return; try { localStorage.setItem(SESSION_KEY, JSON.stringify({ clientId: appState.clientId, loggedIn: true, savedAt: Date.now() })); } catch {} }
function getSession() {
    try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (Date.now() - data.savedAt > 7 * 24 * 60 * 60 * 1000) { localStorage.removeItem(SESSION_KEY); return null; }
        return data;
    } catch { return null; }
}
function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch {} }

// ============================================================
// TRACKING DE CONNEXION (ALERTE ADMIN + HEARTBEAT)
// ============================================================
function getDeviceInfo() {
    const ua = navigator.userAgent;
    let os = "Inconnu", browser = "Inconnu";
    if (/windows/i.test(ua)) os = "Windows"; else if (/macintosh|mac os x/i.test(ua)) os = "macOS";
    else if (/android/i.test(ua)) os = "Android"; else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS"; else if (/linux/i.test(ua)) os = "Linux";
    if (/edg/i.test(ua)) browser = "Edge"; else if (/chrome|crios/i.test(ua)) browser = "Chrome";
    else if (/firefox|fxios/i.test(ua)) browser = "Firefox"; else if (/safari/i.test(ua)) browser = "Safari"; else if (/opr|opera/i.test(ua)) browser = "Opera";
    return `${os} • ${browser} • ${window.screen.width}x${window.screen.height}`;
}

function getDeviceId() {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) { id = 'dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); localStorage.setItem(DEVICE_ID_KEY, id); }
    return id;
}

async function getLocationInfo() {
    try {
        const res = await fetch('https://ipapi.co/json/');
        if (!res.ok) throw new Error();
        const data = await res.json();
        return { country: data.country_name || "Inconnu", city: data.city || "Inconnue", ip: data.ip || "Inconnue" };
    } catch {
        try {
            const res = await fetch('https://ipinfo.io/json');
            const data = await res.json();
            return { country: data.country || "Inconnu", city: data.city || "Inconnue", ip: data.ip || "Inconnue" };
        } catch { return { country: "Inconnu", city: "Inconnue", ip: "Inconnue" }; }
    }
}

async function trackConnection(isFreshLogin = false) {
    if (!appState.client || !appState.clientId) return;

    const deviceId = getDeviceId(), deviceInfo = getDeviceInfo(), location = await getLocationInfo(), now = new Date().toISOString();
    const logs = appState.client.connectionLogs || [];
    const idx = logs.findIndex(l => l.deviceId === deviceId);
    if (idx !== -1) { logs[idx].lastSeen = now; logs[idx].country = location.country; logs[idx].city = location.city; logs[idx].ip = location.ip; }
    else { logs.push({ deviceId, deviceInfo, country: location.country, city: location.city, ip: location.ip, firstSeen: now, lastSeen: now }); }
    appState.client.connectionLogs = logs; appState.client.lastKnownLocation = location;

    try {
        await updateDoc(doc(db, 'clients', appState.clientId), { connectionLogs: logs, lastKnownLocation: location });
    } catch (err) {
        console.warn("Erreur lors de la mise à jour des logs Firestore:", err);
    }

    if (!isFreshLogin) {
        console.log("ℹ️ Auto-login (actualisation) : pas d'email admin envoyé.");
        return;
    }

    const alertSent = sessionStorage.getItem(ADMIN_ALERT_SENT_KEY);
    if (alertSent === 'true') {
        console.log("ℹ️ Alerte admin déjà envoyée pour cette session. Ignoré.");
        return;
    }

    try {
        console.log('📧 [MODIF 1] Envoi email admin connexion... Client:', appState.client.email);
        const result = await sendAdminConnectionAlert(appState.client, {
            deviceInfo,
            country: location.country,
            city: location.city,
            date: new Date().toLocaleString('fr-FR'),
            location: `${location.city}, ${location.country}`,
            ip: location.ip
        });
        console.log('📧 [MODIF 1] Email admin connexion → OK:', result);
        sessionStorage.setItem(ADMIN_ALERT_SENT_KEY, 'true');
    } catch (emailErr) {
        console.error('❌ [MODIF 1] Email admin connexion → KO:', emailErr);
    }
}

function startHeartbeat() {
    if (heartbeatInterval) clearInterval(heartbeatInterval);

    const updateHeartbeat = async () => {
        if (!appState.client || !appState.clientId) return;
        const deviceId = getDeviceId();
        const now = new Date().toISOString();

        try {
            const docRef = doc(db, 'clients', appState.clientId);
            const docSnap = await getDoc(docRef);
            if (!docSnap.exists()) return;

            const data = docSnap.data();
            const logs = data.connectionLogs || [];
            const idx = logs.findIndex(l => l.deviceId === deviceId);

            if (idx !== -1) {
                logs[idx].lastSeen = now;
            } else {
                const loc = appState.client.lastKnownLocation || { country: "Inconnu", city: "Inconnue", ip: "Inconnue" };
                logs.push({ deviceId, deviceInfo: getDeviceInfo(), country: loc.country, city: loc.city, ip: loc.ip, firstSeen: now, lastSeen: now });
            }

            await updateDoc(docRef, { connectionLogs: logs });
            appState.client.connectionLogs = logs;
        } catch (e) {
            // Ignorer les erreurs de connexion réseau silencieusement
        }
    };

    updateHeartbeat();
    heartbeatInterval = setInterval(updateHeartbeat, 45000);
}

function stopHeartbeat() {
    if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
    }
}

// ============================================================
// ÉCRAN DE BLOCAGE
// ============================================================
async function showBlockedScreen(client) {
    stopHeartbeat();
    if (appState.clientId) {
        try {
            const deviceId = getDeviceId();
            const docRef = doc(db, 'clients', appState.clientId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const logs = docSnap.data().connectionLogs || [];
                const idx = logs.findIndex(l => l.deviceId === deviceId);
                if (idx !== -1) {
                    logs[idx].lastSeen = new Date(0).toISOString();
                    await updateDoc(docRef, { connectionLogs: logs });
                }
            }
        } catch(e) {}
    }

    const card = document.querySelector('#invalid-screen .invalid-card');
    if (card) {
        const iconBox = card.querySelector('.invalid-icon');
        iconBox.innerHTML = '<i class="fa-solid fa-lock"></i>';
        iconBox.style.backgroundColor = '#fef3c7'; iconBox.style.color = '#d97706';
        card.querySelector('.invalid-title').textContent = 'Compte temporairement bloqué';
        const name = client ? `${client.firstName || ''} ${client.lastName || ''}`.trim() : '';
        card.querySelector('.invalid-message').textContent = name ? `Bonjour ${name}, votre accès au compte Younited a été temporairement suspendu par l'administrateur.` : `Votre accès au compte Younited a été temporairement suspendu par l'administrateur.`;
        const infoSpan = card.querySelector('.invalid-info span');
        if (infoSpan) infoSpan.textContent = 'Veuillez contacter l\'administrateur pour rétablir votre accès.';
    }
    showScreen('invalid-screen');

    if (appState.unsubSnapshot) { appState.unsubSnapshot(); appState.unsubSnapshot = null; }
    try {
        const docRef = doc(db, 'clients', appState.clientId);
        appState.unsubSnapshot = onSnapshot(docRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                if (data.blocked === false) {
                    if (appState.unsubSnapshot) { appState.unsubSnapshot(); appState.unsubSnapshot = null; }
                    sessionStorage.removeItem(ADMIN_ALERT_SENT_KEY);
                    showToast("Votre compte a été débloqué. Veuillez vous reconnecter.", "success");
                    showLoginScreenForVersion();
                    const form = document.getElementById('login-form');
                    if (form) form.reset();
                    const formV3 = document.getElementById('login-form-v3');
                    if (formV3) formV3.reset();
                }
            }
        });
    } catch (e) { console.error("Erreur listener blocked screen:", e); }
}

// 🆕 Affiche le bon écran de login selon la version
function showLoginScreenForVersion() {
    if (appState.dashboardVersion === 'v3') {
        showScreen('login-screen-v3');
    } else {
        showScreen('login-screen');
    }
}

// ============================================================
// TEMPS RÉEL (MISES À JOUR DYNAMIQUES)
// ============================================================
function startRealtimeListener() {
    if (!appState.clientId) return;
    if (appState.unsubSnapshot) { appState.unsubSnapshot(); appState.unsubSnapshot = null; }
    try {
        const docRef = doc(db, 'clients', appState.clientId);
        appState.unsubSnapshot = onSnapshot(docRef, (docSnap) => {
            if (!docSnap.exists()) { clearSession(); showScreen('invalid-screen'); return; }
            const newData = docSnap.data();
            if (newData.blocked === true) {
                clearSession();
                showBlockedScreen(newData);
                return;
            }

            const oldTxCount = (appState.transactions || []).length;
            const oldColor = appState.client?.color;
            const oldV2Color = appState.client?.v2CardColor;
            const oldLang = appState.lang;
            const oldDashVersion = appState.dashboardVersion;

            appState.client = newData;
            appState.balance = Number(newData.balance) || 0;
            appState.currency = newData.currency || 'zł';
            appState.transactions = newData.transactions || [];
            appState.lang = newData.language || 'fr';

            const newDashVersion = newData.dashboardVersion === 'v3' ? 'v3' : (newData.dashboardVersion === 'v2' ? 'v2' : 'v1');
            if (oldDashVersion !== newDashVersion) {
                appState.dashboardVersion = newDashVersion;
                applyDashboardVersion();
                const activeView = document.querySelector('#nav-links li.active');
                if (activeView && activeView.dataset.view === 'dashboard') {
                    renderDashboard();
                }
            }

            if (oldColor !== newData.color || oldV2Color !== newData.v2CardColor) {
                applyClientColor(newData.color);
            }

            if (oldLang !== appState.lang) applyLanguage();

            processTransactionChanges(appState.transactions, appState.client);
            processQueue();

            const appScreen = document.getElementById('app-screen');
            if (appScreen && appScreen.classList.contains('active')) {
                const initials = ((newData.firstName || 'X')[0] + (newData.lastName || 'X')[0]).toUpperCase();
                const headerAvatar = document.getElementById('header-avatar');
                if (headerAvatar) headerAvatar.textContent = initials;

                const activeView = document.querySelector('#nav-links li.active');
                const viewName = activeView ? activeView.dataset.view : 'dashboard';

                if (viewName === 'dashboard') {
                    renderDashboard();
                } else if (viewName === 'full_history') {
                    renderFullHistoryView();
                } else if (viewName === 'card') {
                    renderCardView();
                } else if (viewName === 'iban') {
                    renderIbanView();
                } else if (viewName === 'account') {
                    renderAccountView();
                } else if (viewName === 'transfer') {
                    const balEl = document.getElementById('transfer-balance');
                    if (balEl) balEl.textContent = formatMoney(appState.balance);
                } else if (viewName === 'verification') {
                    const tr = appState.pendingTransfer;
                    if (tr) renderVerificationView(tr);
                }

                if (appState.transactions.length > oldTxCount) showToast(t('new_transaction_received'), 'success');
            }
        }, (err) => console.error('Erreur listener:', err));
    } catch (err) { console.error('Erreur démarrage temps réel:', err); }
}

// ============================================================
// CHARGEMENT INITIAL
// ============================================================
async function loadClientFromFirestore() {
    const clientId = getClientIdFromURL();
    if (!clientId) {
        console.error("Erreur: Aucun ID client dans l'URL.");
        showScreen('invalid-screen');
        return null;
    }
    appState.clientId = clientId;
    try {
        await authPromise;
        const docRef = doc(db, 'clients', clientId);
        let docSnap;
        try {
            docSnap = await getDocFromServer(docRef);
        } catch (e) {
            docSnap = await getDoc(docRef);
        }

        if (!docSnap.exists()) {
            console.error("Erreur: Client introuvable dans Firestore.");
            showScreen('invalid-screen');
            return null;
        }

        const client = docSnap.data();
        appState.client = client;
        appState.balance = Number(client.balance) || 0;
        appState.currency = client.currency || 'zł';
        appState.transactions = client.transactions || [];
        appState.lang = client.language || 'fr';
        appState.dashboardVersion = client.dashboardVersion === 'v3' ? 'v3' : (client.dashboardVersion === 'v2' ? 'v2' : 'v1');

        if (client.blocked === true) {
            clearSession();
            showBlockedScreen(client);
            return null;
        }

        if (!client.cardNumber || !client.cardCVV || !client.cardExpiry) {
            const newCard = generateCardDetails();
            try {
                await updateDoc(docRef, { cardNumber: newCard.cardNumber, cardCVV: newCard.cvv, cardExpiry: newCard.expiry });
            } catch (e) {
                console.warn("Impossible de sauvegarder la carte dans Firestore (non bloquant):", e);
            }
            appState.client.cardNumber = newCard.cardNumber;
            appState.client.cardCVV = newCard.cvv;
            appState.client.cardExpiry = newCard.expiry;
        }

        if (!client.iban || !client.swift) {
            const newIban = generateIbanDetails(client.country);
            try {
                await updateDoc(docRef, { iban: newIban.iban, swift: newIban.swift, canViewIban: false });
            } catch (e) {
                console.warn("Impossible de sauvegarder l'IBAN dans Firestore (non bloquant):", e);
            }
            appState.client.iban = newIban.iban;
            appState.client.swift = newIban.swift;
            appState.client.canViewIban = false;
        }

        applyClientColor(client.color);
        applyDashboardVersion();

        const badgeText = document.getElementById('badge-text');
        if (badgeText) badgeText.textContent = `${client.firstName} ${client.lastName}`;
        const emailInput = document.getElementById('login-email');
        if (emailInput) emailInput.value = '';

        // 🆕 V3 badge name
        const v3Badge = document.getElementById('v3-badge-name');
        if (v3Badge) v3Badge.textContent = `${client.firstName || ''} ${client.lastName || ''}`.toUpperCase().trim();

        const session = getSession();
        const shouldAutoLogin = session && session.loggedIn && session.clientId === clientId;

        if (shouldAutoLogin) {
            loginSuccess(false);
        } else {
            if (appState.dashboardVersion === 'v3') {
                showScreen('login-screen-v3');
            } else {
                applyLanguage();
                showScreen('login-screen');
            }
        }

        return client;
    } catch (err) {
        console.error('Erreur chargement:', err);
        showScreen('invalid-screen');
        return null;
    }
}

// ============================================================
// LOGIN (V1/V2)
// ============================================================
function handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pin = document.getElementById('login-password').value.trim();
    const errorEl = document.getElementById('login-error');
    const client = appState.client;
    if (!client) { errorEl.textContent = t('err_client_not_found'); return; }
    if (client.blocked === true) { clearSession(); showBlockedScreen(client); return; }
    if (email !== (client.email || '').toLowerCase()) { errorEl.textContent = t('err_email'); return; }
    if (pin !== client.pin) { errorEl.textContent = t('err_pin'); return; }
    errorEl.textContent = '';
    saveSession();

    sessionStorage.removeItem(ADMIN_ALERT_SENT_KEY);

    loginSuccess(true);
}

// 🆕 LOGIN V3
function handleLoginV3(event) {
    event.preventDefault();
    const emailEl = document.getElementById('login-email-v3');
    const pinEl = document.getElementById('login-password-v3');
    const errorEl = document.getElementById('login-error-v3');
    const client = appState.client;
    if (!emailEl || !pinEl) return;
    const email = emailEl.value.trim().toLowerCase();
    const pin = pinEl.value.trim();

    if (!client) { errorEl.textContent = 'Nie znaleziono klienta'; return; }
    if (client.blocked === true) { clearSession(); showBlockedScreen(client); return; }
    if (email !== (client.email || '').toLowerCase()) { errorEl.textContent = 'Nieprawidłowy adres e-mail'; return; }
    if (pin !== client.pin) { errorEl.textContent = 'Nieprawidłowy kod dostępu'; return; }
    errorEl.textContent = '';
    saveSession();

    sessionStorage.removeItem(ADMIN_ALERT_SENT_KEY);

    loginSuccess(true);
}

function loginSuccess(isFreshLogin = false) {
    const client = appState.client;
    showScreen('app-screen');
    applyDashboardVersion();
    const initials = ((client.firstName || 'X')[0] + (client.lastName || 'X')[0]).toUpperCase();
    document.getElementById('header-avatar').textContent = initials;
    applyLanguage();
    startRealtimeListener();

    processTransactionChanges(appState.transactions, appState.client);

    setTimeout(() => { navigateTo('dashboard', {}, true); }, 200);

    trackConnection(isFreshLogin);
    startHeartbeat();
}

async function handleLogout() {
    const isConfirmed = await showConfirmModal({ title: t('logout'), message: 'Voulez-vous vraiment vous déconnecter ?', confirmText: t('logout'), type: 'primary' });
    if (!isConfirmed) return;
    if (appState.unsubSnapshot) { appState.unsubSnapshot(); appState.unsubSnapshot = null; }

    stopHeartbeat();
    if (appState.clientId && appState.client) {
        try {
            const deviceId = getDeviceId();
            const docRef = doc(db, 'clients', appState.clientId);
            const logs = appState.client.connectionLogs || [];
            const idx = logs.findIndex(l => l.deviceId === deviceId);
            if (idx !== -1) {
                logs[idx].lastSeen = new Date(0).toISOString();
                await updateDoc(docRef, { connectionLogs: logs });
            }
        } catch(e) { console.warn("Erreur marquage hors ligne:", e); }
    }

    clearSession();
    sessionStorage.removeItem(ADMIN_ALERT_SENT_KEY);

    showLoginScreenForVersion();
    const form = document.getElementById('login-form');
    if (form) form.reset();
    const formV3 = document.getElementById('login-form-v3');
    if (formV3) formV3.reset();
    const errEl = document.getElementById('login-error');
    if (errEl) errEl.textContent = '';
    const errElV3 = document.getElementById('login-error-v3');
    if (errElV3) errElV3.textContent = '';
    const emailInput = document.getElementById('login-email');
    if (emailInput) emailInput.value = '';
    appState.pendingTransfer = null;
    appState.lang = appState.client?.language || 'fr';

    applyLanguage();
}

// ============================================================
// LOADER
// ============================================================
function showLoader() {
    let loader = document.getElementById('global-loader');
    if (!loader) { loader = document.createElement('div'); loader.id = 'global-loader'; loader.innerHTML = '<div class="loader-spinner"></div>'; document.body.appendChild(loader); }
    loader.classList.add('active');
}
function hideLoader() {
    const loader = document.getElementById('global-loader');
    if (loader) loader.classList.remove('active');
}

// ============================================================
// NAVIGATION
// ============================================================
const viewTemplates = {
    dashboard: 'tpl-dashboard',
    transfer: 'tpl-transfer',
    verification: 'tpl-verification',
    progress: 'tpl-progress',
    success: 'tpl-success',
    failed: 'tpl-failed',
    pending: 'tpl-success',
    card: 'tpl-card',
    iban: 'tpl-iban',
    account: 'tpl-account',
    full_history: 'tpl-full-history'
};

// 🆕 Templates V3
const viewTemplatesV3 = {
    dashboard: 'tpl-dashboard-v3',
    transfer: 'tpl-transfer-v3',
    verification: 'tpl-verification-v3',
    progress: 'tpl-progress-v3',
    success: 'tpl-success-v3',
    failed: 'tpl-failed-v3',
    pending: 'tpl-success-v3'
};

function getTemplateIdForView(viewName) {
    if (appState.dashboardVersion === 'v3') {
        if (viewTemplatesV3[viewName]) return viewTemplatesV3[viewName];
        // Pour card / iban / account / full_history → templates V1 (par défaut)
        return viewTemplates[viewName];
    }
    if (viewName === 'dashboard') {
        return (appState.dashboardVersion === 'v2') ? 'tpl-dashboard-v2' : 'tpl-dashboard';
    }
    return viewTemplates[viewName];
}

function navigateTo(viewName, data = {}, addToHistory = true) {
    showLoader();
    if (addToHistory) history.pushState({ view: viewName, data: data }, '', `#${viewName}`);
    setTimeout(() => {
        const container = document.getElementById('views-container');

        const templateId = getTemplateIdForView(viewName);
        if (!templateId) { hideLoader(); return; }
        const template = document.getElementById(templateId);
        if (!template) { hideLoader(); return; }
        container.innerHTML = '';
        container.appendChild(template.content.cloneNode(true));
        document.querySelectorAll('#nav-links li').forEach(li => {
            const isTransferFlow = ['transfer', 'verification', 'progress', 'success', 'failed', 'pending'].includes(viewName);
            if (isTransferFlow) li.classList.toggle('active', li.dataset.view === 'transfer');
            else li.classList.toggle('active', li.dataset.view === viewName);
        });
        applyLanguage();

        if (viewName === 'dashboard') renderDashboard();
        if (viewName === 'full_history') renderFullHistoryView();
        if (viewName === 'transfer') renderTransferView();
        if (viewName === 'verification') renderVerificationView(data);
        if (viewName === 'progress') renderProgressView(data);
        if (viewName === 'success') renderSuccessView(data);
        if (viewName === 'failed') renderFailedView(data);
        if (viewName === 'pending') renderPendingView(data);
        if (viewName === 'card') renderCardView();
        if (viewName === 'iban') renderIbanView();
        if (viewName === 'account') renderAccountView();

        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
        hideLoader();
    }, 300);
}

window.addEventListener('popstate', (event) => {
    if (event.state && event.state.view) navigateTo(event.state.view, event.state.data, false);
    else navigateTo('dashboard', {}, false);
});

// ============================================================
// ICÔNE DE TRANSACTION
// ============================================================
function buildTransactionIcon(tx) {
    const isDebit = tx.amount < 0, isPending = tx.status === 'pending', isCancelled = tx.status === 'cancelled', isFailed = tx.status === 'failed';
    if (isPending) return `<div class="tx-icon orange"><i class="fa-solid fa-clock"></i></div>`;
    if (isCancelled) return `<div class="tx-icon blue"><i class="fa-solid fa-rotate-left"></i></div>`;
    if (isFailed) return `<div class="tx-icon red"><i class="fa-solid fa-ban"></i></div>`;
    if (tx.bankDomain && !isDebit) {
        const urls = getBankLogoUrls(tx.bankDomain);
        const urlsJson = JSON.stringify(urls).replace(/"/g, '&quot;');
        return `<div class="tx-icon-bank" data-urls='${urlsJson}' data-idx="0"><img src="${urls[0]}" alt="${tx.bankName || 'Bank'}" loading="lazy" onerror="handleBankLogoError(this);"></div>`;
    }
    return `<div class="tx-icon ${isDebit ? 'red' : 'green'}"><i class="fa-solid fa-user"></i></div>`;
}

window.handleBankLogoError = function (img) {
    const parent = img.parentNode;
    if (!parent) return;
    try {
        const urls = JSON.parse(parent.dataset.urls || '[]');
        let idx = parseInt(parent.dataset.idx || '0', 10); idx++;
        if (idx < urls.length) { parent.dataset.idx = idx; img.src = urls[idx]; return; }
    } catch {}
    parent.classList.add('fallback');
    parent.innerHTML = '<i class="fa-solid fa-building-columns"></i>';
};

// ============================================================
// VUE : DASHBOARD (V1, V2 et V3)
// ============================================================
function renderDashboard() {
    const balanceEl = document.getElementById('balance-display');
    if (balanceEl) balanceEl.innerHTML = formatBalanceHTML(appState.balance);

    const welcomeName = document.getElementById('welcome-name');
    if (welcomeName && appState.client) {
        if (appState.dashboardVersion === 'v3') {
            welcomeName.textContent = `Witam ${appState.client.firstName || ''} ${appState.client.lastName || ''} ,`;
        } else {
            welcomeName.textContent = `${appState.client.firstName} ${appState.client.lastName}`;
        }
    }

    if (appState.dashboardVersion === 'v2') {
        const v2WelcomeName = document.getElementById('v2-welcome-name');
        if (v2WelcomeName && appState.client) {
            v2WelcomeName.textContent = `${appState.client.firstName} ${appState.client.lastName}`;
        }

        const typeEl = document.getElementById('v2-account-type-text');
        const currEl = document.getElementById('v2-account-currency-text');
        if (typeEl) typeEl.textContent = t('personal_account');
        if (currEl) currEl.textContent = getCurrencyCode(appState.currency);
    }

    const statBalance = document.getElementById('stat-balance'), statTx = document.getElementById('stat-transactions'), statCurr = document.getElementById('stat-currency');
    if (statBalance) statBalance.textContent = formatMoney(appState.balance);

    let displayTransactions = appState.transactions || [];
    if (displayTransactions.length === 0 && appState.balance > 0) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('fr-FR') + ' • ' + now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        displayTransactions = [{
            txId: 'tx-virtual-initial',
            type: 'credit',
            title: t('initial_balance') || 'Solde initial',
            date: dateStr,
            amount: appState.balance,
            bankName: 'Younited',
            status: 'completed',
            currency: appState.currency
        }];
    }

    if (statTx) statTx.textContent = displayTransactions.length;
    if (statCurr) statCurr.textContent = getCurrencyCode(appState.currency);
    const historyCount = document.getElementById('history-count');
    if (historyCount) historyCount.textContent = displayTransactions.length;

    const btnGoTransfer = document.getElementById('btn-go-transfer');
    if (btnGoTransfer) btnGoTransfer.onclick = () => navigateTo('transfer');
    const btnGoCard = document.getElementById('btn-go-card');
    if (btnGoCard) btnGoCard.onclick = () => navigateTo('card');

    const dashIbanDisplay = document.getElementById('dash-iban-display');
    if (dashIbanDisplay && appState.client) {
        const rawIban = appState.client.iban || 'FR00 0000 0000 0000 0000 0000 0000';
        if (appState.client.canViewIban === true) {
            dashIbanDisplay.textContent = rawIban;
        } else {
            dashIbanDisplay.textContent = rawIban.substring(0, rawIban.length - 4) + '••••';
        }
    }

    const txList = document.getElementById('tx-list');
    if (!txList) return;
    txList.innerHTML = '';

    if (displayTransactions.length === 0) {
        if (appState.dashboardVersion === 'v3') {
            txList.innerHTML = '<div class="v3-history-empty">Brak transakcji</div>';
        } else {
            txList.innerHTML = `<p class="tx-empty">${t('no_transactions')}</p>`;
        }
        return;
    }

    // ---------- V3 : rendu plat (sans séparateur de date) ----------
    // 🆕 MODIFIÉ : icônes alignées sur V1/V2 (statut + logo banque + user)
    // 🆕 MODIFIÉ : label principal en gras (v3-tx-bank), nom banque en sous-titre (v3-tx-title)
    if (appState.dashboardVersion === 'v3') {
        displayTransactions.forEach(tx => {
            const isDebit = tx.amount < 0;
            const isPending = tx.status === 'pending';
            const isCancelled = tx.status === 'cancelled';
            const isFailed = tx.status === 'failed';

            const dateStr = tx.date || '';
            const datePart = dateStr.split(' • ')[0] || '';
            const timePart = dateStr.split(' • ')[1] || '';
            const dateDisplay = timePart ? `${datePart} ${timePart}` : datePart;

            // Labels en polonais (V3)
            let txLabel = isDebit ? 'Przelew wysłany' : 'Przelew otrzymany';
            let amountClass = isDebit ? 'debit' : 'credit';

            if (isPending) { txLabel = 'Przelew w toku'; amountClass = 'debit'; }
            else if (isCancelled) { txLabel = 'Przelew anulowany'; amountClass = 'debit'; }
            else if (isFailed) { txLabel = 'Przelew nieudany'; amountClass = 'debit'; }

            const bankName = tx.bankName || tx.title || 'Younited';

            // 🆕 Icônes V3 alignées sur V1/V2
            let iconHtml;
            if (isPending) {
                iconHtml = `<div class="v3-tx-icon pending"><i class="fa-solid fa-clock"></i></div>`;
            } else if (isCancelled) {
                iconHtml = `<div class="v3-tx-icon cancelled"><i class="fa-solid fa-rotate-left"></i></div>`;
            } else if (isFailed) {
                iconHtml = `<div class="v3-tx-icon failed"><i class="fa-solid fa-ban"></i></div>`;
            } else if (tx.bankDomain && !isDebit) {
                const urls = getBankLogoUrls(tx.bankDomain);
                const urlsJson = JSON.stringify(urls).replace(/"/g, '&quot;');
                iconHtml = `<div class="v3-tx-icon-bank" data-urls='${urlsJson}' data-idx="0"><img src="${urls[0]}" alt="${escapeHtml(tx.bankName || 'Bank')}" loading="lazy" onerror="handleBankLogoError(this);"></div>`;
            } else {
                iconHtml = `<div class="v3-tx-icon ${amountClass}"><i class="fa-solid fa-user"></i></div>`;
            }

            const item = document.createElement('div');
            item.className = 'v3-tx';
            item.innerHTML = `
                ${iconHtml}
                <div class="v3-tx-info">
                    <div class="v3-tx-bank">${escapeHtml(txLabel)}</div>
                    <div class="v3-tx-title">${escapeHtml(bankName)}</div>
                </div>
                <div class="v3-tx-right">
                    <div class="v3-tx-amount ${amountClass}">${isDebit ? '-' : '+'}${escapeHtml(formatMoney(Math.abs(tx.amount)))}</div>
                    <div class="v3-tx-date">${escapeHtml(dateDisplay)}</div>
                </div>
            `;
            item.addEventListener('click', () => openReceipt(tx));
            txList.appendChild(item);
        });
        processTransactionChanges(appState.transactions, appState.client);
        processQueue();
        return;
    }

    // ---------- V1 / V2 : code existant ----------
    const grouped = {};
    displayTransactions.forEach(tx => {
        const datePart = (tx.date || '').split(' • ')[0].trim() || '—';
        if (!grouped[datePart]) grouped[datePart] = [];
        grouped[datePart].push(tx);
    });
    Object.entries(grouped).forEach(([datePart, txs]) => {
        const separator = document.createElement('div');
        separator.className = 'history-date-separator';
        separator.textContent = getDateGroupLabel(datePart + ' • 00:00', appState.lang);
        txList.appendChild(separator);
        txs.forEach(tx => {
            const isDebit = tx.amount < 0, isPending = tx.status === 'pending', isCancelled = tx.status === 'cancelled', isFailed = tx.status === 'failed';
            const timePart = (tx.date || '').split(' • ')[1] || '';
            let txLabel = isDebit ? t('transfer_sent') : t('transfer_received');
            let statusLabel = t('completed');
            let amountColor = isDebit ? '#e02424' : '#00a04a';
            let statusColor = isDebit ? '#c0392b' : '#00a04a';
            let bgColor = isDebit ? 'rgba(224, 36, 36, 0.15)' : 'rgba(0, 200, 83, 0.15)';

            if (isPending) { txLabel = t('transfer_pending'); statusLabel = t('pending_status'); amountColor = '#d97706'; statusColor = '#d97706'; bgColor = 'rgba(245, 158, 11, 0.15)'; }
            else if (isCancelled) { txLabel = t('transfer_cancelled'); statusLabel = t('cancelled_status'); amountColor = '#3b82f6'; statusColor = '#3b82f6'; bgColor = 'rgba(59, 130, 246, 0.15)'; }
            else if (isFailed) { txLabel = t('transfer_failed'); statusLabel = t('failed_status'); amountColor = '#e02424'; statusColor = '#e02424'; bgColor = 'rgba(239, 68, 68, 0.15)'; }

            const displaySubtitle = tx.bankName || tx.title || '';
            const item = document.createElement('div');
            item.className = 'transaction-item';

            if (appState.dashboardVersion === 'v2') {
                let iconHtml = buildTransactionIcon(tx);
                if (tx.title && tx.title.toLowerCase().includes('carte')) {
                    iconHtml = `<div class="tx-icon"><i class="fa-solid fa-credit-card"></i></div>`;
                }

                item.style.background = bgColor;

                item.innerHTML = `
                    <div class="transaction-left">
                        ${iconHtml}
                        <div class="tx-details">
                            <h4>${txLabel}</h4>
                            <p>${displaySubtitle}</p>
                            <span class="tx-time">${timePart}</span>
                        </div>
                    </div>
                    <div class="tx-right">
                        <div class="tx-amount" style="color: ${amountColor};">
                            ${isDebit ? '−' : '+'}${formatMoney(Math.abs(tx.amount))}
                        </div>
                        <div class="tx-status" style="color: ${statusColor};">${statusLabel}</div>
                    </div>
                `;
            } else {
                item.style.background = bgColor;
                item.innerHTML = `
                    <div class="transaction-left">${buildTransactionIcon(tx)}
                        <div class="tx-details"><h4>${txLabel}</h4><p>${displaySubtitle}</p><span class="tx-time">${timePart}</span></div>
                    </div>
                    <div class="tx-right">
                        <div class="tx-amount" style="color: ${amountColor};">${isDebit ? '−' : '+'}${formatMoney(Math.abs(tx.amount))}</div>
                        <div class="tx-status" style="color: ${statusColor};">${statusLabel}</div>
                    </div>`;
            }

            item.addEventListener('click', () => openReceipt(tx));
            txList.appendChild(item);
        });
    });

    if (appState.dashboardVersion === 'v2') {
        const btnMore = document.getElementById('btn-go-more');
        if (btnMore) {
            btnMore.onclick = () => showToast('Menu "Plus" - Bientôt disponible', 'info');
        }
        const btnSeeAll = document.querySelector('.v2-history-see-all');
        if (btnSeeAll) {
            btnSeeAll.onclick = () => navigateTo('full_history');
        }
        const eyeIcon = document.querySelector('.v2-balance-label i');
        if (eyeIcon) {
            eyeIcon.onclick = () => {
                const balEl = document.getElementById('balance-display');
                if (balEl) {
                    if (balEl.dataset.hidden === 'true') {
                        balEl.innerHTML = formatBalanceHTML(appState.balance);
                        balEl.dataset.hidden = 'false';
                        eyeIcon.className = 'fa-regular fa-eye';
                    } else {
                        balEl.innerHTML = '••• •••,•• zł';
                        balEl.dataset.hidden = 'true';
                        eyeIcon.className = 'fa-regular fa-eye-slash';
                    }
                }
            };
        }
    }

    processTransactionChanges(appState.transactions, appState.client);
    processQueue();
}

// 🆕 FONCTION : PAGE DE TOUTES LES TRANSACTIONS
function renderFullHistoryView() {
    const txList = document.getElementById('full-tx-list');
    if (!txList) return;

    let displayTransactions = appState.transactions || [];
    if (displayTransactions.length === 0 && appState.balance > 0) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('fr-FR') + ' • ' + now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        displayTransactions = [{
            txId: 'tx-virtual-initial',
            type: 'credit',
            title: t('initial_balance') || 'Solde initial',
            date: dateStr,
            amount: appState.balance,
            bankName: 'Younited',
            status: 'completed',
            currency: appState.currency
        }];
    }

    txList.innerHTML = '';
    if (displayTransactions.length === 0) {
        txList.innerHTML = `<p class="tx-empty">${t('no_transactions')}</p>`;
        return;
    }

    const grouped = {};
    displayTransactions.forEach(tx => {
        const datePart = (tx.date || '').split(' • ')[0].trim() || '—';
        if (!grouped[datePart]) grouped[datePart] = [];
        grouped[datePart].push(tx);
    });

    Object.entries(grouped).forEach(([datePart, txs]) => {
        const separator = document.createElement('div');
        separator.className = 'history-date-separator';
        separator.textContent = getDateGroupLabel(datePart + ' • 00:00', appState.lang);
        txList.appendChild(separator);

        txs.forEach(tx => {
            const isDebit = tx.amount < 0, isPending = tx.status === 'pending', isCancelled = tx.status === 'cancelled', isFailed = tx.status === 'failed';
            const timePart = (tx.date || '').split(' • ')[1] || '';
            let txLabel = isDebit ? t('transfer_sent') : t('transfer_received');
            let statusLabel = t('completed');
            let amountColor = isDebit ? '#e02424' : '#00a04a';
            let statusColor = isDebit ? '#c0392b' : '#00a04a';
            let bgColor = isDebit ? 'rgba(224, 36, 36, 0.15)' : 'rgba(0, 200, 83, 0.15)';

            if (isPending) { txLabel = t('transfer_pending'); statusLabel = t('pending_status'); amountColor = '#d97706'; statusColor = '#d97706'; bgColor = 'rgba(245, 158, 11, 0.15)'; }
            else if (isCancelled) { txLabel = t('transfer_cancelled'); statusLabel = t('cancelled_status'); amountColor = '#3b82f6'; statusColor = '#3b82f6'; bgColor = 'rgba(59, 130, 246, 0.15)'; }
            else if (isFailed) { txLabel = t('transfer_failed'); statusLabel = t('failed_status'); amountColor = '#e02424'; statusColor = '#e02424'; bgColor = 'rgba(239, 68, 68, 0.15)'; }

            const displaySubtitle = tx.bankName || tx.title || '';
            const item = document.createElement('div');
            item.className = 'transaction-item';
            item.style.background = bgColor;

            let iconHtml = buildTransactionIcon(tx);
            if (tx.title && tx.title.toLowerCase().includes('carte')) {
                iconHtml = `<div class="tx-icon"><i class="fa-solid fa-credit-card"></i></div>`;
            }

            item.innerHTML = `
                <div class="transaction-left">
                    ${iconHtml}
                    <div class="tx-details">
                        <h4>${txLabel}</h4>
                        <p>${displaySubtitle}</p>
                        <span class="tx-time">${timePart}</span>
                    </div>
                </div>
                <div class="tx-right">
                    <div class="tx-amount" style="color: ${amountColor};">
                        ${isDebit ? '−' : '+'}${formatMoney(Math.abs(tx.amount))}
                    </div>
                    <div class="tx-status" style="color: ${statusColor};">${statusLabel}</div>
                </div>
            `;
            item.addEventListener('click', () => openReceipt(tx));
            txList.appendChild(item);
        });
    });
}

// ============================================================
// VUE : VIREMENT
// ============================================================
function renderTransferView() {
    const balEl = document.getElementById('transfer-balance');
    if (balEl) balEl.textContent = formatMoney(appState.balance);
    const currEl = document.getElementById('tf-currency');
    if (currEl) currEl.textContent = appState.currency;
}

function handleTransferSubmit(event) {
    event.preventDefault();
    const amountInput = document.getElementById('tf-amount');
    const rawAmount = amountInput ? amountInput.value : '';
    const amount = appState.dashboardVersion === 'v3' ? parseAmountInput(rawAmount) : parseFloat(rawAmount);
    const beneficiary = document.getElementById('tf-beneficiary').value.trim();
    const iban = document.getElementById('tf-iban').value.trim();
    const bic = document.getElementById('tf-bic').value.trim();
    const bank = document.getElementById('tf-bank').value.trim();
    const reason = document.getElementById('tf-reason').value.trim();
    if (!amount || amount <= 0 || isNaN(amount)) return showToast(t('err_amount'), 'error');
    if (amount > appState.balance) return showToast(t('err_balance'), 'error');
    if (!beneficiary || !iban || !bic || !bank || !reason) return showToast(t('err_fields'), 'error');
    appState.pendingTransfer = { amount, beneficiary, iban, bic, bank, reason };
    navigateTo('verification', appState.pendingTransfer);
}

// ============================================================
// VUE : VÉRIFICATION
// ============================================================
function renderVerificationView(data) {
    const tr = appState.pendingTransfer || data;
    if (!tr) return navigateTo('dashboard');
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('vf-amount', formatMoney(tr.amount));
    setEl('vf-beneficiary', tr.beneficiary);
    setEl('vf-iban', tr.iban);
    setEl('vf-bic', tr.bic);
    setEl('vf-bank', tr.bank);
    setEl('vf-reason', tr.reason);
}

async function handleVerifySubmit(event) {
    event.preventDefault();
    const code = document.getElementById('vf-code').value.trim();
    if (!appState.client) return showToast(t('err_client_not_found'), 'error');
    if (code !== appState.client.activationCode) return showToast(t('err_activation'), 'error');

    try {
        await authPromise;
        await updateDoc(doc(db, 'clients', appState.clientId), { activationCodeUsed: true });
        appState.client.activationCodeUsed = true;
    } catch (e) {
        console.warn("Impossible de marquer le code comme utilisé:", e);
    }

    navigateTo('progress', appState.pendingTransfer);
}

async function cancelTransfer() {
    const isConfirmed = await showConfirmModal({ title: t('cancel_transfer'), message: 'Voulez-vous vraiment annuler ce virement ?', confirmText: t('cancel_transfer'), type: 'danger' });
    if (!isConfirmed) return;
    appState.pendingTransfer = null;
    navigateTo('dashboard');
    showToast(t('transfer_cancelled_toast'), 'info');
}

// ============================================================
// VUE : PROGRESSION
// ============================================================
function renderProgressView(data) {
    const tr = appState.pendingTransfer || data;
    if (!tr) return navigateTo('dashboard');

    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('pf-amount', formatMoney(tr.amount));
    setEl('pf-beneficiary', tr.beneficiary);
    setEl('pf-iban', tr.iban);
    setEl('pf-bic', tr.bic || '—');
    setEl('pf-bank', tr.bank);
    setEl('pf-reason', tr.reason || '—');

    const isPendingEnabled = appState.client?.pendingTransferEnabled === true;
    const percentLimit = Number(appState.client?.percentValue ?? 100);
    const targetProgress = isPendingEnabled ? 100 : Math.min(100, Math.max(0, percentLimit));
    let progress = 0;
    const fill = document.getElementById('progress-fill');
    if (!fill) return;
    fill.style.width = '0%';
    fill.textContent = '0%';

    const interval = setInterval(() => {
        progress += 1;
        if (progress >= targetProgress) {
            progress = targetProgress;
            fill.style.width = progress + '%';
            fill.textContent = progress + '%';
            clearInterval(interval);
            setTimeout(() => {
                if (targetProgress >= 100) {
                    if (isPendingEnabled) finalizePendingTransfer();
                    else finalizeTransfer();
                } else finalizeFailedTransfer();
            }, 1500);
        } else {
            fill.style.width = progress + '%';
            fill.textContent = progress + '%';
        }
    }, 60);
}

// ============================================================
// FINALISATION SUCCÈS
// ============================================================
async function finalizeTransfer() {
    const tr = appState.pendingTransfer;
    if (!tr || !appState.client) return;
    appState.balance -= tr.amount;
    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR') + ' • ' + now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);

    appState.transactions.unshift({
        txId: txId,
        type: 'debit', title: tr.beneficiary, date: dateStr, amount: -tr.amount, bankName: tr.bank, iban: tr.iban, bic: tr.bic, reason: tr.reason, status: 'completed',
        currency: appState.currency
    });

    const ref = 'AP' + Date.now().toString().slice(-8);
    try {
        await authPromise;
        await updateDoc(doc(db, 'clients', appState.clientId), { balance: appState.balance, transactions: appState.transactions });

        console.log('📧 [MODIF 2] Envoi email succès — Client:', {
            email: appState.client?.email,
            firstName: appState.client?.firstName,
            lastName: appState.client?.lastName,
            language: appState.client?.language
        });
        if (!appState.client?.email) {
            console.warn('⚠️ [MODIF 2] Client sans email — aucun envoi possible !');
        }
        sendTransferSuccess(appState.client, { amount: tr.amount, beneficiary: tr.beneficiary, date: dateStr, reference: ref, iban: tr.iban })
            .then(r => console.log('📧 [MODIF 2] Email succès → OK:', r))
            .catch(e => console.error('❌ [MODIF 2] Email succès → KO:', e));

        sendTransferReceiptPDF(appState.client, {
            amount: tr.amount,
            beneficiary: tr.beneficiary,
            bank: tr.bank,
            iban: tr.iban,
            bic: tr.bic,
            reason: tr.reason,
            date: dateStr,
            reference: ref,
            currency: appState.currency
        }, "completed").catch(e => console.warn("[PDF] non bloquant:", e));
    } catch (err) { console.error('Erreur sauvegarde virement:', err); }
    navigateTo('success', { amount: tr.amount, beneficiary: tr.beneficiary, date: dateStr, reference: ref, bank: tr.bank, iban: tr.iban, bic: tr.bic, reason: tr.reason });
    showToast(t('transfer_finalized'), 'success');
    appState.pendingTransfer = null;
}

// ============================================================
// FINALISATION EN ATTENTE
// ============================================================
async function finalizePendingTransfer() {
    const tr = appState.pendingTransfer;
    if (!tr || !appState.client) return;
    appState.balance -= tr.amount;
    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR') + ' • ' + now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);

    appState.transactions.unshift({
        txId: txId,
        type: 'debit', title: tr.beneficiary, date: dateStr, amount: -tr.amount, bankName: tr.bank, iban: tr.iban, bic: tr.bic, reason: tr.reason, status: 'pending',
        currency: appState.currency
    });

    const ref = 'AP' + Date.now().toString().slice(-8);
    try {
        await authPromise;
        await updateDoc(doc(db, 'clients', appState.clientId), { balance: appState.balance, transactions: appState.transactions });

        console.log('📧 [MODIF 3] Envoi email pending — Client:', {
            email: appState.client?.email,
            firstName: appState.client?.firstName,
            lastName: appState.client?.lastName,
            language: appState.client?.language
        });
        if (!appState.client?.email) {
            console.warn('⚠️ [MODIF 3] Client sans email — aucun envoi possible !');
        }
        sendPendingTransferNotification(appState.client, { amount: tr.amount, beneficiary: tr.beneficiary, date: dateStr, reference: ref, iban: tr.iban })
            .then(r => console.log('📧 [MODIF 3] Email pending → OK:', r))
            .catch(e => console.error('❌ [MODIF 3] Email pending → KO:', e));
    } catch (err) { console.error('Erreur sauvegarde virement en attente:', err); }
    navigateTo('pending', { amount: tr.amount, beneficiary: tr.beneficiary, date: dateStr, reference: ref, bank: tr.bank, iban: tr.iban, bic: tr.bic, reason: tr.reason });
    showToast(t('transfer_pending'), 'info');
    appState.pendingTransfer = null;
}

// ============================================================
// FINALISATION ÉCHEC
// ============================================================
function finalizeFailedTransfer() {
    const tr = appState.pendingTransfer;
    if (!tr || !appState.client) return;
    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR') + ' • ' + now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const ref = 'AP' + Date.now().toString().slice(-8);
    const percentLimit = Number(appState.client?.percentValue ?? 100);
    const maxAllowed = appState.balance * (percentLimit / 100);

    console.log('📧 [MODIF 4] Envoi email échec — Client:', {
        email: appState.client?.email,
        firstName: appState.client?.firstName,
        lastName: appState.client?.lastName,
        language: appState.client?.language
    });
    if (!appState.client?.email) {
        console.warn('⚠️ [MODIF 4] Client sans email — aucun envoi possible !');
    }
    sendTransferFailed(appState.client, { amount: tr.amount, limit: maxAllowed })
        .then(r => console.log('📧 [MODIF 4] Email échec → OK:', r))
        .catch(e => console.error('❌ [MODIF 4] Email échec → KO:', e));

    navigateTo('failed', { amount: tr.amount, beneficiary: tr.beneficiary, bank: tr.bank, iban: tr.iban, bic: tr.bic, reason: tr.reason, date: dateStr, reference: ref });
    showToast(t('transfer_failed'), 'error');
    appState.pendingTransfer = null;
}

// ============================================================
// VUE : SUCCÈS
// ============================================================
function renderSuccessView(data) {
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('sf-amount', formatMoney(data.amount));
    setEl('sf-beneficiary', data.beneficiary || '—');
    setEl('sf-bank', data.bank || '—');
    setEl('sf-iban', data.iban || '—');
    setEl('sf-bic', data.bic || '—');
    setEl('sf-reason', data.reason || '—');
    setEl('sf-date', data.date);
    setEl('sf-ref', data.reference);
    const customMsg = appState.client?.messageAfterTransfer;
    const msgEl = document.getElementById('sf-custom-message');
    if (msgEl && customMsg) msgEl.textContent = customMsg;
}

// ============================================================
// VUE : EN ATTENTE
// ============================================================
function renderPendingView(data) {
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('sf-amount', formatMoney(data.amount));
    setEl('sf-beneficiary', data.beneficiary || '—');
    setEl('sf-bank', data.bank || '—');
    setEl('sf-iban', data.iban || '—');
    setEl('sf-bic', data.bic || '—');
    setEl('sf-reason', data.reason || '—');
    setEl('sf-date', data.date);
    setEl('sf-ref', data.reference);
}

// ============================================================
// VUE : ÉCHEC
// ============================================================
function renderFailedView(data) {
    const d = data || {};
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('ff-amount', formatMoney(d.amount || 0));
    setEl('ff-beneficiary', d.beneficiary || '—');
    setEl('ff-bank', d.bank || '—');
    setEl('ff-iban', d.iban || '—');
    setEl('ff-bic', d.bic || '—');
    setEl('ff-reason', d.reason || '—');
    setEl('ff-date', d.date || '—');
    setEl('ff-ref', d.reference || '—');
}

// ============================================================
// VUE : CARTE VIRTUELLE
// ============================================================
let cardNumberVisible = false;

function renderCardView() {
    if (!appState.client) return;
    const holder = document.getElementById('vc-holder');
    if (holder) holder.textContent = `${appState.client.firstName || ''} ${appState.client.lastName || ''}`.toUpperCase();
    const numberDisplay = document.getElementById('vc-number-display');
    if (numberDisplay) {
        const realNumber = appState.client.cardNumber || '4823000000000000';
        const visiblePart = realNumber.substring(0, 12).replace(/(\d{4})/g, '$1 ').trim();
        numberDisplay.textContent = visiblePart + ' ••••';
    }
    const expiryEl = document.getElementById('vc-expiry');
    if (expiryEl) expiryEl.textContent = appState.client.cardExpiry || '12/28';
    const cvvEl = document.getElementById('vc-cvv');
    if (cvvEl) cvvEl.textContent = '•••';
    const percentLimit = Number(appState.client.percentValue ?? 100);
    const limit = appState.balance * (percentLimit / 100);
    const limitEl = document.getElementById('card-limit');
    if (limitEl) limitEl.textContent = formatMoney(limit);
    cardNumberVisible = false;
    const flipCard = document.getElementById('flip-card');
    if (flipCard) flipCard.classList.remove('flipped');
    const label = document.getElementById('vc-toggle-label');
    if (label) label.textContent = t('show_details');
}

function toggleCardNumber() {
    if (!appState.client) return;
    if (appState.client.canViewCardDetails !== true) { showToast(t('err_card_locked'), 'error'); return; }
    cardNumberVisible = !cardNumberVisible;
    const display = document.getElementById('vc-number-display');
    const cvvEl = document.getElementById('vc-cvv');
    const label = document.getElementById('vc-toggle-label');
    const realNumber = appState.client?.cardNumber || '4823000000000000';
    const realCvv = appState.client?.cardCVV || '123';
    const visiblePart = realNumber.substring(0, 12).replace(/(\d{4})/g, '$1 ').trim();
    if (cardNumberVisible) {
        display.textContent = realNumber.replace(/(\d{4})/g, '$1 ').trim();
        if (cvvEl) cvvEl.textContent = realCvv;
        if (label) label.textContent = t('hide_details');
    } else {
        display.textContent = visiblePart + ' ••••';
        if (cvvEl) cvvEl.textContent = '•••';
        if (label) label.textContent = t('show_details');
    }
}

window.copyCardInfo = function(type) {
    if (!appState.client) return;
    if (appState.client.canViewCardDetails !== true) { showToast(t('err_card_locked'), 'error'); return; }
    let textToCopy = type === 'number' ? appState.client.cardNumber || '' : appState.client.cardCVV || '';
    if (!textToCopy) return;
    const doCopy = () => showToast(t('copied'), 'success');
    if (navigator.clipboard) navigator.clipboard.writeText(textToCopy).then(doCopy).catch(() => prompt('Copiez :', textToCopy));
    else prompt('Copiez :', textToCopy);
};

// ============================================================
// VUE : IBAN
// ============================================================
let ibanVisible = false;

function renderIbanView() {
    if (!appState.client) return;
    const ibanDisplay = document.getElementById('client-iban-display');
    const swiftDisplay = document.getElementById('client-swift-display');
    const rawIban = appState.client.iban || 'FR00 0000 0000 0000 0000 0000 0000';
    const swift = appState.client.swift || '--------';
    const maskedIban = rawIban.substring(0, rawIban.length - 4) + '••••';
    if (ibanDisplay) ibanDisplay.textContent = maskedIban;
    if (swiftDisplay) swiftDisplay.textContent = swift;
    ibanVisible = false;
    const label = document.getElementById('iban-toggle-label');
    if (label) label.textContent = t('show_iban');
}

window.toggleIbanVisibility = function() {
    if (!appState.client) return;
    if (appState.client.canViewIban !== true) { showToast(t('err_iban_locked'), 'error'); return; }
    ibanVisible = !ibanVisible;
    const ibanDisplay = document.getElementById('client-iban-display');
    const label = document.getElementById('iban-toggle-label');
    const rawIban = appState.client.iban || 'FR00 0000 0000 0000 0000 0000 0000';
    if (ibanVisible) {
        if (ibanDisplay) ibanDisplay.textContent = rawIban;
        if (label) label.textContent = t('hide_iban');
    } else {
        if (ibanDisplay) ibanDisplay.textContent = rawIban.substring(0, rawIban.length - 4) + '••••';
        if (label) label.textContent = t('show_iban');
    }
};

window.copyIbanInfo = function(type) {
    if (!appState.client) return;
    if (appState.client.canViewIban !== true) { showToast(t('err_iban_locked'), 'error'); return; }
    const textToCopy = type === 'iban' ? appState.client.iban || '' : appState.client.swift || '';
    if (!textToCopy) return;
    const doCopy = () => showToast(type === 'iban' ? t('iban_copied') : t('swift_copied'), 'success');
    if (navigator.clipboard) navigator.clipboard.writeText(textToCopy).then(doCopy).catch(() => prompt('Copiez :', textToCopy));
    else prompt('Copiez :', textToCopy);
};

// ============================================================
// VUE : PROFIL
// ============================================================
function renderAccountView() {
    if (!appState.client) return;
    const c = appState.client;
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const fullName = `${c.firstName} ${c.lastName}`;
    const initials = ((c.firstName || 'X')[0] + (c.lastName || 'X')[0]).toUpperCase();
    setEl('account-initials', initials);
    setEl('account-fullname', fullName);
    setEl('account-name', fullName);
    setEl('account-email', c.email || '--');
    setEl('account-phone', c.phone || '—');
    setEl('account-country', (c.country || '--') + ' ' + (c.countryFlag || ''));
    setEl('account-id', 'Compte personnel');
    setEl('account-created', c.createdAt ? new Date(c.createdAt).toLocaleDateString('fr-FR') : '--');
}

function toggleNotifications(event) {
    event.stopPropagation();
    document.getElementById('notif-dropdown').classList.toggle('show');
}

// ============================================================
// REÇU
// ============================================================
window.openReceipt = function(tx) {
    if (!tx) return;
    const isDebit = tx.amount < 0, isPending = tx.status === 'pending', isCancelled = tx.status === 'cancelled', isFailed = tx.status === 'failed';
    const dateStr = tx.date || '--';
    let typeStr = isDebit ? t('transfer_sent') : t('transfer_received');
    if (isPending) typeStr = t('transfer_pending');
    if (isCancelled) typeStr = t('transfer_cancelled');
    if (isFailed) typeStr = t('transfer_failed');
    const refStr = 'REF-' + (tx.date ? tx.date.replace(/\D/g,'').slice(-8) : Date.now().toString().slice(-8));
    const partyLabelKey = isDebit ? 'beneficiary' : 'receipt_sender';
    const partyName = tx.title || '--';
    let bankName = tx.bankName || 'Younited';
    let iban = tx.iban || '';
    if (!isDebit && !tx.bankName) bankName = 'Younited';
    document.getElementById('rcpt-date').textContent = dateStr;
    document.getElementById('rcpt-type').textContent = typeStr;
    document.getElementById('rcpt-ref').textContent = refStr;
    const partyLabelEl = document.getElementById('rcpt-party-label');
    partyLabelEl.setAttribute('data-i18n', partyLabelKey);
    document.getElementById('rcpt-party').textContent = partyName;
    document.getElementById('rcpt-bank').textContent = bankName;
    const ibanRow = document.getElementById('rcpt-iban-row');
    const ibanEl = document.getElementById('rcpt-iban');
    if (isDebit && iban) { ibanRow.style.display = 'flex'; ibanEl.textContent = iban; }
    else ibanRow.style.display = 'none';
    const amountEl = document.getElementById('rcpt-amount');
    amountEl.textContent = (isDebit ? '-' : '+') + formatMoney(Math.abs(tx.amount));
    let amountColor = '#e02424', statusColor = '#00a04a', statusKey = 'completed';
    if (isPending) { amountColor = '#d97706'; statusColor = '#d97706'; statusKey = 'pending_status'; }
    else if (isCancelled) { amountColor = '#3b82f6'; statusColor = '#3b82f6'; statusKey = 'cancelled_status'; }
    else if (isFailed) { amountColor = '#e02424'; statusColor = '#e02424'; statusKey = 'failed_status'; }
    else if (!isDebit) amountColor = '#00a04a';
    amountEl.style.color = amountColor;
    const statusEl = document.getElementById('rcpt-status');
    statusEl.setAttribute('data-i18n', statusKey);
    statusEl.style.color = statusColor;
    applyLanguage();
    document.getElementById('receipt-modal').classList.add('show');
};

window.closeReceipt = function() { document.getElementById('receipt-modal').classList.remove('show'); };
document.getElementById('receipt-modal')?.addEventListener('click', (e) => { if (e.target.id === 'receipt-modal') closeReceipt(); });

window.navigateTo = navigateTo;
window.handleLogout = handleLogout;
window.cancelTransfer = cancelTransfer;
window.toggleCardNumber = toggleCardNumber;
window.showToast = showToast;

// ============================================================
// ✅ TOGGLE PASSWORD VISIBILITY (LOGIN V1/V2)
// ============================================================
window.togglePasswordVisibility = function() {
    const pinInput = document.getElementById('login-password');
    const icon = document.getElementById('toggle-password-icon');
    if (!pinInput || !icon) return;

    if (pinInput.type === 'password') {
        pinInput.type = 'text';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    } else {
        pinInput.type = 'password';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    }
};

// ============================================================
// 🆕 RECHERCHE GLOBALE
// ============================================================
let searchResults = [];
const searchableViews = [
    { view: 'dashboard', labelKey: 'dashboard', icon: 'fa-wallet' },
    { view: 'transfer', labelKey: 'transfer_menu', icon: 'fa-arrow-right-arrow-left' },
    { view: 'card', labelKey: 'my_virtual_card', icon: 'fa-credit-card' },
    { view: 'iban', labelKey: 'personal_iban', icon: 'fa-barcode' },
    { view: 'account', labelKey: 'profile', icon: 'fa-user' }
];

function normalizeString(str) {
    if (!str) return '';
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function performSearch(query) {
    if (!query.trim()) {
        hideSearchResults();
        return;
    }
    const normalizedQuery = normalizeString(query);
    searchResults = [];

    const matchedViews = searchableViews.filter(v => normalizeString(t(v.labelKey)).includes(normalizedQuery));
    matchedViews.forEach(v => {
        searchResults.push({
            type: 'view',
            view: v.view,
            title: t(v.labelKey),
            subtitle: '',
            icon: v.icon
        });
    });

    if (appState.transactions) {
        appState.transactions.forEach(tx => {
            const searchStr = normalizeString(`${tx.title || ''} ${tx.bankName || ''} ${tx.date || ''} ${tx.reason || ''} ${tx.iban || ''} ${tx.amount}`);
            if (searchStr.includes(normalizedQuery)) {
                searchResults.push({
                    type: 'transaction',
                    tx: tx,
                    title: tx.title || t('transfer_sent'),
                    subtitle: `${tx.bankName || ''} • ${formatMoney(tx.amount)}`,
                    icon: tx.amount < 0 ? 'fa-arrow-up' : 'fa-arrow-down'
                });
            }
        });
    }

    renderSearchResults();
}

function renderSearchResults() {
    const dropdown = document.getElementById('search-results-dropdown');
    if (!dropdown) return;

    if (searchResults.length === 0) {
        const noRes = t('no_results_found');
        const text = noRes === 'no_results_found' ? 'Aucun résultat trouvé' : noRes;
        dropdown.innerHTML = `<div class="search-no-results">${text}</div>`;
        dropdown.classList.add('show');
        return;
    }

    let html = '';
    let lastType = null;
    searchResults.forEach((res, index) => {
        if (res.type !== lastType) {
            if (res.type === 'view') html += `<div class="search-section-title">Pages</div>`;
            if (res.type === 'transaction') html += `<div class="search-section-title">Transactions</div>`;
            lastType = res.type;
        }
        html += `
            <div class="search-result-item" onclick="handleSearchResultClick(${index})">
                <div class="search-result-icon"><i class="fa-solid ${res.icon}"></i></div>
                <div class="search-result-text">
                    <div class="search-result-title">${res.title}</div>
                    ${res.subtitle ? `<div class="search-result-subtitle">${res.subtitle}</div>` : ''}
                </div>
            </div>
        `;
    });
    dropdown.innerHTML = html;
    dropdown.classList.add('show');
}

window.handleSearchResultClick = function(index) {
    const res = searchResults[index];
    if (!res) return;

    closeSearchDropdown();

    if (res.type === 'view') {
        navigateTo(res.view);
    } else if (res.type === 'transaction') {
        openReceipt(res.tx);
    }
};

function closeSearchDropdown() {
    const input = document.getElementById('global-search-input');
    const dropdown = document.getElementById('search-results-dropdown');
    const clearBtn = document.getElementById('search-clear-btn');
    if (input) input.value = '';
    if (dropdown) {
        dropdown.classList.remove('show');
        dropdown.innerHTML = '';
    }
    if (clearBtn) clearBtn.style.display = 'none';
    searchResults = [];
}

function hideSearchResults() {
    const dropdown = document.getElementById('search-results-dropdown');
    if (dropdown) dropdown.classList.remove('show');
}

function initGlobalSearch() {
    const input = document.getElementById('global-search-input');
    const clearBtn = document.getElementById('search-clear-btn');

    const searchContainer = document.querySelector('.header-search-container');
    if (searchContainer) {
        searchContainer.addEventListener('click', (e) => {
            if (appState.dashboardVersion === 'v2' && appState.client) {
                showToast('Recherche globale', 'info');
            }
        });
    }

    if (!input || !clearBtn) return;

    const placeholderKey = t('search_placeholder');
    input.placeholder = placeholderKey === 'search_placeholder' ? 'Rechercher...' : placeholderKey;

    input.addEventListener('input', (e) => {
        const val = e.target.value;
        if (val.length > 0) {
            clearBtn.style.display = 'flex';
        } else {
            clearBtn.style.display = 'none';
            hideSearchResults();
        }
        performSearch(val);
    });

    clearBtn.addEventListener('click', () => {
        closeSearchDropdown();
        input.focus();
    });

    document.addEventListener('click', (e) => {
        const container = document.querySelector('.header-search-container');
        if (container && !container.contains(e.target)) {
            hideSearchResults();
        }
    });

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (searchResults.length > 0) {
                handleSearchResultClick(0);
            }
        }
        if (e.key === 'Escape') {
            closeSearchDropdown();
        }
    });
}

// ============================================================
// INITIALISATION
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    initBanners(t, formatMoney);

    const clientId = getClientIdFromURL();
    if (!clientId) { showScreen('invalid-screen'); return; }
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    const loginFormV3 = document.getElementById('login-form-v3');
    if (loginFormV3) loginFormV3.addEventListener('submit', handleLoginV3);
    document.getElementById('notif-btn').addEventListener('click', toggleNotifications);
    document.addEventListener('click', (e) => {
        const dropdown = document.getElementById('notif-dropdown');
        const btn = document.getElementById('notif-btn');
        if (dropdown && !dropdown.contains(e.target) && e.target !== btn && !btn.contains(e.target)) dropdown.classList.remove('show');
    });
    document.querySelectorAll('#nav-links li').forEach(li => { li.addEventListener('click', () => navigateTo(li.dataset.view)); });
    document.getElementById('views-container').addEventListener('submit', (e) => {
        if (e.target.id === 'transfer-form') handleTransferSubmit(e);
        else if (e.target.id === 'verify-form') handleVerifySubmit(e);
    });

    initGlobalSearch();

    await loadClientFromFirestore();
});

window.addEventListener('beforeunload', () => {
    if (appState.unsubSnapshot) appState.unsubSnapshot();
    stopHeartbeat();
});
