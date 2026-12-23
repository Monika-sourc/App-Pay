// ============================================================
// PDF RECEIPT — Génération PDF brute (sans lib) + envoi via API Render
// Inspiré directement de app.js (Younited) qui fonctionne
// ============================================================

const API_URL = 'https://getzenpay-email-api.onrender.com/api/send-welcome';
const API_KEY = 'GETZENPAY_2026_SECRET';

// ---------- LABELS PDF (15 langues + fallback EN) ----------
const PDF_LABELS = {
    fr: { title: "REÇU DE TRANSACTION", titleValidated: "REÇU DE VALIDATION", date: "Date", reference: "Référence", type: "Type", beneficiary: "Bénéficiaire", bank: "Banque", iban: "IBAN", amount: "Montant", reason: "Motif", status: "Statut", completed: "RÉALISÉ", validated: "VALIDÉ", typeSent: "Virement envoyé", thanks1: "Merci d'avoir utilisé Younited.", thanks2: "Ce reçu est généré automatiquement.", help: "Besoin d'aide ?", legal: "Document électronique - aucune signature manuscrite requise." },
    en: { title: "TRANSACTION RECEIPT", titleValidated: "VALIDATION RECEIPT", date: "Date", reference: "Reference", type: "Type", beneficiary: "Beneficiary", bank: "Bank", iban: "IBAN", amount: "Amount", reason: "Reason", status: "Status", completed: "COMPLETED", validated: "VALIDATED", typeSent: "Transfer sent", thanks1: "Thank you for using Younited.", thanks2: "This receipt is generated automatically.", help: "Need help?", legal: "Electronic document - no handwritten signature required." },
    es: { title: "RECIBO DE TRANSACCIÓN", titleValidated: "RECIBO DE VALIDACIÓN", date: "Fecha", reference: "Referencia", type: "Tipo", beneficiary: "Beneficiario", bank: "Banco", iban: "IBAN", amount: "Importe", reason: "Motivo", status: "Estado", completed: "COMPLETADO", validated: "VALIDADO", typeSent: "Transferencia enviada", thanks1: "Gracias por usar Younited.", thanks2: "Este recibo se genera automáticamente.", help: "¿Necesita ayuda?", legal: "Documento electrónico - no se requiere firma manuscrita." },
    de: { title: "TRANSAKTIONSBELEG", titleValidated: "VALIDIERUNGSBELEG", date: "Datum", reference: "Referenz", type: "Typ", beneficiary: "Begünstigter", bank: "Bank", iban: "IBAN", amount: "Betrag", reason: "Grund", status: "Status", completed: "ABGESCHLOSSEN", validated: "VALIDIERT", typeSent: "Überweisung gesendet", thanks1: "Vielen Dank, dass Sie Younited nutzen.", thanks2: "Dieser Beleg wurde automatisch erstellt.", help: "Brauchen Sie Hilfe?", legal: "Elektronisches Dokument - keine handschriftliche Unterschrift erforderlich." },
    it: { title: "RICEVUTA DI TRANSAZIONE", titleValidated: "RICEVUTA DI VALIDAZIONE", date: "Data", reference: "Riferimento", type: "Tipo", beneficiary: "Beneficiario", bank: "Banca", iban: "IBAN", amount: "Importo", reason: "Motivo", status: "Stato", completed: "COMPLETATO", validated: "CONVALIDATO", typeSent: "Bonifico inviato", thanks1: "Grazie per aver utilizzato Younited.", thanks2: "Questa ricevuta è generata automaticamente.", help: "Hai bisogno di aiuto?", legal: "Documento elettronico - nessuna firma manoscritta richiesta." },
    pt: { title: "RECIBO DE TRANSAÇÃO", titleValidated: "RECIBO DE VALIDAÇÃO", date: "Data", reference: "Referência", type: "Tipo", beneficiary: "Beneficiário", bank: "Banco", iban: "IBAN", amount: "Valor", reason: "Motivo", status: "Status", completed: "CONCLUÍDO", validated: "VALIDADO", typeSent: "Transferência enviada", thanks1: "Obrigado por usar a Younited.", thanks2: "Este recibo é gerado automaticamente.", help: "Precisa de ajuda?", legal: "Documento eletrónico - nenhuma assinatura manuscrita necessária." },
    pl: { title: "POKWITOWANIE TRANSAKCJI", titleValidated: "POKWITOWANIE WALIDACJI", date: "Data", reference: "Referencja", type: "Typ", beneficiary: "Odbiorca", bank: "Bank", iban: "IBAN", amount: "Kwota", reason: "Powód", status: "Status", completed: "ZREALIZOWANY", validated: "ZATWIERDZONY", typeSent: "Przelew wysłany", thanks1: "Dziękujemy za korzystanie z Younited.", thanks2: "To pokwitowanie jest generowane automatycznie.", help: "Potrzebujesz pomocy?", legal: "Dokument elektroniczny - podpis odręczny nie jest wymagany." },
    nl: { title: "TRANSAKTIERECEUT", titleValidated: "VALIDATIERECEUT", date: "Datum", reference: "Referentie", type: "Type", beneficiary: "Begunstigde", bank: "Bank", iban: "IBAN", amount: "Bedrag", reason: "Reden", status: "Status", completed: "VOLTOOID", validated: "GEVALIDEERD", typeSent: "Overschrijving verzonden", thanks1: "Bedankt voor het gebruik van Younited.", thanks2: "Dit recept is automatisch gegenereerd.", help: "Hulp nodig?", legal: "Elektronisch document - geen handtekening vereist." },
    ru: { title: "КВИТАНЦИЯ О ПЕРЕВОДЕ", titleValidated: "КВИТАНЦИЯ О ПОДТВЕРЖДЕНИИ", date: "Дата", reference: "Ссылка", type: "Тип", beneficiary: "Получатель", bank: "Банк", iban: "IBAN", amount: "Сумма", reason: "Причина", status: "Статус", completed: "ЗАВЕРШЕНО", validated: "ПОДТВЕРЖДЕНО", typeSent: "Перевод отправлен", thanks1: "Спасибо за использование Younited.", thanks2: "Эта квитанция создана автоматически.", help: "Нужна помощь?", legal: "Электронный документ - подпись не требуется." },
    ar: { title: "إيصال التحويل", titleValidated: "إيصال التحقق", date: "التاريخ", reference: "المرجع", type: "النوع", beneficiary: "المستفيد", bank: "البنك", iban: "IBAN", amount: "المبلغ", reason: "السبب", status: "الحالة", completed: "مكتمل", validated: "تم التحقق", typeSent: "تحويل مرسل", thanks1: "شكراً لاستخدامك Younited.", thanks2: "تم إنشاء هذا الإيصال تلقائياً.", help: "هل تحتاج مساعدة؟", legal: "مستند إلكتروني - لا يتطلب توقيعاً يدوياً." },
    zh: { title: "交易收据", titleValidated: "验证收据", date: "日期", reference: "参考号", type: "类型", beneficiary: "收款人", bank: "银行", iban: "IBAN", amount: "金额", reason: "原因", status: "状态", completed: "已完成", validated: "已验证", typeSent: "已发送转账", thanks1: "感谢您使用 Younited。", thanks2: "此收据为自动生成。", help: "需要帮助吗？", legal: "电子文档 - 无需手写签名。" },
    ja: { title: "取引領収書", titleValidated: "検証領収書", date: "日付", reference: "参照番号", type: "種類", beneficiary: "受取人", bank: "銀行", iban: "IBAN", amount: "金額", reason: "理由", status: "ステータス", completed: "完了", validated: "検証済み", typeSent: "送金済み", thanks1: "Younited をご利用いただきありがとうございます。", thanks2: "この領収書は自動的に生成されます。", help: "サポートが必要ですか？", legal: "電子文書 - 手書き署名は不要です。" },
    tr: { title: "İŞLEM MAKBUZU", titleValidated: "DOĞRULAMA MAKBUZU", date: "Tarih", reference: "Referans", type: "Tür", beneficiary: "Alıcı", bank: "Banka", iban: "IBAN", amount: "Tutar", reason: "Sebep", status: "Durum", completed: "TAMAMLANDI", validated: "DOĞRULANDI", typeSent: "Transfer gönderildi", thanks1: "Younited'i kullandığınız için teşekkürler.", thanks2: "Bu makbuz otomatik olarak oluşturulmuştur.", help: "Yardıma mı ihtiyacınız var?", legal: "Elektronik belge - el yazısı imza gerekmez." },
    ko: { title: "거래 영수증", titleValidated: "검증 영수증", date: "날짜", reference: "참조 번호", type: "유형", beneficiary: "수취인", bank: "은행", iban: "IBAN", amount: "금액", reason: "사유", status: "상태", completed: "완료", validated: "검증됨", typeSent: "송금 완료", thanks1: "Younited를 이용해 주셔서 감사합니다.", thanks2: "이 영수증은 자동으로 생성됩니다.", help: "도움이 필요하신가요?", legal: "전자 문서 - 서명이 필요하지 않습니다." }
};

// Pour les polices PDF standard (Helvetica), seuls les caractères latins fonctionnent
// On utilise l'anglais comme fallback pour les langues non-latines
const LATIN_SUPPORTED_LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];

function getPDFLabels(lang) {
    let key = (lang || 'fr').toLowerCase().split(/[-_]/)[0];
    if (!LATIN_SUPPORTED_LANGS.includes(key)) {
        key = 'en'; // Fallback pour arabe, chinois, etc. (polices PDF standard)
    }
    return PDF_LABELS[key] || PDF_LABELS['en'];
}

// ---------- ÉCHAPPEMENT POUR PDF ----------
function pdfSafe(value) {
    return String(value ?? '—').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?');
}
function pdfEscape(value) {
    return pdfSafe(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

// ---------- GÉNÉRATION PDF BRUTE (inspiré de app.js) ----------
function buildReceiptPdfBase64({ client, transfer, labels, status }) {
    const amount = Math.abs(Number(transfer.amount) || 0);
    const currency = transfer.currency || client.currency || '€';
    const montantStr = amount.toFixed(2).replace('.', ',') + ' ' + currency;
    const isValidated = status === 'validated';
    const statusLabel = isValidated ? labels.validated : labels.completed;

    // Couleur de statut (validé = vert, normal = vert aussi)
    const statusColor = isValidated ? '#2563EB' : '#059669';
    const colorRgb = isValidated ? '0.145 0.388 0.922' : '0.024 0.588 0.412';

    // Couleur principale du client
    let primaryRgb = '1 0.478 0'; // Orange par défaut (#ff7a00)
    if (client.color && client.color.length === 7) {
        const hex = client.color.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16) / 255;
        const g = parseInt(hex.substring(2, 4), 16) / 255;
        const b = parseInt(hex.substring(4, 6), 16) / 255;
        primaryRgb = `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
    }

    const clientName = `${client.firstName || ''} ${client.lastName || ''}`.trim() || 'Client';
    const dateStr = transfer.date || new Date().toLocaleDateString('fr-FR') + ' ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    const rows = [
        [labels.date, dateStr],
        [labels.reference, transfer.reference || '—'],
        [labels.type, labels.typeSent],
        [labels.beneficiary, transfer.beneficiary || '—'],
        [labels.bank, transfer.bank || '—'],
        [labels.iban, transfer.iban || '—'],
        [labels.reason, transfer.reason || '—'],
        [labels.amount, montantStr]
    ];

    const content = [];
    const text = (x, y, size, value, rgb = '0.12 0.16 0.23', bold = false) => {
        content.push(`${rgb} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfEscape(value)}) Tj ET`);
    };

    // Fond général
    content.push('q 0.96 0.97 0.98 rg 0 0 595 842 re f Q');

    // Header coloré (bande du haut)
    content.push(`q ${primaryRgb} rg 0 760 595 82 re f Q`);
    text(42, 796, 24, 'Younited', '1 1 1', true);
    text(42, 770, 11, labels.title, '1 1 1', true);

    // Numéro de référence en haut à droite
    const refText = transfer.reference ? '# ' + pdfSafe(transfer.reference) : '';
    if (refText) {
        // Approximatif : 6 pixels par caractère
        const xRight = 553 - (refText.length * 5.5);
        text(xRight, 796, 10, refText, '1 1 1', true);
    }

    // Badge de statut
    text(42, 720, 11, labels.status.toUpperCase(), '0.39 0.45 0.55', true);
    text(42, 692, 22, statusLabel, colorRgb, true);
    content.push(`q ${colorRgb} RG 42 678 511 1.5 re S Q`);

    // Montant en gros au centre
    text(42, 630, 12, labels.amount.toUpperCase(), '0.39 0.45 0.55', true);
    text(42, 590, 32, montantStr, colorRgb, true);
    content.push(`q 0.88 0.90 0.93 RG 42 570 m 553 570 l S Q`);

    // Détails (rows)
    let y = 530;
    for (const [label, value] of rows) {
        text(42, y, 9, String(label).toUpperCase(), '0.39 0.45 0.55', true);
        text(220, y, 12, String(value), '0.12 0.16 0.23', true);
        content.push('0.88 0.90 0.93 RG 42 ' + (y - 14) + ' m 553 ' + (y - 14) + ' l S');
        y -= 50;
    }

    // Boîte info
    content.push('q 0.93 0.96 1 rg 42 190 511 55 re f Q');
    text(58, 225, 11, labels.thanks1, '0.12 0.25 0.45', true);
    text(58, 205, 10, labels.thanks2, '0.12 0.25 0.45');

    // Pied de page
    text(42, 100, 9, labels.help + ' noreply.kontakt.pl@gmail.com', '0.58 0.63 0.70');
    text(42, 80, 8, labels.legal, '0.58 0.63 0.70');
    text(42, 62, 8, '© 2026 Younited Finance', '0.58 0.63 0.70');
    text(42, 46, 8, 'Client : ' + clientName, '0.58 0.63 0.70');

    // Construction du flux PDF
    const stream = content.join('\n');
    const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
    ];

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((object, index) => {
        offsets[index + 1] = pdf.length;
        pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });

    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

    return btoa(pdf);
}

// ---------- ENVOI EMAIL AVEC PDF (inspiré de sendReceiptPdfMail de app.js) ----------
async function sendReceiptPdfMail({ client, transfer, status }) {
    if (!client?.email || !client.email.includes('@')) {
        console.warn('⚠️ sendReceiptPdfMail: email destinataire manquant ou invalide', client?.email);
        throw new Error('Email destinataire invalide');
    }

    const labels = getPDFLabels(client.language);
    const isFR = (client.language || 'fr').toLowerCase().startsWith('fr');

    // 1. Génération du PDF
    let pdf;
    try {
        pdf = buildReceiptPdfBase64({ client, transfer, labels, status });
    } catch (err) {
        console.error('❌ sendReceiptPdfMail: erreur génération PDF', err);
        throw new Error('Erreur génération PDF: ' + err.message);
    }

    if (!pdf || typeof pdf !== 'string' || pdf.length < 100) {
        console.error('❌ sendReceiptPdfMail: PDF vide ou invalide (taille: ' + (pdf ? pdf.length : 0) + ')');
        throw new Error('PDF vide ou invalide');
    }

    console.log(`📄 PDF généré : ${Math.round(pdf.length / 1024)} KB (base64)`);

    // 2. Préparation des métadonnées
    const safeRef = pdfSafe(transfer.reference || 'potwierdzenie').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `recu-virement-${safeRef}.pdf`;
    const subject = isFR
        ? `Votre reçu de virement – ${transfer.reference || 'Younited'}`
        : `Your transfer receipt – ${transfer.reference || 'Younited'}`;
    const clientName = `${client.firstName || ''} ${client.lastName || ''}`.trim() || 'Client';

    const htmlBody = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:30px;background:#f8f9fa;border-radius:12px;">
            <h2 style="color:#001a66;">Younited</h2>
            <p>${isFR ? 'Bonjour' : 'Hello'} ${clientName},</p>
            <p>${isFR ? 'Vous trouverez ci-joint le reçu PDF de votre virement.' : 'Please find attached the PDF receipt of your transfer.'}</p>
            <p style="color:#666;font-size:13px;margin-top:30px;">${isFR ? 'Merci d\\'avoir utilisé Younited.' : 'Thank you for using Younited.'}</p>
        </div>`;
    const textBody = isFR
        ? `Bonjour ${clientName}, le reçu PDF de votre virement est en pièce jointe. Référence : ${transfer.reference || '—'}.`
        : `Hello ${clientName}, the PDF receipt of your transfer is attached. Reference: ${transfer.reference || '—'}.`;

    // 3. Payload exact attendu par /api/send-welcome (Render)
    const payload = {
        email: client.email,
        prenom: client.firstName || clientName,
        sujet: subject,
        html: htmlBody,
        text: textBody,
        attachments: [
            { filename, content: pdf, contentType: 'application/pdf' }
        ]
    };

    // 4. Retry : 3 tentatives avec délais croissants (comme app.js)
    const MAX_ATTEMPTS = 3;
    const DELAYS = [0, 2500, 5000];
    let lastError = null;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        if (DELAYS[attempt] > 0) {
            await new Promise(r => setTimeout(r, DELAYS[attempt]));
        }
        try {
            console.log(`📤 Tentative ${attempt + 1}/${MAX_ATTEMPTS} — envoi du reçu PDF à ${client.email}`);
            const res = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
                body: JSON.stringify(payload)
            });

            const data = await res.json().catch(() => ({}));
            console.log(`📥 Réponse API (tentative ${attempt + 1}) — HTTP ${res.status}`, data);

            if (res.ok) {
                console.log(`✅ Reçu PDF envoyé avec succès (tentative ${attempt + 1}) → ${client.email}`);
                return data;
            }

            if (res.status === 429 || res.status >= 500) {
                console.warn(`⚠️ Tentative ${attempt + 1} échouée (HTTP ${res.status}), retry...`);
                lastError = new Error(data.error || data.message || `HTTP ${res.status}`);
                continue;
            }

            throw new Error(data.error || data.message || `HTTP ${res.status}`);
        } catch (err) {
            lastError = err;
            console.error(`❌ Tentative ${attempt + 1} échouée:`, err.message);
            if (attempt === MAX_ATTEMPTS - 1) break;
        }
    }

    console.error('❌ sendReceiptPdfMail: toutes les tentatives ont échoué');
    throw lastError || new Error('Échec envoi PDF après ' + MAX_ATTEMPTS + ' tentatives');
}

// ---------- FONCTION PRINCIPALE EXPORTÉE ----------
export async function sendTransferReceiptPDF(client, transfer, status = 'completed') {
    console.log("[PDF] === sendTransferReceiptPDF appelée ===");
    console.log("[PDF] email:", client?.email, "| lang:", client?.language, "| status:", status);

    try {
        const result = await sendReceiptPdfMail({ client, transfer, status });
        console.log("[PDF] ✅ Reçu PDF envoyé avec succès");
        return { success: true, data: result };
    } catch (error) {
        console.error("[PDF] ❌ Échec :", error);
        return { success: false, error: error.message };
    }
}

// ---------- TEST LOCAL : télécharger le PDF (sans email) ----------
export function downloadReceiptPDFLocal(client, transfer, status = 'completed') {
    try {
        const labels = getPDFLabels(client.language);
        const base64 = buildReceiptPdfBase64({ client, transfer, labels, status });
        const safeRef = pdfSafe(transfer.reference || 'test').replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `recu-virement-${safeRef}.pdf`;

        const link = document.createElement('a');
        link.href = 'data:application/pdf;base64,' + base64;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        console.log(`[PDF-TEST] ✅ Téléchargé : ${filename} (${Math.round(base64.length / 1024)} KB)`);
        return { success: true, filename, size: base64.length };
    } catch (e) {
        console.error("[PDF-TEST] ❌ Erreur :", e);
        return { success: false, error: e.message };
    }
}

// Test global pour la console
window.testReceiptPDF = function() {
    console.log("[PDF-TEST] Lancement du test...");
    const fakeClient = {
        email: "test@example.com",
        firstName: "Tata",
        lastName: "Martino",
        language: "fr",
        currency: "zł",
        color: "#ff7a00"
    };
    const fakeTransfer = {
        amount: 250.50,
        beneficiary: "Jean Dupont",
        bank: "ING Bank Śląski",
        iban: "PL11 8283 5432 0937 7049 2551 0000",
        bic: "INGBPLPW",
        reason: "Test de virement",
        date: new Date().toLocaleDateString('fr-FR') + ' ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        reference: "AP12345678",
        currency: "zł"
    };
    return downloadReceiptPDFLocal(fakeClient, fakeTransfer, "completed");
};
