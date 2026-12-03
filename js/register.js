// ============================================================
// YOUNITED - Logique d'inscription client (Traduction Totale)
// ============================================================

import {
    db,
    doc,
    getDoc,
    updateDoc
} from './firebase-config.js';

import { sendAdminRegistrationNotification } from './registration-emails.js';

// Dictionnaire de base (Français)
const BASE_TEXTS = {
    title: "Complétez votre inscription",
    subtitle: "Ce lien a été généré par notre service de crédit financier privé. Complétez le formulaire ci-dessous pour soumettre votre demande de prêt au traitement administratif.",
    lblFullname: "Nom et prénom",
    phFullname: "Votre nom complet",
    lblDob: "Date de naissance",
    lblAddress: "Adresse de résidence ou de domicile",
    phAddress: "Votre adresse complète",
    lblPhone: "Numéro de téléphone actif",
    phPhone: "+00 00 00 00 00",
    lblEmail: "Adresse Gmail",
    lblCountry: "Pays",
    lblAmount: "Montant souhaité",
    phAmount: "Ex: 5000",
    lblReason: "Raison de l'inscription",
    phReason: "Expliquez brièvement votre demande...",
    lblConsent: "J'ai lu et j'accepte la politique de confidentialité et le traitement de mes données personnelles.",
    btnSubmit: "Terminer mon inscription",
    processing: "Votre inscription a bien été enregistrée. Elle est actuellement en cours de traitement par notre service administratif. Vous recevrez un email à votre adresse Gmail dès que votre dossier aura été traité et que vos identifiants de connexion seront disponibles. Merci pour votre confiance et votre patience.",
    expiredTitle: "Lien expiré",
    expiredDesc: "Ce lien d'inscription a déjà été utilisé ou a été révoqué. Il ne peut plus être utilisé pour une nouvelle inscription.",
    // 🆕 Textes pour le sélecteur de date
    pickerTitle: "Définir la date",
    pickerCancel: "Annuler",
    pickerConfirm: "Définir",
    monthsList: "Janvier,Février,Mars,Avril,Mai,Juin,Juillet,Août,Septembre,Octobre,Novembre,Décembre"
};

let currentLinkData = null;
let translatedTexts = null;

// Fonction pour traduire TOUT le dictionnaire en UN SEUL appel API
async function getExactTranslations(targetLang) {
    if (targetLang === 'fr') return BASE_TEXTS;

    const cacheKey = `trans_reg_${targetLang}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
        try { return JSON.parse(cached); } catch (e) {}
    }

    try {
        const keys = Object.keys(BASE_TEXTS);
        const textsToTranslate = keys.map(k => BASE_TEXTS[k]);
        const joinedText = textsToTranslate.join(' ||| ');

        const response = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=fr&tl=${targetLang}&dt=t&q=${encodeURIComponent(joinedText)}`);
        const data = await response.json();
        
        let fullTranslatedText = data[0].map(item => item[0]).join('');
        let translatedArray = fullTranslatedText.split('|||').map(s => s.trim());

        if (translatedArray.length !== keys.length) {
            console.warn("Découpage de traduction imparfait, fallback en français.");
            return BASE_TEXTS; 
        }

        const newTranslations = {};
        keys.forEach((key, index) => {
            newTranslations[key] = translatedArray[index] || BASE_TEXTS[key];
        });

        localStorage.setItem(cacheKey, JSON.stringify(newTranslations));
        return newTranslations;

    } catch (e) {
        console.warn("Erreur de traduction:", e);
        return BASE_TEXTS;
    }
}

const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get('token');

const formScreen = document.getElementById('form-screen');
const processingScreen = document.getElementById('processing-screen');
const expiredScreen = document.getElementById('expired-screen');
const form = document.getElementById('registration-form');
const btnSubmit = document.getElementById('btn-submit');

async function initRegistration() {
    if (!token) return showExpiredScreen();

    try {
        const docRef = doc(db, 'registration_links', token);
        const docSnap = await getDoc(docRef);

        if (!docSnap.exists()) return showExpiredScreen();

        currentLinkData = docSnap.data();
        const lang = currentLinkData.language || 'fr';

        // 1. Chargement des traductions exactes
        translatedTexts = await getExactTranslations(lang);

        // 2. Si c'est de l'arabe ou hébreu (RTL), on inverse l'affichage
        if (['ar', 'he', 'fa', 'ur'].includes(lang)) {
            document.body.setAttribute('dir', 'rtl');
            document.body.style.textAlign = 'right';
            document.querySelectorAll('label').forEach(el => el.style.justifyContent = 'flex-start');
            document.getElementById('lbl-consent').style.textAlign = 'right';
        }

        if (currentLinkData.status !== 'pending') return showExpiredScreen();

        // 3. Application des textes avec ICÔNES FontAwesome
        document.getElementById('page-title').textContent = translatedTexts.title;
        document.getElementById('page-subtitle').textContent = translatedTexts.subtitle;
        
        document.getElementById('lbl-fullname').innerHTML = `<i class="fa-solid fa-user"></i> ${translatedTexts.lblFullname}`;
        document.getElementById('reg-fullname').placeholder = translatedTexts.phFullname;
        
        document.getElementById('lbl-dob').innerHTML = `<i class="fa-solid fa-calendar-days"></i> ${translatedTexts.lblDob}`;
        
        document.getElementById('lbl-address').innerHTML = `<i class="fa-solid fa-house"></i> ${translatedTexts.lblAddress}`;
        document.getElementById('reg-address').placeholder = translatedTexts.phAddress;
        
        document.getElementById('lbl-phone').innerHTML = `<i class="fa-solid fa-phone"></i> ${translatedTexts.lblPhone}`;
        document.getElementById('reg-phone').placeholder = translatedTexts.phPhone; 
        
        document.getElementById('lbl-email').innerHTML = `<i class="fa-solid fa-envelope"></i> ${translatedTexts.lblEmail}`;
        
        document.getElementById('lbl-country').innerHTML = `<i class="fa-solid fa-earth-americas"></i> ${translatedTexts.lblCountry}`;
        
        document.getElementById('lbl-amount').innerHTML = `<i class="fa-solid fa-money-bill-wave"></i> ${translatedTexts.lblAmount}`;
        document.getElementById('reg-amount').placeholder = translatedTexts.phAmount;
        
        document.getElementById('lbl-reason').innerHTML = `<i class="fa-solid fa-comment-dots"></i> ${translatedTexts.lblReason}`;
        document.getElementById('reg-reason').placeholder = translatedTexts.phReason;
        
        document.getElementById('lbl-consent').textContent = translatedTexts.lblConsent;
        
        btnSubmit.textContent = translatedTexts.btnSubmit;
        document.getElementById('processing-message').textContent = translatedTexts.processing;
        document.getElementById('expired-title').textContent = translatedTexts.expiredTitle;
        document.getElementById('expired-desc').textContent = translatedTexts.expiredDesc;

        // 🆕 INITIALISATION DU SÉLECTEUR DE DATE TRADUIT
        const translatedMonths = translatedTexts.monthsList ? translatedTexts.monthsList.split(',') : [];
        
        if (window.updateDatePickerLanguage) {
            window.updateDatePickerLanguage(
                lang, 
                translatedTexts.pickerTitle, 
                translatedMonths, 
                translatedTexts.pickerCancel, 
                translatedTexts.pickerConfirm
            );
        }

        // Pré-remplissage
        document.getElementById('reg-email').value = currentLinkData.email;
        
        // Drapeau
        let countryDisplay = currentLinkData.country || '--';
        if (currentLinkData.countryFlag) {
            countryDisplay = `${currentLinkData.country} ${currentLinkData.countryFlag}`;
        }
        document.getElementById('reg-country').value = countryDisplay;

        formScreen.classList.add('active');

    } catch (error) {
        console.error("Erreur:", error);
        showExpiredScreen();
    }
}

function showExpiredScreen() {
    formScreen.classList.remove('active');
    processingScreen.classList.remove('active');
    expiredScreen.classList.add('active');
}

// --- SOUMISSION ---
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentLinkData || !token) return;

    const dobRaw = document.getElementById('reg-dob').value; // Format JJ/MM/AAAA
    const consent = document.getElementById('reg-consent').checked;

    if (!dobRaw) {
        document.getElementById('reg-dob').focus();
        return;
    }

    if (!consent) {
        alert(translatedTexts.lblConsent);
        return;
    }

    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> ...';

    const fullname = document.getElementById('reg-fullname').value.trim();
    const address = document.getElementById('reg-address').value.trim();
    const phone = document.getElementById('reg-phone').value.trim();
    const amount = parseFloat(document.getElementById('reg-amount').value) || 0;
    const reason = document.getElementById('reg-reason').value.trim();

    // 🆕 Conversion de la date JJ/MM/AAAA en format standard AAAA-MM-JJ pour Firestore
    let dateOfBirth = dobRaw;
    if (dobRaw.includes('/')) {
        const [d, m, y] = dobRaw.split('/');
        dateOfBirth = `${y}-${m}-${d}`;
    }

    try {
        const docRef = doc(db, 'registration_links', token);
        
        await updateDoc(docRef, {
            status: 'registered',
            registeredAt: new Date().toISOString(),
            clientDetails: {
                fullname,
                dateOfBirth: dateOfBirth,
                address,
                phone,
                requestedAmount: amount,
                reason,
                consentGiven: consent
            }
        });

        if (currentLinkData.adminEmail) {
            try {
                await sendAdminRegistrationNotification(currentLinkData.adminEmail, {
                    firstName: fullname,
                    lastName: '',
                    email: currentLinkData.email,
                    country: currentLinkData.country
                });
            } catch (emailErr) {
                console.error("Email admin non envoyé:", emailErr);
            }
        }

        formScreen.classList.remove('active');
        processingScreen.classList.add('active');
        startProgressAnimation();

    } catch (error) {
        console.error("Erreur:", error);
        alert("Une erreur est survenue.");
        btnSubmit.disabled = false;
        btnSubmit.textContent = translatedTexts.btnSubmit;
    }
});

function startProgressAnimation() {
    let progress = 0;
    const circle = document.getElementById('progress-circle');
    const text = document.getElementById('progress-text');

    const interval = setInterval(() => {
        if (progress >= 99) { clearInterval(interval); return; }
        progress += Math.floor(Math.random() * 3) + 1;
        if (progress > 99) progress = 99;
        text.textContent = progress + '%';
        circle.style.background = `conic-gradient(#ff7a00 ${progress}%, #e8eaee ${progress}%)`;
    }, 150);
}

initRegistration();
