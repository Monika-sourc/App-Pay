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
let editingLinkToken = null; // 🆕 Pour savoir si on est en mode édition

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
    if (typeof window.showToast === 'function' && window.showToast !== showToast) {
        return window.showToast(message, type);
    }
    const toast = document.createElement('div');
    toast.style.cssText = `position:fixed;top:20px;left:50%;transform:translateX(-50%);background:#111;color:#fff;padding:15px 25px;border-radius:8px;z-index:99999;font-weight:bold;max-width:90%;text-align:center;white-space:pre-line;`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);
}

// ============================================================
// INJECTION DE L'INTERFACE DANS L'ADMINISTRATION
// ============================================================
function injectAdminUI() {
    const container = document.querySelector('.admin-container');
    if (!container) return;

    // Si l'interface a déjà été injectée, on ne le refait pas
    if (document.getElementById('registration-card')) return;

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
    
    const modifySection = container.querySelector('.modify-section');
    if (modifySection) {
        modifySection.insertAdjacentHTML('beforebegin', cardHTML);
    }

    const regInterfaceHTML = `
        <div id="registration-interface" style="display: none; width: 100%;">
            <div class="form-section" style="border-top: 3px solid #8e24aa;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2 style="font-size: 20px; font-weight: 700; color: #111;"><i class="fa-solid fa-link" style="color: #8e24aa;"></i> Gestion des liens d'inscription</h2>
                    <button id="btn-back-to-admin" class="btn-secondary" style="padding: 10px 15px; border-radius: 8px; border: 1px solid #ccc; cursor: pointer;">Retour à l'administration</button>
                </div>

                <!-- Formulaire de création / modification de lien -->
                <form id="create-link-form" style="background: #f8f9fa; padding: 25px; border-radius: 10px; margin-bottom: 30px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h3 id="create-link-title" style="font-size: 16px; font-weight: 700; margin: 0;">Générer un nouveau lien</h3>
                        <button type="button" id="btn-cancel-edit" style="display: none; background: #ef4444; color: white; border: none; padding: 8px 15px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px;">
                            <i class="fa-solid fa-xmark"></i> Annuler la modification
                        </button>
                    </div>
                    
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

                    <button type="submit" id="btn-submit-link" class="btn-create" style="width: 100%; margin-top: 15px;">Générer le lien d'inscription</button>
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

    const regCard = document.getElementById('registration-card');
    const regInterface = document.getElementById('registration-interface');
    
    regCard.addEventListener('click', () => {
        const otherSections = container.querySelectorAll(':scope > .form-section, :scope > .clients-section');
        otherSections.forEach(s => s.style.display = 'none');
        regCard.style.display = 'none';
        regInterface.style.display = 'block';
    });

    document.getElementById('btn-back-to-admin').addEventListener('click', () => {
        const otherSections = container.querySelectorAll(':scope > .form-section, :scope > .clients-section');
        otherSections.forEach(s => s.style.display = '');
        regCard.style.display = 'block';
        regInterface.style.display = 'none';
        resetForm();
    });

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

    document.getElementById('btn-cancel-edit').addEventListener('click', resetForm);

    document.getElementById('create-link-form').addEventListener('submit', handleCreateLink);
}

function resetForm() {
    editingLinkToken = null;
    document.getElementById('create-link-form').reset();
    document.getElementById('create-link-title').textContent = 'Générer un nouveau lien';
    document.getElementById('btn-submit-link').innerHTML = 'Générer le lien d\'inscription';
    document.getElementById('btn-cancel-edit').style.display = 'none';
}

// ============================================================
// LOGIQUE MÉTIER : CRÉATION & MODIFICATION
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

    const btn = document.getElementById('btn-submit-link');
    const originalBtnHTML = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Traitement...';

    try {
        let bankLogo = '';
        try { bankLogo = getBankLogoUrl(bankDomain) || ''; } catch (e) { console.warn("Logo error", e); }

        const linkData = {
            fullname: String(fullname),
            email: String(email),
            country: String(country),
            currency: String(currency),
            language: String(language),
            pin: String(pin),
            activationCode: String(activationCode),
            bankName: String(bankName || ''),
            bankDomain: String(bankDomain),
            bankLogo: String(bankLogo),
        };

        if (editingLinkToken) {
            // 🆕 MODE MODIFICATION
            await updateDoc(doc(db, 'registration_links', editingLinkToken), linkData);
            showToast("Lien modifié avec succès !", 'success');
            resetForm();
        } else {
            // MODE CRÉATION
            const token = generateId(); 
            const linkUrl = `${window.location.origin}/register.html?token=${token}`;

            linkData.token = token;
            linkData.adminId = currentAdmin.uid;
            linkData.createdBy = currentAdmin.uid;
            linkData.adminEmail = currentAdmin.email || '';
            linkData.status = 'pending';
            linkData.createdAt = new Date().toISOString();
            linkData.createdAtServer = serverTimestamp();

            await setDoc(doc(db, 'registration_links', token), linkData);
            
            showToast("Lien généré avec succès !", 'success');
            e.target.reset();
            
            if (navigator.clipboard) {
                navigator.clipboard.writeText(linkUrl).catch(() => {});
            }
        }

    } catch (err) {
        console.error('❌ [REG-LINK] Erreur:', err);
        showToast(`Erreur : ${err.message}`, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalBtnHTML;
    }
}

// 🆕 FONCTION POUR REMPLIR LE FORMULAIRE EN MODE ÉDITION
window.handleEditLink = function(token) {
    const link = allLinks.find(l => l.token === token);
    if (!link || link.status !== 'pending') return;

    editingLinkToken = token;

    // Remplir les champs
    document.getElementById('l-fullname').value = link.fullname || '';
    document.getElementById('l-email').value = link.email || '';
    document.getElementById('l-country').value = link.country || '';
    
    // Mettre à jour la liste des banques selon le pays
    const bankSelect = document.getElementById('l-bank');
    bankSelect.innerHTML = '<option value="">-- Sélectionner --</option>';
    if (BANKS_BY_COUNTRY[link.country]) {
        BANKS_BY_COUNTRY[link.country].forEach(bank => {
            bankSelect.innerHTML += `<option value="${bank.domain}" data-name="${bank.name}">${bank.name}</option>`;
        });
    }
    document.getElementById('l-currency').value = link.currency || 'zł';
    document.getElementById('l-language').value = link.language || '';
    document.getElementById('l-pin').value = link.pin || '';
    document.getElementById('l-activation').value = link.activationCode || '';
    bankSelect.value = link.bankDomain || '';

    // Changer les textes
    document.getElementById('create-link-title').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Modifier le lien de ${link.fullname}`;
    document.getElementById('btn-submit-link').innerHTML = 'Enregistrer les modifications';
    document.getElementById('btn-cancel-edit').style.display = 'inline-block';

    // Remonter en haut pour voir le formulaire
    document.getElementById('create-link-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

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
            const isExpired = link.status === 'validated' || link.status === 'expired';

            let badgeColor = isPending ? '#d97706' : (isRegistered ? '#8e24aa' : '#e02424');
            let badgeText = isPending ? 'En attente' : (isRegistered ? 'Inscription en attente' : 'Utilisé');

            let buttons = '';
            if (isPending) {
                // 🆕 3 BOUTONS POUR LES LIENS EN ATTENTE
                buttons = `
                    <button class="btn-send-link" onclick="window.handleSendLink('${link.token}')" style="background: #0ea5e9; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px; width: 100%;"><i class="fa-solid fa-paper-plane"></i> Envoyer</button>
                    <button class="btn-edit-link" onclick="window.handleEditLink('${link.token}')" style="background: #f59e0b; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px; width: 100%;"><i class="fa-solid fa-pen"></i> Modifier</button>
                    <button class="btn-delete-link" onclick="window.handleDeleteLink('${link.token}')" style="background: #ef4444; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px; width: 100%;"><i class="fa-solid fa-trash"></i> Supprimer</button>
                `;
            } else if (isRegistered) {
                buttons = `
                    <button class="btn-validate-link" onclick="window.handleValidateLink('${link.token}')" style="background: #22c55e; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px; width: 100%;"><i class="fa-solid fa-check"></i> Valider</button>
                    <button class="btn-delete-link" onclick="window.handleDeleteLink('${link.token}')" style="background: #ef4444; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px; width: 100%;"><i class="fa-solid fa-trash"></i> Supprimer</button>
                `;
            } else {
                buttons = `
                    <button class="btn-delete-link" onclick="window.handleDeleteLink('${link.token}')" style="background: #ef4444; color: white; padding: 8px 12px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px; width: 100%;"><i class="fa-solid fa-trash"></i> Supprimer</button>
                `;
            }

            return `
                <div style="background: white; border: 1px solid #e8eaee; border-radius: 8px; padding: 15px; display: flex; justify-content: space-between; align-items: flex-start; gap: 15px;">
                    <div>
                        <div style="font-size: 16px; font-weight: bold; color: #111;">${link.fullname} <span style="font-size: 13px; color: #666; font-weight: normal;">(${link.email})</span></div>
                        <div style="font-size: 13px; color: #666; margin-top: 4px;">Pays : ${link.country} | Devise : ${link.currency}</div>
                        <div style="font-size: 12px; color: #888; margin-top: 4px;">Créé le : ${new Date(link.createdAt).toLocaleDateString()}</div>
                        <div style="margin-top: 8px; display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; color: white; background-color: ${badgeColor};">${badgeText}</div>
                        ${link.status === 'registered' ? `<div style="margin-top: 8px; font-size: 13px; color: #444;"><strong>Raison :</strong> ${link.clientDetails.reason}</div>` : ''}
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px; align-items: flex-end; min-width: 110px;">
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
        console.error('❌ [SEND-LINK] Erreur:', err);
        // 🆕 Afficher la vraie erreur pour comprendre le problème
        showToast(`Erreur d'envoi : ${err.message || 'inconnue'}`, 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Envoyer'; }
    }
};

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

window.handleValidateLink = async function(token) {
    if (!confirm("Valider cette inscription ? Le compte client sera créé et les identifiants seront envoyés.")) return;

    const link = allLinks.find(l => l.token === token);
    if (!link || link.status !== 'registered') return;

    const btn = document.querySelector(`button[onclick="window.handleValidateLink('${token}')"]`);
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Validation...'; }

    try {
        const clientId = generateClientId();
        const newCard = generateCardDetails();
        const newIban = generateIbanDetails(link.country);
        
        const nameParts = link.clientDetails.fullname.trim().split(/\s+/);
        const firstName = nameParts.slice(0, -1).join(' ') || nameParts[0];
        const lastName = nameParts.slice(-1)[0] || '';
        const clientLink = `${window.location.origin}/?id=${clientId}`;

        const clientData = {
            id: clientId,
            firstName: firstName,
            lastName: lastName,
            country: link.country,
            countryFlag: '',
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

        await setDoc(doc(db, 'clients', clientId), clientData);

        await updateDoc(doc(db, 'registration_links', token), {
            status: 'validated',
            validatedAt: new Date().toISOString(),
            clientId: clientId
        });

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
        setTimeout(() => {
            injectAdminUI();
            loadLinks();
        }, 1000);
    } else {
        currentAdmin = null;
        if (unsubLinksListener) unsubLinksListener();
    }
});
