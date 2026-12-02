// ============================================================
// YOUNITED - Module d'envoi d'emails pour les inscriptions
// ============================================================

const API_PRIMARY = {
    url: "https://new-app-three-eta.vercel.app/api/send-email",
    headers: { "Content-Type": "application/json" }
};

const API_BACKUP = {
    url: "https://getzenpay-email-api.onrender.com/api/send-welcome",
    headers: {
        "Content-Type": "application/json",
        "x-api-key": "GETZENPAY_2026_SECRET"
    }
};

const REQUEST_TIMEOUT = 15000;

// Textes de base en français
const BASE_EMAIL_TEXTS = {
    subject: "Invitation à finaliser votre inscription - Younited",
    greet: "Bonjour",
    intro: "Vous avez reçu ce message car un lien personnel d'inscription a été généré pour vous par notre service de crédit financier privé Younited. Ce lien unique vous permet de compléter votre dossier afin de soumettre votre demande de prêt à notre traitement administratif.",
    btn: "Accéder à mon inscription gratuite",
    outro: "Pour votre sécurité, ce lien est strictement personnel et à usage unique. Ne le partagez avec personne."
};

// Fonction pour traduire tout le contenu de l'email d'un coup via Google Translate API
async function getTranslatedEmailContent(targetLang) {
    if (targetLang === 'fr') return BASE_EMAIL_TEXTS;

    // Vérification du cache pour éviter de traduire à chaque fois
    const cacheKey = `email_trans_${targetLang}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
        try { return JSON.parse(cached); } catch (e) {}
    }

    try {
        const keys = Object.keys(BASE_EMAIL_TEXTS);
        const textsToTranslate = keys.map(k => BASE_EMAIL_TEXTS[k]);
        const joinedText = textsToTranslate.join(' ||| ');

        const response = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=fr&tl=${targetLang}&dt=t&q=${encodeURIComponent(joinedText)}`);
        const data = await response.json();
        
        let fullTranslatedText = data[0].map(item => item[0]).join('');
        let translatedArray = fullTranslatedText.split('|||').map(s => s.trim());

        if (translatedArray.length !== keys.length) {
            console.warn("Découpage de traduction email imparfait, fallback sur l'anglais.");
            return BASE_EMAIL_TEXTS; 
        }

        const newTranslations = {};
        keys.forEach((key, index) => {
            newTranslations[key] = translatedArray[index] || BASE_EMAIL_TEXTS[key];
        });

        localStorage.setItem(cacheKey, JSON.stringify(newTranslations));
        return newTranslations;

    } catch (e) {
        console.warn("Erreur de traduction email:", e);
        return BASE_EMAIL_TEXTS;
    }
}

async function sendEmailRequest(payload) {
    const attemptFetch = async (apiConfig) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
        try {
            const response = await fetch(apiConfig.url, {
                method: 'POST',
                headers: apiConfig.headers,
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status} - ${errorText}`);
            }
            return await response.json();
        } catch (error) {
            clearTimeout(timeoutId);
            throw error;
        }
    };

    try {
        return await attemptFetch(API_PRIMARY);
    } catch (err) {
        console.warn("⚠️ API Primaire échouée:", err.message);
        if (err.message.includes('400')) throw err; // Si format invalide, inutile d'essayer l'API de secours
        
        try {
            return await attemptFetch(API_BACKUP);
        } catch (backupErr) {
            throw backupErr;
        }
    }
}

const EMAIL_BASE_STYLE = "font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333; line-height: 1.6;";
const BTN_STYLE = "display: inline-block; padding: 15px 30px; background-color: #ff7a00; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; text-align: center; font-size: 16px; border: none;";

export async function sendRegistrationLinkEmail(client, registrationLink) {
    if (!client || !client.email) {
        throw new Error("L'adresse email du client est introuvable.");
    }

    const lang = client.language || 'fr';
    const t = await getTranslatedEmailContent(lang);
    const nameToUse = client.fullname || client.firstName || 'Client';

    // On adapte le signe de ponctuation selon la langue (ex: arabe)
    const isRTL = ['ar', 'he', 'fa', 'ur'].includes(lang);
    const greetingText = isRTL ? `${t.greet} ${nameToUse}،` : `${t.greet} ${nameToUse},`;

    const html = `
        <div style="${EMAIL_BASE_STYLE}" dir="${isRTL ? 'rtl' : 'ltr'}">
            <p>${greetingText}</p>
            <p>${t.intro}</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="${registrationLink}" style="${BTN_STYLE}">${t.btn}</a>
            </div>
            <p style="font-size: 12px; color: #888; margin-top: 40px;">${t.outro}</p>
        </div>
    `;

    const payload = {
        to: client.email,
        email: client.email, 
        subject: t.subject,
        html: html
    };

    return await sendEmailRequest(payload);
}

// L'email pour l'administrateur reste en français comme demandé
export async function sendAdminRegistrationNotification(adminEmail, client) {
    if (!adminEmail) return;

    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333; line-height: 1.6;">
            <p>Bonjour Administrateur,</p>
            <p>Un nouveau client vient de terminer son inscription à partir du lien que vous avez généré. Son dossier est maintenant disponible dans votre espace d'administration et attend votre validation.</p>
            <p><strong>Détails du client :</strong></p>
            <ul style="background: #f8f9fa; padding: 15px 30px; border-radius: 8px;">
                <li>Nom : ${client.firstName} ${client.lastName}</li>
                <li>Email : ${client.email}</li>
                <li>Pays : ${client.country}</li>
            </ul>
            <p>Connectez-vous à votre tableau de bord pour consulter les détails et valider l'inscription.</p>
        </div>
    `;

    const payload = {
        to: adminEmail,
        email: adminEmail,
        subject: "Nouvelle inscription client en attente de validation",
        html: html
    };

    return await sendEmailRequest(payload);
}
