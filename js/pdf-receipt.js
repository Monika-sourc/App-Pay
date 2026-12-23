// ============================================================
// PDF RECEIPT — Nouveau design professionnel + envoi via API Render
// Fix devise (PLN au lieu de zł) + design distinct + test local
// ============================================================

const API_URL = 'https://getzenpay-email-api.onrender.com/api/send-welcome';
const API_KEY = 'GETZENPAY_2026_SECRET';

// ---------- LABELS PDF ----------
const PDF_LABELS = {
    fr: { title: "REÇU DE TRANSACTION", titleValidated: "REÇU DE VALIDATION", date: "Date", reference: "Référence", type: "Type", beneficiary: "Bénéficiaire", bank: "Banque", iban: "IBAN", amount: "Montant", reason: "Motif", status: "Statut", completed: "RÉALISÉ", validated: "VALIDÉ", typeSent: "Virement envoyé", thanks1: "Merci d'avoir utilisé Younited.", thanks2: "Ce reçu est généré automatiquement.", help: "Besoin d'aide ?", legal: "Document électronique — aucune signature manuscrite requise.", clientLabel: "Client", detailsTitle: "DÉTAILS DE L'OPÉRATION", refLabel: "RÉFÉRENCE", dateLabel: "DATE", bicLabel: "CODE BIC / SWIFT" },
    en: { title: "TRANSACTION RECEIPT", titleValidated: "VALIDATION RECEIPT", date: "Date", reference: "Reference", type: "Type", beneficiary: "Beneficiary", bank: "Bank", iban: "IBAN", amount: "Amount", reason: "Reason", status: "Status", completed: "COMPLETED", validated: "VALIDATED", typeSent: "Transfer sent", thanks1: "Thank you for using Younited.", thanks2: "This receipt is generated automatically.", help: "Need help?", legal: "Electronic document — no handwritten signature required.", clientLabel: "Client", detailsTitle: "OPERATION DETAILS", refLabel: "REFERENCE", dateLabel: "DATE", bicLabel: "BIC / SWIFT CODE" },
    es: { title: "RECIBO DE TRANSACCIÓN", titleValidated: "RECIBO DE VALIDACIÓN", date: "Fecha", reference: "Referencia", type: "Tipo", beneficiary: "Beneficiario", bank: "Banco", iban: "IBAN", amount: "Importe", reason: "Motivo", status: "Estado", completed: "COMPLETADO", validated: "VALIDADO", typeSent: "Transferencia enviada", thanks1: "Gracias por usar Younited.", thanks2: "Este recibo se genera automáticamente.", help: "¿Necesita ayuda?", legal: "Documento electrónico — no se requiere firma manuscrita.", clientLabel: "Cliente", detailsTitle: "DETALLES DE LA OPERACIÓN", refLabel: "REFERENCIA", dateLabel: "FECHA", bicLabel: "CÓDIGO BIC / SWIFT" },
    de: { title: "TRANSAKTIONSBELEG", titleValidated: "VALIDIERUNGSBELEG", date: "Datum", reference: "Referenz", type: "Typ", beneficiary: "Begünstigter", bank: "Bank", iban: "IBAN", amount: "Betrag", reason: "Grund", status: "Status", completed: "ABGESCHLOSSEN", validated: "VALIDIERT", typeSent: "Überweisung gesendet", thanks1: "Vielen Dank, dass Sie Younited nutzen.", thanks2: "Dieser Beleg wurde automatisch erstellt.", help: "Brauchen Sie Hilfe?", legal: "Elektronisches Dokument — keine handschriftliche Unterschrift erforderlich.", clientLabel: "Kunde", detailsTitle: "TRANSAKTIONSDETAILS", refLabel: "REFERENZ", dateLabel: "DATUM", bicLabel: "BIC / SWIFT-CODE" },
    it: { title: "RICEVUTA DI TRANSAZIONE", titleValidated: "RICEVUTA DI VALIDAZIONE", date: "Data", reference: "Riferimento", type: "Tipo", beneficiary: "Beneficiario", bank: "Banca", iban: "IBAN", amount: "Importo", reason: "Motivo", status: "Stato", completed: "COMPLETATO", validated: "CONVALIDATO", typeSent: "Bonifico inviato", thanks1: "Grazie per aver utilizzato Younited.", thanks2: "Questa ricevuta è generata automaticamente.", help: "Hai bisogno di aiuto?", legal: "Documento elettronico — nessuna firma manoscritta richiesta.", clientLabel: "Cliente", detailsTitle: "DETTAGLI OPERAZIONE", refLabel: "RIFERIMENTO", dateLabel: "DATA", bicLabel: "CODICE BIC / SWIFT" },
    pt: { title: "RECIBO DE TRANSAÇÃO", titleValidated: "RECIBO DE VALIDAÇÃO", date: "Data", reference: "Referência", type: "Tipo", beneficiary: "Beneficiário", bank: "Banco", iban: "IBAN", amount: "Valor", reason: "Motivo", status: "Status", completed: "CONCLUÍDO", validated: "VALIDADO", typeSent: "Transferência enviada", thanks1: "Obrigado por usar a Younited.", thanks2: "Este recibo é gerado automaticamente.", help: "Precisa de ajuda?", legal: "Documento eletrónico — nenhuma assinatura manuscrita necessária.", clientLabel: "Cliente", detailsTitle: "DETALHES DA OPERAÇÃO", refLabel: "REFERÊNCIA", dateLabel: "DATA", bicLabel: "CÓDIGO BIC / SWIFT" },
    pl: { title: "POKWITOWANIE TRANSAKCJI", titleValidated: "POKWITOWANIE WALIDACJI", date: "Data", reference: "Referencja", type: "Typ", beneficiary: "Odbiorca", bank: "Bank", iban: "IBAN", amount: "Kwota", reason: "Powód", status: "Status", completed: "ZREALIZOWANY", validated: "ZATWIERDZONY", typeSent: "Przelew wysłany", thanks1: "Dziękujemy za korzystanie z Younited.", thanks2: "To pokwitowanie jest generowane automatycznie.", help: "Potrzebujesz pomocy?", legal: "Dokument elektroniczny — podpis odręczny nie jest wymagany.", clientLabel: "Klient", detailsTitle: "SZCZEGÓŁY OPERACJI", refLabel: "REFERENCJA", dateLabel: "DATA", bicLabel: "KOD BIC / SWIFT" },
    nl: { title: "TRANSAKTIERECEUT", titleValidated: "VALIDATIERECEUT", date: "Datum", reference: "Referentie", type: "Type", beneficiary: "Begunstigde", bank: "Bank", iban: "IBAN", amount: "Bedrag", reason: "Reden", status: "Status", completed: "VOLTOOID", validated: "GEVALIDEERD", typeSent: "Overschrijving verzonden", thanks1: "Bedankt voor het gebruik van Younited.", thanks2: "Dit recept is automatisch gegenereerd.", help: "Hulp nodig?", legal: "Elektronisch document — geen handtekening vereist.", clientLabel: "Klant", detailsTitle: "TRANSACTIE DETAILS", refLabel: "REFERENTIE", dateLabel: "DATUM", bicLabel: "BIC / SWIFT-CODE" },
    ru: { title: "КВИТАНЦИЯ О ПЕРЕВОДЕ", titleValidated: "КВИТАНЦИЯ О ПОДТВЕРЖДЕНИИ", date: "Дата", reference: "Ссылка", type: "Тип", beneficiary: "Получатель", bank: "Банк", iban: "IBAN", amount: "Сумма", reason: "Причина", status: "Статус", completed: "ЗАВЕРШЕНО", validated: "ПОДТВЕРЖДЕНО", typeSent: "Перевод отправлен", thanks1: "Спасибо за использование Younited.", thanks2: "Эта квитанция создана автоматически.", help: "Нужна помощь?", legal: "Электронный документ — подпись не требуется.", clientLabel: "Клиент", detailsTitle: "ДЕТАЛИ ОПЕРАЦИИ", refLabel: "ССЫЛКА", dateLabel: "ДАТА", bicLabel: "КОД BIC / SWIFT" },
    ar: { title: "إيصال التحويل", titleValidated: "إيصال التحقق", date: "التاريخ", reference: "المرجع", type: "النوع", beneficiary: "المستفيد", bank: "البنك", iban: "IBAN", amount: "المبلغ", reason: "السبب", status: "الحالة", completed: "مكتمل", validated: "تم التحقق", typeSent: "تحويل مرسل", thanks1: "شكراً لاستخدامك Younited.", thanks2: "تم إنشاء هذا الإيصال تلقائياً.", help: "هل تحتاج مساعدة؟", legal: "مستند إلكتروني — لا يتطلب توقيعاً يدوياً.", clientLabel: "العميل", detailsTitle: "تفاصيل العملية", refLabel: "المرجع", dateLabel: "التاريخ", bicLabel: "رمز BIC / SWIFT" },
    zh: { title: "交易收据", titleValidated: "验证收据", date: "日期", reference: "参考号", type: "类型", beneficiary: "收款人", bank: "银行", iban: "IBAN", amount: "金额", reason: "原因", status: "状态", completed: "已完成", validated: "已验证", typeSent: "已发送转账", thanks1: "感谢您使用 Younited。", thanks2: "此收据为自动生成。", help: "需要帮助吗？", legal: "电子文档 — 无需手写签名。", clientLabel: "客户", detailsTitle: "操作详情", refLabel: "参考号", dateLabel: "日期", bicLabel: "BIC / SWIFT 代码" },
    ja: { title: "取引領収書", titleValidated: "検証領収書", date: "日付", reference: "参照番号", type: "種類", beneficiary: "受取人", bank: "銀行", iban: "IBAN", amount: "金額", reason: "理由", status: "ステータス", completed: "完了", validated: "検証済み", typeSent: "送金済み", thanks1: "Younited をご利用いただきありがとうございます。", thanks2: "この領収書は自動的に生成されます。", help: "サポートが必要ですか？", legal: "電子文書 — 手書き署名は不要です。", clientLabel: "お客様", detailsTitle: "取引の詳細", refLabel: "参照番号", dateLabel: "日付", bicLabel: "BIC / SWIFT コード" },
    tr: { title: "İŞLEM MAKBUZU", titleValidated: "DOĞRULAMA MAKBUZU", date: "Tarih", reference: "Referans", type: "Tür", beneficiary: "Alıcı", bank: "Banka", iban: "IBAN", amount: "Tutar", reason: "Sebep", status: "Durum", completed: "TAMAMLANDI", validated: "DOĞRULANDI", typeSent: "Transfer gönderildi", thanks1: "Younited'i kullandığınız için teşekkürler.", thanks2: "Bu makbuz otomatik olarak oluşturulmuştur.", help: "Yardıma mı ihtiyacınız var?", legal: "Elektronik belge — el yazısı imza gerekmez.", clientLabel: "Müşteri", detailsTitle: "İŞLEM DETAYLARI", refLabel: "REFERANS", dateLabel: "TARİH", bicLabel: "BIC / SWIFT KODU" },
    ko: { title: "거래 영수증", titleValidated: "검증 영수증", date: "날짜", reference: "참조 번호", type: "유형", beneficiary: "수취인", bank: "은행", iban: "IBAN", amount: "금액", reason: "사유", status: "상태", completed: "완료", validated: "검증됨", typeSent: "송금 완료", thanks1: "Younited를 이용해 주셔서 감사합니다.", thanks2: "이 영수증은 자동으로 생성됩니다.", help: "도움이 필요하신가요?", legal: "전자 문서 — 서명이 필요하지 않습니다.", clientLabel: "고객", detailsTitle: "거래 세부 정보", refLabel: "참조 번호", dateLabel: "날짜", bicLabel: "BIC / SWIFT 코드" }
};

const LATIN_SUPPORTED_LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];

function getPDFLabels(lang) {
    let key = (lang || 'fr').toLowerCase().split(/[-_]/)[0];
    if (!LATIN_SUPPORTED_LANGS.includes(key)) key = 'en';
    return PDF_LABELS[key] || PDF_LABELS['en'];
}

// ---------- ÉCHAPPEMENT PDF ----------
function pdfSafe(value) {
    return String(value ?? '-').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?');
}
function pdfEscape(value) {
    return pdfSafe(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

// ---------- CONVERSION DEVISE : symbole → code ISO (fix "zB") ----------
function toCurrencyCode(raw) {
    if (!raw) return 'EUR';
    const s = String(raw).trim();
    const map = {
        'zł': 'PLN', 'zl': 'PLN', 'PLN': 'PLN', 'ZŁ': 'PLN', 'ZŁOTY': 'PLN',
        '€': 'EUR', 'EUR': 'EUR', 'EURO': 'EUR',
        '$': 'USD', 'USD': 'USD', 'DOLLAR': 'USD',
        '£': 'GBP', 'GBP': 'GBP',
        '¥': 'JPY', 'JPY': 'JPY', '¥ CNY': 'CNY', 'CNY': 'CNY',
        'CHF': 'CHF', 'CAD': 'CAD', 'AUD': 'AUD', 'NZD': 'NZD',
        'RUB': 'RUB', 'UAH': 'UAH', 'BYN': 'BYN', 'TRY': 'TRY',
        'SEK': 'SEK', 'NOK': 'NOK', 'DKK': 'DKK', 'ISK': 'ISK',
        'CZK': 'CZK', 'HUF': 'HUF', 'RON': 'RON', 'BGN': 'BGN',
        'ILS': 'ILS', '₪': 'ILS', 'INR': 'INR', '₹': 'INR',
        'BRL': 'BRL', 'MXN': 'MXN', 'ARS': 'ARS', 'CLP': 'CLP', 'COP': 'COP',
        'ZAR': 'ZAR', 'NGN': 'NGN', '₦': 'NGN', 'GHS': 'GHS', '₵': 'GHS',
        'KES': 'KES', 'MAD': 'MAD', 'DZD': 'DZD', 'TND': 'TND', 'EGP': 'EGP',
        'FCFA': 'XOF', 'XOF': 'XOF', 'XAF': 'XAF',
        'AED': 'AED', 'SAR': 'SAR', 'QAR': 'QAR', 'KWD': 'KWD',
        'KRW': 'KRW', '₩': 'KRW', 'THB': 'THB', '฿': 'THB', 'VND': 'VND', '₫': 'VND'
    };
    return map[s] || map[raw] || 'EUR';
}

// ---------- FORMATAGE MONTANT (avec séparateur milliers) ----------
function formatAmountForPdf(amount, currencyCode) {
    const num = Number(amount) || 0;
    const formatted = num.toFixed(2)
        .replace('.', ',')
        .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return formatted + ' ' + currencyCode;
}

// ---------- GÉNÉRATION PDF (nouveau design) ----------
function buildReceiptPdfBase64({ client, transfer, labels, status }) {
    const amount = Math.abs(Number(transfer.amount) || 0);
    const currencyCode = toCurrencyCode(transfer.currency || client.currency || 'EUR');
    const montantStr = formatAmountForPdf(amount, currencyCode);
    const isValidated = status === 'validated';
    const statusLabel = isValidated ? labels.validated : labels.completed;
    const isFR = (client.language || 'fr').toLowerCase().startsWith('fr');

    const statusColorRgb = isValidated ? '0.145 0.388 0.922' : '0.024 0.588 0.412';
    const statusBgRgb = isValidated ? '0.859 0.918 0.996' : '0.941 0.992 0.957';

    // Couleur du client
    let primaryRgb = '1 0.478 0';
    let primaryLightRgb = '1 0.945 0.878';
    if (client.color && client.color.length === 7) {
        const hex = client.color.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        primaryRgb = `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
        const lr = Math.round(r + (255 - r) * 0.88);
        const lg = Math.round(g + (255 - g) * 0.88);
        const lb = Math.round(b + (255 - b) * 0.88);
        primaryLightRgb = `${(lr / 255).toFixed(3)} ${(lg / 255).toFixed(3)} ${(lb / 255).toFixed(3)}`;
    }

    const clientName = `${client.firstName || ''} ${client.lastName || ''}`.trim() || 'Client';
    const dateStr = transfer.date
        || (new Date().toLocaleDateString('fr-FR') + ' ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));

    const successNote = isValidated
        ? (isFR ? "Virement validé par l'administration" : "Transfer validated by administration")
        : (isFR ? "Virement traité avec succès" : "Transfer processed successfully");

    const content = [];
    const text = (x, y, size, value, rgb = '0.12 0.16 0.23', bold = false) => {
        content.push(`${rgb} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfEscape(value)}) Tj ET`);
    };
    const rect = (x, y, w, h, rgb) => {
        content.push(`${rgb} rg ${x} ${y} ${w} ${h} re f`);
    };
    const line = (x1, y1, x2, y2, lw, rgb) => {
        content.push(`${rgb} RG ${lw} w ${x1} ${y1} m ${x2} ${y2} l S`);
    };

    // === FOND ===
    rect(0, 0, 595, 842, '1 1 1');

    // === BARRE D'ACCENT EN HAUT ===
    rect(0, 834, 595, 8, primaryRgb);

    // === HEADER ===
    text(45, 795, 26, 'Younited', primaryRgb, true);
    text(45, 778, 8, 'BANQUE EN LIGNE', '0.55 0.58 0.65', false);

    text(410, 795, 8, labels.refLabel, '0.55 0.58 0.65', true);
    text(410, 780, 12, transfer.reference || '-', '0.12 0.16 0.23', true);
    text(410, 758, 8, labels.dateLabel, '0.55 0.58 0.65', true);
    text(410, 743, 11, dateStr, '0.12 0.16 0.23', false);

    line(45, 725, 545, 725, 0.8, '0.85 0.88 0.92');

    // === TITRE ===
    text(45, 700, 10, labels.title, '0.55 0.58 0.65', true);
    text(45, 672, 22, labels.typeSent, '0.12 0.16 0.23', true);

    // Badge de statut (droite)
    rect(430, 675, 115, 26, statusBgRgb);
    text(448, 684, 10, statusLabel, statusColorRgb, true);

    // === CARTE MONTANT ===
    rect(45, 540, 505, 110, '0.97 0.97 0.98');
    rect(45, 540, 6, 110, primaryRgb);

    text(70, 632, 9, labels.amount.toUpperCase(), '0.45 0.48 0.55', true);
    text(70, 585, 40, montantStr, primaryRgb, true);
    text(70, 560, 9, successNote, '0.45 0.48 0.55', false);

    // === DÉTAILS ===
    text(45, 505, 10, labels.detailsTitle, '0.55 0.58 0.65', true);
    line(45, 493, 550, 493, 0.6, '0.85 0.88 0.92');

    // Ligne 1 : Bénéficiaire
    text(45, 468, 9, labels.beneficiary.toUpperCase(), '0.55 0.58 0.65', true);
    text(45, 448, 15, transfer.beneficiary || '-', '0.12 0.16 0.23', true);
    line(45, 431, 550, 431, 0.4, '0.93 0.94 0.96');

    // Ligne 2 : Banque + IBAN
    text(45, 408, 9, labels.bank.toUpperCase(), '0.55 0.58 0.65', true);
    text(45, 388, 13, transfer.bank || '-', '0.12 0.16 0.23', true);

    text(310, 408, 9, labels.iban.toUpperCase(), '0.55 0.58 0.65', true);
    text(310, 388, 10, transfer.iban || '-', '0.12 0.16 0.23', true);
    line(45, 371, 550, 371, 0.4, '0.93 0.94 0.96');

    // Ligne 3 : Motif
    text(45, 348, 9, labels.reason.toUpperCase(), '0.55 0.58 0.65', true);
    text(45, 328, 13, transfer.reason || '-', '0.12 0.16 0.23', true);
    line(45, 311, 550, 311, 0.4, '0.93 0.94 0.96');

    // Ligne 4 : BIC + Type
    text(45, 288, 9, labels.bicLabel, '0.55 0.58 0.65', true);
    text(45, 268, 12, transfer.bic || '-', '0.12 0.16 0.23', true);

    text(310, 288, 9, labels.type.toUpperCase(), '0.55 0.58 0.65', true);
    text(310, 268, 12, labels.typeSent, '0.12 0.16 0.23', true);

    // === ENCADRÉ CLIENT ===
    rect(45, 190, 505, 60, primaryLightRgb);
    text(60, 230, 9, labels.clientLabel.toUpperCase(), '0.45 0.48 0.55', true);
    text(60, 210, 14, clientName, '0.12 0.16 0.23', true);

    text(380, 230, 9, labels.status.toUpperCase(), '0.45 0.48 0.55', true);
    text(380, 210, 12, statusLabel, statusColorRgb, true);

    // === FOOTER ===
    rect(0, 0, 595, 150, '0.97 0.97 0.98');
    line(0, 150, 595, 150, 1.2, primaryRgb);

    text(45, 122, 10, labels.thanks1, '0.25 0.28 0.35', true);
    text(45, 104, 9, labels.thanks2, '0.55 0.58 0.65', false);
    text(45, 78, 8, labels.legal, '0.6 0.63 0.68', false);
    text(45, 62, 8, labels.help + ' noreply.kontakt.pl@gmail.com', '0.6 0.63 0.68', false);
    text(45, 30, 8, '(c) 2026 Younited Finance - Tous droits reserves', '0.7 0.72 0.76', false);

    // === ASSEMBLAGE PDF ===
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

// ---------- ENVOI EMAIL ----------
async function sendReceiptPdfMail({ client, transfer, status }) {
    if (!client?.email || !client.email.includes('@')) {
        throw new Error('Email destinataire invalide');
    }

    const labels = getPDFLabels(client.language);
    const isFR = (client.language || 'fr').toLowerCase().startsWith('fr');

    let pdf;
    try {
        pdf = buildReceiptPdfBase64({ client, transfer, labels, status });
    } catch (err) {
        console.error('❌ sendReceiptPdfMail: erreur generation PDF', err);
        throw new Error('Erreur generation PDF: ' + err.message);
    }

    if (!pdf || pdf.length < 100) {
        throw new Error('PDF vide ou invalide');
    }

    console.log(`📄 PDF genere : ${Math.round(pdf.length / 1024)} KB (base64)`);

    const safeRef = pdfSafe(transfer.reference || 'potwierdzenie').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `recu-virement-${safeRef}.pdf`;
    const subject = isFR
        ? `Votre recu de virement - ${transfer.reference || 'Younited'}`
        : `Your transfer receipt - ${transfer.reference || 'Younited'}`;
    const clientName = `${client.firstName || ''} ${client.lastName || ''}`.trim() || 'Client';

    const thanksLine = isFR ? "Merci d'avoir utilise Younited." : "Thank you for using Younited.";
    const htmlBody = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:30px;background:#f8f9fa;border-radius:12px;">
            <h2 style="color:#001a66;">Younited</h2>
            <p>${isFR ? 'Bonjour' : 'Hello'} ${clientName},</p>
            <p>${isFR ? 'Vous trouverez ci-joint le recu PDF de votre virement.' : 'Please find attached the PDF receipt of your transfer.'}</p>
            <p style="color:#666;font-size:13px;margin-top:30px;">${thanksLine}</p>
        </div>`;
    const textBody = isFR
        ? `Bonjour ${clientName}, le recu PDF de votre virement est en piece jointe. Reference : ${transfer.reference || '-'}.`
        : `Hello ${clientName}, the PDF receipt of your transfer is attached. Reference: ${transfer.reference || '-'}.`;

    const payload = {
        email: client.email,
        prenom: client.firstName || clientName,
        sujet: subject,
        html: htmlBody,
        text: textBody,
        attachments: [{ filename, content: pdf, contentType: 'application/pdf' }]
    };

    const MAX_ATTEMPTS = 3;
    const DELAYS = [0, 2500, 5000];
    let lastError = null;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        if (DELAYS[attempt] > 0) await new Promise(r => setTimeout(r, DELAYS[attempt]));
        try {
            console.log(`📤 Tentative ${attempt + 1}/${MAX_ATTEMPTS} — envoi PDF a ${client.email}`);
            const res = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
                body: JSON.stringify(payload)
            });
            const data = await res.json().catch(() => ({}));
            console.log(`📥 Reponse API (tentative ${attempt + 1}) — HTTP ${res.status}`, data);
            if (res.ok) {
                console.log(`✅ PDF envoye (tentative ${attempt + 1}) -> ${client.email}`);
                return data;
            }
            if (res.status === 429 || res.status >= 500) {
                lastError = new Error(data.error || data.message || `HTTP ${res.status}`);
                continue;
            }
            throw new Error(data.error || data.message || `HTTP ${res.status}`);
        } catch (err) {
            lastError = err;
            console.error(`❌ Tentative ${attempt + 1} echouee:`, err.message);
            if (attempt === MAX_ATTEMPTS - 1) break;
        }
    }

    throw lastError || new Error('Echec envoi PDF apres ' + MAX_ATTEMPTS + ' tentatives');
}

// ---------- FONCTION PRINCIPALE ----------
export async function sendTransferReceiptPDF(client, transfer, status = 'completed') {
    console.log("[PDF] === sendTransferReceiptPDF ===");
    console.log("[PDF] email:", client?.email, "| lang:", client?.language, "| status:", status);
    try {
        const result = await sendReceiptPdfMail({ client, transfer, status });
        console.log("[PDF] ✅ PDF envoye avec succes");
        return { success: true, data: result };
    } catch (error) {
        console.error("[PDF] ❌ Echec :", error);
        return { success: false, error: error.message };
    }
}

// ---------- TEST LOCAL : télécharger le PDF SANS envoyer ----------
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
        console.log(`[PDF-TEST] Telecharge : ${filename} (${Math.round(base64.length / 1024)} KB)`);
        return { success: true, filename, size: base64.length };
    } catch (e) {
        console.error("[PDF-TEST] Erreur :", e);
        return { success: false, error: e.message };
    }
}

window.testReceiptPDF = function() {
    console.log("[PDF-TEST] Lancement...");
    const fakeClient = {
        email: "test@example.com",
        firstName: "Tata",
        lastName: "Martino",
        language: "fr",
        currency: "zł",
        color: "#ff7a00"
    };
    const fakeTransfer = {
        amount: 3000,
        beneficiary: "Jean Dupont",
        bank: "ING Bank Slaski",
        iban: "PL11 8283 5432 0937 7049 2551 0000",
        bic: "INGBPLPW",
        reason: "Test de virement",
        date: new Date().toLocaleDateString('fr-FR') + ' ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        reference: "AP12345678",
        currency: "zł"
    };
    return downloadReceiptPDFLocal(fakeClient, fakeTransfer, "completed");
};
