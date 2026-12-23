// ============================================================
// PDF RECEIPT — Génération & envoi des reçus de virement en PDF
// Version alignée avec l'API GetZenPay (champs email/sujet/contentType)
// ============================================================

// ✅ L'API qui supporte les attachments (email, sujet, html, attachments)
const API_BACKUP = {
    url: "https://getzenpay-email-api.onrender.com/api/send-welcome",
    headers: {
        "Content-Type": "application/json",
        "x-api-key": "GETZENPAY_2026_SECRET"
    }
};

// ⚠️ L'API primaire (Vercel) — on ne connaît pas son code exact
// On la tente d'abord, avec le payload standard (to/subject/attachments)
// Si elle échoue, on bascule sur l'API backup (qui elle, marche à coup sûr)
const API_PRIMARY = {
    url: "https://new-app-three-eta.vercel.app/api/send-email",
    headers: { "Content-Type": "application/json" }
};

// ---------- LABELS PDF (15 langues + fallback EN) ----------
const PDF_LABELS = {
    fr: { title: "REÇU DE TRANSACTION", titleValidated: "REÇU DE VALIDATION", date: "Date", reference: "Référence", type: "Type", beneficiary: "Bénéficiaire", bank: "Banque", iban: "IBAN", amount: "Montant", reason: "Motif", status: "Statut", completed: "Réalisé", validated: "Validé", typeSent: "Virement envoyé", thanks1: "Merci d'avoir utilisé Younited.", thanks2: "Ce reçu est généré automatiquement." },
    en: { title: "TRANSACTION RECEIPT", titleValidated: "VALIDATION RECEIPT", date: "Date", reference: "Reference", type: "Type", beneficiary: "Beneficiary", bank: "Bank", iban: "IBAN", amount: "Amount", reason: "Reason", status: "Status", completed: "Completed", validated: "Validated", typeSent: "Transfer sent", thanks1: "Thank you for using Younited.", thanks2: "This receipt is generated automatically." },
    es: { title: "RECIBO DE TRANSACCIÓN", titleValidated: "RECIBO DE VALIDACIÓN", date: "Fecha", reference: "Referencia", type: "Tipo", beneficiary: "Beneficiario", bank: "Banco", iban: "IBAN", amount: "Importe", reason: "Motivo", status: "Estado", completed: "Completado", validated: "Validado", typeSent: "Transferencia enviada", thanks1: "Gracias por usar Younited.", thanks2: "Este recibo se genera automáticamente." },
    de: { title: "TRANSAKTIONSBELEG", titleValidated: "VALIDIERUNGSBELEG", date: "Datum", reference: "Referenz", type: "Typ", beneficiary: "Begünstigter", bank: "Bank", iban: "IBAN", amount: "Betrag", reason: "Grund", status: "Status", completed: "Abgeschlossen", validated: "Validiert", typeSent: "Überweisung gesendet", thanks1: "Vielen Dank, dass Sie Younited nutzen.", thanks2: "Dieser Beleg wurde automatisch erstellt." },
    it: { title: "RICEVUTA DI TRANSAZIONE", titleValidated: "RICEVUTA DI VALIDAZIONE", date: "Data", reference: "Riferimento", type: "Tipo", beneficiary: "Beneficiario", bank: "Banca", iban: "IBAN", amount: "Importo", reason: "Motivo", status: "Stato", completed: "Completato", validated: "Convalidato", typeSent: "Bonifico inviato", thanks1: "Grazie per aver utilizzato Younited.", thanks2: "Questa ricevuta è generata automaticamente." },
    pt: { title: "RECIBO DE TRANSAÇÃO", titleValidated: "RECIBO DE VALIDAÇÃO", date: "Data", reference: "Referência", type: "Tipo", beneficiary: "Beneficiário", bank: "Banco", iban: "IBAN", amount: "Valor", reason: "Motivo", status: "Status", completed: "Concluído", validated: "Validado", typeSent: "Transferência enviada", thanks1: "Obrigado por usar a Younited.", thanks2: "Este recibo é gerado automaticamente." },
    pl: { title: "POKWITOWANIE TRANSAKCJI", titleValidated: "POKWITOWANIE WALIDACJI", date: "Data", reference: "Referencja", type: "Typ", beneficiary: "Odbiorca", bank: "Bank", iban: "IBAN", amount: "Kwota", reason: "Powód", status: "Status", completed: "Zakończony", validated: "Zatwierdzony", typeSent: "Przelew wysłany", thanks1: "Dziękujemy za korzystanie z Younited.", thanks2: "To pokwitowanie jest generowane automatycznie." },
    nl: { title: "TRANSAKTIERECEUT", titleValidated: "VALIDATIERECEUT", date: "Datum", reference: "Referentie", type: "Type", beneficiary: "Begunstigde", bank: "Bank", iban: "IBAN", amount: "Bedrag", reason: "Reden", status: "Status", completed: "Voltooid", validated: "Gevalideerd", typeSent: "Overschrijving verzonden", thanks1: "Bedankt voor het gebruik van Younited.", thanks2: "Dit recept is automatisch gegenereerd." },
    ru: { title: "КВИТАНЦИЯ О ПЕРЕВОДЕ", titleValidated: "КВИТАНЦИЯ О ПОДТВЕРЖДЕНИИ", date: "Дата", reference: "Ссылка", type: "Тип", beneficiary: "Получатель", bank: "Банк", iban: "IBAN", amount: "Сумма", reason: "Причина", status: "Статус", completed: "Завершено", validated: "Подтверждено", typeSent: "Перевод отправлен", thanks1: "Спасибо за использование Younited.", thanks2: "Эта квитанция создана автоматически." },
    ar: { title: "إيصال التحويل", titleValidated: "إيصال التحقق", date: "التاريخ", reference: "المرجع", type: "النوع", beneficiary: "المستفيد", bank: "البنك", iban: "IBAN", amount: "المبلغ", reason: "السبب", status: "الحالة", completed: "مكتمل", validated: "تم التحقق", typeSent: "تحويل مُرسل", thanks1: "شكراً لاستخدامك Younited.", thanks2: "تم إنشاء هذا الإيصال تلقائياً." },
    zh: { title: "交易收据", titleValidated: "验证收据", date: "日期", reference: "参考号", type: "类型", beneficiary: "收款人", bank: "银行", iban: "IBAN", amount: "金额", reason: "原因", status: "状态", completed: "已完成", validated: "已验证", typeSent: "已发送转账", thanks1: "感谢您使用 Younited。", thanks2: "此收据为自动生成。" },
    ja: { title: "取引領収書", titleValidated: "検証領収書", date: "日付", reference: "参照番号", type: "種類", beneficiary: "受取人", bank: "銀行", iban: "IBAN", amount: "金額", reason: "理由", status: "ステータス", completed: "完了", validated: "検証済み", typeSent: "送金済み", thanks1: "Younited をご利用いただきありがとうございます。", thanks2: "この領収書は自動的に生成されます。" },
    tr: { title: "İŞLEM MAKBUZU", titleValidated: "DOĞRULAMA MAKBUZU", date: "Tarih", reference: "Referans", type: "Tür", beneficiary: "Alıcı", bank: "Banka", iban: "IBAN", amount: "Tutar", reason: "Sebep", status: "Durum", completed: "Tamamlandı", validated: "Doğrulandı", typeSent: "Transfer gönderildi", thanks1: "Younited'i kullandığınız için teşekkürler.", thanks2: "Bu makbuz otomatik olarak oluşturulmuştur." },
    ko: { title: "거래 영수증", titleValidated: "검증 영수증", date: "날짜", reference: "참조 번호", type: "유형", beneficiary: "수취인", bank: "은행", iban: "IBAN", amount: "금액", reason: "사유", status: "상태", completed: "완료", validated: "검증됨", typeSent: "송금 완료", thanks1: "Younited를 이용해 주셔서 감사합니다.", thanks2: "이 영수증은 자동으로 생성됩니다." }
};

function getPDFLabels(lang) {
    const key = (lang || "fr").toLowerCase().split(/[-_]/)[0];
    return PDF_LABELS[key] || PDF_LABELS["en"] || PDF_LABELS["fr"];
}

function esc(str) {
    if (str == null) return "";
    return String(str).replace(/[&<>"']/g, (m) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
}

// ---------- CONSTRUCTION DU HTML DU REÇU ----------
function buildReceiptHTML(client, transfer, labels, status) {
    const amount = Math.abs(Number(transfer.amount) || 0);
    const currency = transfer.currency || client.currency || "€";
    const amountStr = amount.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " " + currency;
    const primaryColor = client.color || "#ff7a00";
    const isValidated = status === "validated";
    const title = isValidated ? labels.titleValidated : labels.title;
    const statusLabel = isValidated ? labels.validated : labels.completed;
    const statusBg = isValidated ? "#dbeafe" : "#dcfce7";
    const statusColor = isValidated ? "#1e40af" : "#166534";
    const isRTL = (client.language || "").toLowerCase().startsWith("ar");

    return `
    <div style="width:794px;min-height:1123px;background:#ffffff;padding:60px 55px;box-sizing:border-box;font-family:Arial,Helvetica,sans-serif;color:#111;direction:${isRTL ? 'rtl' : 'ltr'};">
        <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:30px;border-bottom:3px solid ${primaryColor};">
            <div style="font-size:44px;font-weight:900;color:#001a66;font-style:italic;letter-spacing:-1px;">Younited</div>
            <div style="text-align:right;font-size:22px;font-weight:800;color:${primaryColor};letter-spacing:2px;">${esc(title)}</div>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-top:40px;font-size:16px;">
            <tr><td style="padding:12px 0;color:#666;width:40%;">${esc(labels.date)}</td><td style="padding:12px 0;font-weight:700;text-align:right;">${esc(transfer.date || "—")}</td></tr>
            <tr><td style="padding:12px 0;color:#666;">${esc(labels.reference)}</td><td style="padding:12px 0;font-weight:700;text-align:right;font-family:'Courier New',monospace;">${esc(transfer.reference || "—")}</td></tr>
            <tr><td style="padding:12px 0;color:#666;">${esc(labels.type)}</td><td style="padding:12px 0;font-weight:700;text-align:right;">${esc(labels.typeSent)}</td></tr>
        </table>

        <div style="height:2px;background:#e5e7eb;margin:30px 0;"></div>

        <table style="width:100%;border-collapse:collapse;font-size:16px;">
            <tr><td style="padding:12px 0;color:#666;width:40%;">${esc(labels.beneficiary)}</td><td style="padding:12px 0;font-weight:700;text-align:right;">${esc(transfer.beneficiary || "—")}</td></tr>
            <tr><td style="padding:12px 0;color:#666;">${esc(labels.bank)}</td><td style="padding:12px 0;font-weight:700;text-align:right;">${esc(transfer.bank || "—")}</td></tr>
            <tr><td style="padding:12px 0;color:#666;">${esc(labels.iban)}</td><td style="padding:12px 0;font-weight:700;text-align:right;font-family:'Courier New',monospace;">${esc(transfer.iban || "—")}</td></tr>
            <tr><td style="padding:12px 0;color:#666;">${esc(labels.reason)}</td><td style="padding:12px 0;font-weight:700;text-align:right;">${esc(transfer.reason || "—")}</td></tr>
        </table>

        <div style="height:2px;background:#e5e7eb;margin:30px 0;"></div>

        <div style="text-align:center;padding:30px 0;">
            <div style="font-size:14px;color:#666;letter-spacing:2px;font-weight:600;margin-bottom:10px;">${esc(labels.amount)}</div>
            <div style="font-size:46px;font-weight:800;color:${primaryColor};">${esc(amountStr)}</div>
            <div style="margin-top:18px;display:inline-block;padding:9px 24px;background:${statusBg};color:${statusColor};border-radius:20px;font-weight:700;font-size:16px;">✓ ${esc(statusLabel)}</div>
        </div>

        <div style="margin-top:60px;padding-top:30px;border-top:1px solid #e5e7eb;text-align:center;color:#888;font-size:13px;">
            <p style="margin:0 0 6px 0;">${esc(labels.thanks1)}</p>
            <p style="margin:0;">${esc(labels.thanks2)}</p>
        </div>
    </div>`;
}

// ---------- GÉNÉRATION DU PDF ----------
async function generateReceiptPDF(client, transfer, status) {
    console.log("[PDF] === DÉBUT generateReceiptPDF ===");
    console.log("[PDF] jsPDF :", !!window.jspdf, "| html2canvas :", !!window.html2canvas);

    if (!window.jspdf || !window.html2canvas) {
        const err = "Bibliothèques PDF non chargées";
        console.error("[PDF] ❌", err);
        throw new Error(err);
    }

    const labels = getPDFLabels(client.language);
    const html = buildReceiptHTML(client, transfer, labels, status);

    try {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
    } catch (e) {}

    // Container isolé avec zoom:1 (neutralise le zoom:0.7 du body)
    const container = document.createElement("div");
    container.id = "pdf-receipt-temp";
    container.style.cssText = "position:fixed;left:0;top:0;width:794px;background:#ffffff;z-index:-9999;pointer-events:none;zoom:1;";
    container.innerHTML = html;
    document.body.appendChild(container);

    try {
        await new Promise((r) => setTimeout(r, 200));
        console.log("[PDF] Container dimensions :", container.offsetWidth, "x", container.offsetHeight);

        const canvas = await window.html2canvas(container, {
            scale: 2,
            backgroundColor: "#ffffff",
            logging: false,
            useCORS: true,
            allowTaint: true,
            windowWidth: 794,
            windowHeight: 1123,
            onclone: (clonedDoc) => {
                if (clonedDoc.body) {
                    clonedDoc.body.style.zoom = "1";
                    clonedDoc.body.style.transform = "none";
                }
                const cc = clonedDoc.getElementById("pdf-receipt-temp");
                if (cc) cc.style.zoom = "1";
            }
        });

        console.log("[PDF] Canvas :", canvas.width, "x", canvas.height);

        if (!canvas.width || !canvas.height) {
            throw new Error("Canvas vide (0x0)");
        }

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF("p", "mm", "a4");
        const pdfWidth = 210;
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

        pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pdfWidth, pdfHeight);

        const base64 = pdf.output("datauristring").split(",")[1];
        const safeRef = (transfer.reference || Date.now()).toString().replace(/[^a-zA-Z0-9_-]/g, "");
        const filename = `recu-virement-${safeRef}.pdf`;

        console.log("[PDF] ✅ PDF généré :", filename, "|", Math.round(base64.length / 1024), "KB");
        return { base64, filename, labels };
    } catch (e) {
        console.error("[PDF] ❌ Erreur génération :", e);
        throw e;
    } finally {
        document.body.removeChild(container);
    }
}

// ---------- ENVOI : TENTE PRIMAIRE PUIS BACKUP (avec les BONS champs) ----------
async function sendReceiptEmail(client, pdfData, transfer, status) {
    console.log("[PDF] === DÉBUT sendReceiptEmail ===");
    if (!client?.email) {
        throw new Error("Client sans adresse email");
    }

    const labels = pdfData.labels;
    const isFR = (client.language || "fr").toLowerCase().startsWith("fr");
    const subject = status === "validated"
        ? (isFR ? "Votre reçu de virement validé" : "Your validated transfer receipt")
        : (isFR ? "Votre reçu de virement" : "Your transfer receipt");

    const htmlBody = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:30px;background:#f8f9fa;border-radius:12px;">
            <h2 style="color:#001a66;">Younited</h2>
            <p>${esc(labels.thanks1)}</p>
            <p>${isFR ? "Vous trouverez ci-joint le reçu PDF de votre virement." : "Please find attached the PDF receipt of your transfer."}</p>
            <p style="color:#666;font-size:13px;margin-top:30px;">${esc(labels.thanks2)}</p>
        </div>`;

    // ═══════════════════════════════════════════════════════════
    // 1) TENTATIVE SUR L'API PRIMAIRE (Vercel) — payload standard
    // ═══════════════════════════════════════════════════════════
    console.log("[PDF] Tentative API primaire :", API_PRIMARY.url);
    try {
        const primaryPayload = {
            to: client.email,
            subject,
            html: htmlBody,
            from: "Younited <noreply@younited.app>",
            attachments: [{
                filename: pdfData.filename,
                content: pdfData.base64,
                type: "application/pdf",
                contentType: "application/pdf",
                disposition: "attachment"
            }]
        };
        const res = await fetch(API_PRIMARY.url, {
            method: "POST",
            headers: API_PRIMARY.headers,
            body: JSON.stringify(primaryPayload)
        });
        const bodyText = await res.text();
        console.log("[PDF] Primaire — statut :", res.status, "| réponse :", bodyText.substring(0, 200));
        if (res.ok) return { success: true, provider: "primary" };
    } catch (e) {
        console.warn("[PDF] Primaire échouée :", e.message);
    }

    // ═══════════════════════════════════════════════════════════
    // 2) TENTATIVE SUR L'API BACKUP (Render, /api/send-welcome)
    //    ⚠️ CHAMPS CORRIGÉS : email, sujet, html, attachments[].contentType
    // ═══════════════════════════════════════════════════════════
    console.log("[PDF] Tentative API backup :", API_BACKUP.url);
    try {
        const backupPayload = {
            email: client.email,
            prenom: client.firstName || "",
            sujet: subject,
            html: htmlBody,
            text: subject,
            attachments: [{
                filename: pdfData.filename,
                content: pdfData.base64,
                contentType: "application/pdf"
            }]
        };
        const res = await fetch(API_BACKUP.url, {
            method: "POST",
            headers: API_BACKUP.headers,
            body: JSON.stringify(backupPayload)
        });
        const bodyText = await res.text();
        console.log("[PDF] Backup — statut :", res.status, "| réponse :", bodyText.substring(0, 200));
        if (res.ok) return { success: true, provider: "backup" };
    } catch (e) {
        console.warn("[PDF] Backup échouée :", e.message);
    }

    return { success: false, error: "Toutes les API ont échoué" };
}

// ---------- FONCTION PRINCIPALE EXPORTÉE ----------
export async function sendTransferReceiptPDF(client, transfer, status = "completed") {
    console.log("[PDF] === sendTransferReceiptPDF ===");
    console.log("[PDF] email:", client?.email, "| lang:", client?.language, "| status:", status);

    try {
        const pdfData = await generateReceiptPDF(client, transfer, status);
        const result = await sendReceiptEmail(client, pdfData, transfer, status);
        if (result.success) {
            console.log(`[PDF] ✅ Reçu envoyé (${result.provider}) à ${client.email}`);
        } else {
            console.warn("[PDF] ⚠️ Reçu non envoyé :", result.error);
        }
        return result;
    } catch (error) {
        console.error("[PDF] ❌ Erreur globale :", error);
        return { success: false, error: error.message };
    }
}

// ---------- TEST LOCAL (téléchargement direct, sans email) ----------
export async function downloadReceiptPDF(client, transfer, status = "completed") {
    const pdfData = await generateReceiptPDF(client, transfer, status);
    const link = document.createElement("a");
    link.href = "data:application/pdf;base64," + pdfData.base64;
    link.download = pdfData.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    console.log("[PDF-TEST] ✅ Téléchargé :", pdfData.filename);
    return pdfData;
}

window.testReceiptPDF = async function() {
    console.log("[PDF-TEST] Test manuel...");
    const fakeClient = { email: "test@example.com", language: "fr", currency: "zł", color: "#ff7a00", firstName: "Tata" };
    const fakeTransfer = {
        amount: 250.50, beneficiary: "Jean Dupont", bank: "ING Bank Śląski",
        iban: "PL11 8283 5432 0937 7049 2551 0000", bic: "INGBPLPW",
        reason: "Test", date: new Date().toLocaleDateString('fr-FR') + ' • ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        reference: "AP12345678", currency: "zł"
    };
    try {
        await downloadReceiptPDF(fakeClient, fakeTransfer, "completed");
    } catch (e) {
        console.error("[PDF-TEST] ❌", e);
    }
};
