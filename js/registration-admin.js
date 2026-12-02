// ============================================================
// YOUNITED - Administration des liens d'inscription
// ============================================================

import {
    db,
    auth,
    collection,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp,
    onAuthStateChanged
} from './firebase-config.js';

import { sendRegistrationLinkEmail } from './registration-emails.js';
import { sendLoginCredentials } from './emails.js';
import { buildLanguageOptionsHTML } from './i18n/languages.js';
import { BANKS_BY_COUNTRY, getBankLogoUrl } from './banks.js';

// --- ÉTAT GLOBAL ---
let currentAdmin = null;
let allLinks = [];
let unsubLinksListener = null;

// --- GÉNÉRATION D'ID ET UTILITAIRES ---
function generateId() {
    return 'link_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function generateClientId() {
    return 'ap' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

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
    const countryPrefixMap = { "Pologne": "PL", "France": "FR", "Allemagne": "DE", "Espagne": "ES", "Italie": "IT", "Royaume-Uni": "GB", "Belgique": "BE", "Suisse": "CH", "Israël": "IL", "États-Unis": "US", "Canada": "CA", "Bénin": "BJ", "Côte d'Ivoire": "CI", "Sénégal": "SN", "Cameroun": "CM", "Togo": "TG" };
    const prefix = countryPrefixMap[countryName] || "FR"; 
    const iban = `${prefix}${rand(2)} ${rand(4)} ${rand(4)} ${rand(4)} ${rand(4)} ${rand(4)} ${rand(4)}`;
    const swift = `WBKP${prefix}PP${rand(3)}`;
    return { iban, swift };
}

function showToast(message, type = 'success') {
    // On réutilise le toast existant de l'admin si possible, sinon on en crée un
    if (typeof window.showToast === 'function' && window.showToast !== showToast) {
        return window.showToast(message, type);
    }
    // Fallback simple
    const toast = document.createElement('div');
    toast.style.cssText = `position:fixed;top:20px;left:50%;transform:translateX(-50%);background:#111;color:#fff;padding:15px 25px;border-radius:8px;z-index:99999;font-weight:bold;`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ============================================================
// INJECTION DE L'INTERFACE DANS L'ADMINISTRATION
// ============================================================
function injectAdminUI() {
    // Ajouter la carte dans le menu principal
    const container = document.querySelector('.admin-container');
    if (!container) return;

    const cardHTML = `
        <div class="form-section" id="registration-card" style="border-top: 3px solid #8e24aa; cursor: pointer; transition: transform 0.2s;">
            <div class="section-badge" style="background-color: #f3e8ff; border-color: #d8b4fe;">
                <i class="fa-solid fa-link" style="color: #8e24aa;"></i>
                Créer un lien d'inscription pour un nouveau client
            </div>
            <p style="color: #666; font-size: 15px; margin-top: 10px;">
                Générez un lien unique et sécurisé pour permettre à un client de s'inscrire lui-même. Une fois validé, son compte sera créé automatiquement.
            </p>
        </div>
    `;
    
    // Insérer avant la section "Modifier un client"
    const modifySection = container.querySelector('.modify-section');
    if (modifySection) {
        modifySection.insertAdjacentHTML('beforebegin', cardHTML);
    }

    // Ajouter le conteneur de la nouvelle interface (caché par défaut)
    const regInterfaceHTML = `
        <div id="registration-interface" style="display: none; width: 100%;">
            <div class="form-section" style="border-top: 3px solid #8e24aa;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2 style="font-size: 20px; font-weight: 700; color: #111;"><i class="fa-solid fa-link" style="color: #8e24aa;"></i> Gestion des liens d'inscription</h2>
                    <button id="btn-back-to-admin" class="btn-secondary" style="padding: 10px 15px; border-radius: 8px; border: 1px solid #ccc; cursor: pointer;">Retour à l'administration</button>
                </div>

                <!-- Formulaire de création de lien -->
                <form id="create-link-form" style="background: #f8f9fa; padding: 25px; border-radius: 10px; margin-bottom: 30px;">
                    <h3 style="margin-bottom: 20px; font-size: 16px; font-weight: 700;">Générer un nouveau lien</h3>
                    
                    <div class="form-row">
                        <div class="form-group">
                            <label>Nom et prénom du client</label>
                            <input type="text" id="l-fullname" required placeholder="Ex: Jean Dupont">
                        </div>
                        <div class="form-group">
                            <label>Adresse Gmail du client</label>
                            <input type="email" id="l-email" required placeholder="client@gmail.com">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label>Pays</label>
                            <select id="l-country" required>
                                <option value="">-- Sélectionner --</option>
                                ${Object.keys(BANKS_BY_COUNTRY).map(c => `<option value="${c}">${c}</option>`).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Devise</label>
                            <select id="l-currency" required>
                                <option value="zł">zł</option>
                                <option value="€">€</option>
                                <option value="$">$</option>
                                <option value="£">£</option>
                                <option value="CHF">CHF</option>
                                <option value="CAD">CAD</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label>Langue d'affichage</label>
                            <select id="l-language" required>
                                <option value="">-- Sélectionner --</option>
                                ${buildLanguageOptionsHTML('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Code PIN (4-8 chiffres)</label>
                            <input type="text" id="l-pin" required minlength="4" maxlength="8" pattern="[0-9]+" placeholder="Ex: 1234">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label>Code d'activation virement</label>
                            <input type="text" id="l-activation" required minlength="4" placeholder="Ex: ACT-8899">
                        </div>
                        <div class="form-group">
                            <label>Banque du client</label>
                            <select id="l-bank" required>
                                <option value="">-- Sélectionner --</option>
                                ${BANKS_BY_COUNTRY['France'] ? BANKS_BY_COUNTRY['France'].map(b => `<option value="${b.domain}" data-name="${b.name}">${b.name}</option>`).join('') : ''}
                            </select>
                        </div>
                    </div>

                    <button type="submit" class="btn-create" style="width: 100%; margin-top: 15px;">Générer le lien d'inscription</button>
                </form>

                <!-- Liste des liens -->
                <div>
                    <h3 style="margin-bottom: 15px; font-size: 16px; font-weight: 700;">Vos liens générés</h3>
                    <div id="links-list" style="display: flex; flex-direction: column; gap: 10px;">
                        <p style="color: #888;">Aucun lien généré pour le moment.</p>
                    </div>
                </div>
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', regInterfaceHTML);

    // Logique d'ouverture / fermeture
    const regCard = document.getElementById('registration-card');
    const regInterface = document.getElementById('registration-interface');
    
    // Cacher les autres sections
    const otherSections = container.querySelectorAll('.form-section, .clients-section');
    
    regCard.addEventListener('click', () => {
        otherSections.forEach(s => s.style.display = 'none');
        regCard.style.display = 'none';
        regInterface.style.display = 'block';
    });

    document.getElementById('btn-back-to-admin').addEventListener('click', () => {
        otherSections.forEach(s => s.style.display = '');
        regCard.style.display = 'block';
        regInterface.style.display = 'none';
    });

    // Gestion du changement de pays pour la banque
    document.getElementById('l-country').addEventListener('change', (e) => {
        const country = e.target.value;
        const bankSelect = document.getElementById('l-bank');
        bankSelect.innerHTML = '<option value="">-- Sélectionner --</option>';
        if (BANKS_BY_COUNTRY[country]) {
            BANKS_BY_COUNTRY[country].forEach(bank => {
                bankSelect.innerHTML += `<option value="${bank.domain}" data-name="${bank.name}">${bank.name}</option>`;
            });
        }
    });

    // Soumission du formulaire
    document.getElementById('create-link-form').addEventListener('submit', handleCreateLink);
}

// ============================================================
// LOGIQUE MÉTIER
// ============================================================
async function handleCreateLink(e) {
    e.preventDefault();
    if (!currentAdmin) return showToast("Vous n'êtes pas connecté.", 'error');

    const fullname = document.getElementById('l-fullname').value.trim();
    const email = document.getElementById('l-email').value.trim().toLowerCase();
    const country = document.getElementById('l-country').value;
    const currency = document.getElementById('l-currency').value;
    const language = document.getElementById('l-language').value;
    const pin = document.getElementById('l-pin').value.trim();
    const activationCode = document.getElementById('l-activation').value.trim();
    const bankSelect = document.getElementById('l-bank');
    const bankDomain = bankSelect.value;
    const bankOption = bankSelect.options[bankSelect.selectedIndex];
    const bankName = bankOption ? bankOption.dataset.name : '';
    
    if (!fullname || !email || !country || !language || !pin || !activationCode || !bankDomain) {
        return showToast("Veuillez remplir tous les champs.", 'error');
    }

    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Création...';

    try {
        const token = generateId(); // Le token unique
        const linkUrl = `${window.location.origin}/register.html?token=${token}`;

        const linkData = {
            token,
            adminId: currentAdmin.uid,
            adminEmail: currentAdmin.email,
            fullname,
            email,
            country,
            currency,
            language,
            pin,
            activationCode,
            bankName,
            bankDomain,
            bankLogo: getBankLogoUrl(bankDomain),
            status: 'pending', // pending, registered, validated
            createdAt: new Date().toISOString(),
            createdAtServer: serverTimestamp()
        };

        await setDoc(doc(db, 'registration_links', token), linkData);
        
        showToast("Lien généré avec succès !", 'success');
        e.target.reset();
        
        // Optionnel : Copier le lien automatiquement
        if (navigator.clipboard) {
            navigator.clipboard.writeText(linkUrl).catch(() => {});
        }

    } catch (err) {
        console.error(err);
        showToast("Erreur lors de la création.", 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Générer le lien d\'inscription';
    }
}

// ============================================================
// AFFICHAGE DES LIENS (TEMPS RÉEL)
// ============================================================
function loadLinks() {
    if (!currentAdmin) return;
    const listEl = document.getElementById('links-list');
    if (!listEl) return;

    if (unsubLinksListener) unsubLinksListener();

    const q = query(collection(db, 'registration_links'), where('adminId', '==', currentAdmin.uid));
    
    unsubLinksListener = onSnapshot(q, (snapshot) => {
        allLinks = snapshot.docs.map(d => d.data());
        allLinks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        if (allLinks.length === 0) {
            listEl.innerHTML = '<p style="color: #888;">Aucun lien généré pour le moment.</p>';
            return;
        }

        listEl.innerHTML = allLinks.map(link => {
            const isPending = link.status === 'pending';
            const isRegistered = link.status === 'registered';
            const isExpired = link.status === 'validated' || link.status === 'expired'; // On considère validé comme expiré pour l'inscription

            let badgeColor = isPending ? '#d97706' : (isRegistered ? '#8e24aa' : '#e02424');
            let badgeText = isPending ? 'En attente' : (isRegistered ? 'Inscription en attente' : 'Utilisé');

            let buttons = '';
            if (isPending) {
                buttons = `
                    <button class="btn-send-link" onclick="window.handleSendLink('${link.token}')" style="background: #0ea5e9; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px;"><i class="fa-solid fa-paper-plane"></i> Envoyer</button>
                    <button class="btn-delete-link" onclick="window.handleDeleteLink('${link.token}')" style="background: #ef4444; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px;"><i class="fa-solid fa-trash"></i> Supprimer</button>
                `;
            } else if (isRegistered) {
                buttons = `
                    <button class="btn-validate-link" onclick="window.handleValidateLink('${link.token}')" style="background: #22c55e; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px;"><i class="fa-solid fa-check"></i> Valider</button>
                    <button class="btn-delete-link" onclick="window.handleDeleteLink('${link.token}')" style="background: #ef4444; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px;"><i class="fa-solid fa-trash"></i> Supprimer</button>
                `;
            } else {
                // Déjà validé ou expiré
                buttons = `
                    <button class="btn-delete-link" onclick="window.handleDeleteLink('${link.token}')" style="background: #ef4444; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px;"><i class="fa-solid fa-trash"></i> Supprimer</button>
                `;
            }

            // Construire l'affichage
            return `
                <div style="background: white; border: 1px solid #e8eaee; border-radius: 8px; padding: 15px; display: flex; justify-content: space-between; align-items: flex-start; gap: 15px;">
                    <div>
                        <div style="font-size: 16px; font-weight: bold; color: #111;">${link.fullname} <span style="font-size: 13px; color: #666; font-weight: normal;">(${link.email})</span></div>
                        <div style="font-size: 13px; color: #666; margin-top: 4px;">Pays : ${link.country} | Devise : ${link.currency}</div>
                        <div style="font-size: 12px; color: #888; margin-top: 4px;">Créé le : ${new Date(link.createdAt).toLocaleDateString()}</div>
                        <div style="margin-top: 8px; display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; color: white; background-color: ${badgeColor};">${badgeText}</div>
                        ${link.status === 'registered' ? `<div style="margin-top: 8px; font-size: 13px; color: #444;"><strong>Raison :</strong> ${link.clientDetails.reason}</div>` : ''}
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px; align-items: flex-end;">
                        ${buttons}
                    </div>
                </div>
            `;
        }).join('');
    }, (err) => {
        console.error("Erreur listener liens:", err);
    });
}

// ============================================================
// ACTIONS SUR LES LIENS
// ============================================================

// Envoyer le lien
window.handleSendLink = async function(token) {
    const link = allLinks.find(l => l.token === token);
    if (!link) return;
    
    const btn = document.querySelector(`button[onclick="window.handleSendLink('${token}')"]`);
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>'; }

    try {
        const linkUrl = `${window.location.origin}/register.html?token=${token}`;
        await sendRegistrationLinkEmail(link, linkUrl);
        showToast("Email envoyé avec succès !", 'success');
    } catch (err) {
        console.error(err);
        showToast("Erreur lors de l'envoi de l'email.", 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Envoyer'; }
    }
};

// Supprimer le lien
window.handleDeleteLink = async function(token) {
    if (!confirm("Voulez-vous vraiment supprimer ce lien ? Il ne fonctionnera plus jamais.")) return;

    try {
        await deleteDoc(doc(db, 'registration_links', token));
        showToast("Lien supprimé.", 'info');
    } catch (err) {
        console.error(err);
        showToast("Erreur lors de la suppression.", 'error');
    }
};

// Valider l'inscription
window.handleValidateLink = async function(token) {
    if (!confirm("Valider cette inscription ? Le compte client sera créé et les identifiants seront envoyés.")) return;

    const link = allLinks.find(l => l.token === token);
    if (!link || link.status !== 'registered') return;

    const btn = document.querySelector(`button[onclick="window.handleValidateLink('${token}')"]`);
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Validation...'; }

    try {
        // 1. Préparer les données du client
        const clientId = generateClientId();
        const newCard = generateCardDetails();
        const newIban = generateIbanDetails(link.country);
        
        // Séparer nom et prénom
        const nameParts = link.clientDetails.fullname.trim().split(/\s+/);
        const firstName = nameParts.slice(0, -1).join(' ') || nameParts[0];
        const lastName = nameParts.slice(-1)[0] || '';
        const clientLink = `${window.location.origin}/?id=${clientId}`;

        const clientData = {
            id: clientId,
            firstName: firstName,
            lastName: lastName,
            country: link.country,
            countryFlag: '', // On n'a pas le flag ici, mais on peut le laisser vide
            address: link.clientDetails.address,
            email: link.email,
            phone: link.clientDetails.phone,
            language: link.language,
            balance: 0,
            currency: link.currency,
            pin: link.pin,
            activationCode: link.activationCode,
            percentValue: 100,
            pendingTransferEnabled: false,
            messageAfterTransfer: 'Votre virement a été traité avec succès.',
            color: '#ff7a00',
            bankName: link.bankName,
            bankDomain: link.bankDomain,
            bankLogo: link.bankLogo,
            cardNumber: newCard.cardNumber,
            cardCVV: newCard.cvv,
            cardExpiry: newCard.expiry,
            canViewCardDetails: false,
            iban: newIban.iban,
            swift: newIban.swift,
            canViewIban: false,
            transactions: [],
            blocked: false,
            bigCardColor: '#000000',
            connectionLogs: [],
            createdBy: link.adminId,
            createdAt: new Date().toISOString(),
            createdAtServer: serverTimestamp()
        };

        // 2. Créer le client dans Firestore
        await setDoc(doc(db, 'clients', clientId), clientData);

        // 3. Marquer le lien comme validé (expiré)
        await updateDoc(doc(db, 'registration_links', token), {
            status: 'validated',
            validatedAt: new Date().toISOString(),
            clientId: clientId
        });

        // 4. Envoyer les identifiants au client
        clientData.clientLink = clientLink;
        try {
            await sendLoginCredentials(clientData);
            showToast("Compte créé et identifiants envoyés !", 'success');
        } catch (emailErr) {
            console.error("Email identifiants non envoyé", emailErr);
            showToast("Compte créé, mais erreur d'envoi d'email.", 'warning');
        }

    } catch (err) {
        console.error(err);
        showToast("Erreur lors de la validation.", 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check"></i> Valider'; }
    }
};

// ============================================================
// INITIALISATION
// ============================================================
onAuthStateChanged(auth, (user) => {
    if (user && !user.isAnonymous) {
        currentAdmin = { uid: user.uid, email: user.email };
        // Attendre un peu que l'admin.js ait chargé son interface
        setTimeout(() => {
            injectAdminUI();
            loadLinks();
        }, 1000);
    } else {
        currentAdmin = null;
        if (unsubLinksListener) unsubLinksListener();
    }
});
