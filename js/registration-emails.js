// ============================================================
// YOUNITED - Module d'envoi d'emails pour les inscriptions par lien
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

// Traductions complètes pour toutes les langues disponibles dans l'application
const REG_TRANSLATIONS = {
    fr: {
        subjLink: "Invitation à finaliser votre inscription - Younited",
        greet: "Bonjour {name},",
        introLink: "Vous avez reçu ce message car un lien personnel d'inscription a été généré pour vous par notre service de crédit financier privé Younited. Ce lien unique vous permet de compléter votre dossier afin de soumettre votre demande de prêt à notre traitement administratif.",
        btnLink: "Accéder à mon inscription gratuite",
        outroLink: "Pour votre sécurité, ce lien est strictement personnel et à usage unique. Ne le partagez avec personne."
    },
    en: {
        subjLink: "Invitation to complete your registration - Younited",
        greet: "Hello {name},",
        introLink: "You received this message because a personal registration link has been generated for you by our private financial credit service Younited. This unique link allows you to complete your file in order to submit your loan request for administrative processing.",
        btnLink: "Access my free registration",
        outroLink: "For your security, this link is strictly personal and for single use. Do not share it with anyone."
    },
    es: {
        subjLink: "Invitación para completar su registro - Younited",
        greet: "Hola {name},",
        introLink: "Ha recibido este mensaje porque nuestro servicio privado de crédito financiero Younited ha generado un enlace de registro personal para usted. Este enlace único le permite completar su expediente para enviar su solicitud de préstamo a nuestro procesamiento administrativo.",
        btnLink: "Acceder a mi registro gratuito",
        outroLink: "Por su seguridad, este enlace es estrictamente personal y de un solo uso. No lo comparta con nadie."
    },
    de: {
        subjLink: "Einladung zur Vervollständigung Ihrer Registrierung - Younited",
        greet: "Hallo {name},",
        introLink: "Sie haben diese Nachricht erhalten, weil unser privater Finanzkreditdienst Younited einen persönlichen Registrierungslink für Sie generiert hat. Dieser einzigartige Link ermöglicht es Ihnen, Ihre Akte zu vervollständigen, um Ihren Kreditantrag zur administrativen Bearbeitung einzureichen.",
        btnLink: "Zugang zu meiner kostenlosen Registrierung",
        outroLink: "Zu Ihrer Sicherheit ist dieser Link streng persönlich und nur einmal verwendbar. Teilen Sie ihn mit niemandem."
    },
    it: {
        subjLink: "Invito a completare la tua registrazione - Younited",
        greet: "Ciao {name},",
        introLink: "Hai ricevuto questo messaggio perché il nostro servizio privato di credito finanziario Younited ha generato un link di registrazione personale per te. Questo link unico ti consente di completare il tuo fascicolo per inviare la tua richiesta di prestito alla nostra elaborazione amministrativa.",
        btnLink: "Accedi alla mia registrazione gratuita",
        outroLink: "Per la tua sicurezza, questo link è strettamente personale e monouso. Non condividerlo con nessuno."
    },
    pt: {
        subjLink: "Convite para completar seu registro - Younited",
        greet: "Olá {name},",
        introLink: "Você recebeu esta mensagem porque nosso serviço privado de crédito financeiro Younited gerou um link de registro pessoal para você. Este link único permite que você complete seu dossiê para enviar sua solicitação de empréstimo ao nosso processamento administrativo.",
        btnLink: "Acessar meu registro gratuito",
        outroLink: "Para sua segurança, este link é estritamente pessoal e de uso único. Não o compartilhe com ninguém."
    },
    pl: {
        subjLink: "Zaproszenie do dokończenia rejestracji - Younited",
        greet: "Witaj {name},",
        introLink: "Otrzymałeś tę wiadomość, ponieważ nasz prywatny serwis kredytowy Younited wygenerował dla Ciebie osobisty link rejestracyjny. Ten unikalny link pozwala dokończyć Twoją dokumentację w celu złożenia wniosku o pożyczkę do przetworzenia administracyjnego.",
        btnLink: "Uzyskaj bezpłatną rejestrację",
        outroLink: "Ze względów bezpieczeństwa ten link jest ściśle osobisty i jednorazowy. Nie udostępniaj go nikomu."
    },
    nl: {
        subjLink: "Uitnodiging om uw registratie te voltooien - Younited",
        greet: "Hallo {name},",
        introLink: "U heeft dit bericht ontvangen omdat onze particuliere financiële kredietdienst Younited een persoonlijke registratielink voor u heeft gegenereerd. Deze unieke link stelt u in staat om uw dossier te voltooien om uw leningaanvraag in te dienen voor administratieve verwerking.",
        btnLink: "Toegang tot mijn gratis registratie",
        outroLink: "Voor uw veiligheid is deze link strikt persoonlijk en voor eenmalig gebruik. Deel deze met niemand."
    },
    ru: {
        subjLink: "Приглашение завершить регистрацию - Younited",
        greet: "Здравствуйте, {name},",
        introLink: "Вы получили это сообщение, потому что наша частная финансовая кредитная служба Younited создала для вас персональную ссылку для регистрации. Эта уникальная ссылка позволяет вам заполнить досье, чтобы отправить заявку на кредит на нашу административную обработку.",
        btnLink: "Перейти к бесплатной регистрации",
        outroLink: "В целях вашей безопасности эта ссылка является строго личной и одноразовой. Никому ее не передавайте."
    },
    ar: {
        subjLink: "دعوة لإكمال تسجيلك - Younited",
        greet: "مرحباً {name}،",
        introLink: "لقد تلقيت هذه الرسالة لأن خدمة الائتمان المالي الخاص بنا Younited قد أنشأت لك رابط تسجيل شخصي. يتيح لك هذا الرابط الفريد إكمال ملفك لتقديم طلب القرض الخاص بك إلى معالجتنا الإدارية.",
        btnLink: "الوصول إلى تسجيلي المجاني",
        outroLink: "من أجل سلامتك، هذا الرابط شخصي للغاية ومخصص للاستخدام لمرة واحدة. لا تشاركه مع أي شخص."
    },
    zh: {
        subjLink: "邀请完成您的注册 - Younited",
        greet: "你好 {name}，",
        introLink: "您收到此消息是因为我们的私人金融信贷服务 Younited 为您生成了个人注册链接。这个独特的链接允许您完成您的档案，以便将您的贷款申请提交给我们进行行政处理。",
        btnLink: "访问我的免费注册",
        outroLink: "为了您的安全，此链接严格属于个人且仅限单次使用。请勿与任何人分享。"
    },
    ja: {
        subjLink: "登録完了のご案内 - Younited",
        greet: "{name} 様,",
        introLink: "このメッセージは、当社のプライベート金融クレジットサービス Younited がお客様専用の登録リンクを発行したため届きました。この固有のリンクを使用すると、書類を完成させ、ローン申請を管理処理に提出できます。",
        btnLink: "無料登録にアクセスする",
        outroLink: "安全のため、このリンクは厳密に個人用であり、1回限りの使用です。他の人と共有しないでください。"
    },
    tr: {
        subjLink: "Kaydınızı tamamlamanız için davet - Younited",
        greet: "Merhaba {name},",
        introLink: "Bu mesajı aldınız çünkü özel finansal kredi hizmetimiz Younited sizin için kişisel bir kayıt bağlantısı oluşturdu. Bu benzersiz bağlantı, kredi başvurunuzu idari işleme sunmak üzere dosyanızı tamamlamanıza olanak tanır.",
        btnLink: "Ücretsiz kaydıma eriş",
        outroLink: "Güvenliğiniz için bu bağlantı kesinlikle kişiseldir ve tek kullanımlıktır. Kimseyle paylaşmayın."
    },
    ko: {
        subjLink: "등록 완료 초대 - Younited",
        greet: "안녕하세요 {name}님,",
        introLink: "이 메시지는 당사의 민간 금융 신용 서비스 Younited에서 귀하를 위한 개인 등록 링크를 생성했기 때문에 수신되었습니다. 이 고유 링크를 통해 대출 신청을 행정 처리로 제출하기 위해 파일을 완성할 수 있습니다.",
        btnLink: "무료 등록 액세스",
        outroLink: "보안을 위해 이 링크는 엄격히 개인용이며 일회용입니다. 누구와도 공유하지 마십시오."
    },
    vi: {
        subjLink: "Lời mời hoàn tất đăng ký - Younited",
        greet: "Chào {name},",
        introLink: "Bạn nhận được tin nhắn này vì dịch vụ tín dụng tài chính tư nhân Younited của chúng tôi đã tạo một liên kết đăng ký cá nhân cho bạn. Liên kết duy nhất này cho phép bạn hoàn thành hồ sơ của mình để gửi yêu cầu vay của bạn đến quá trình xử lý hành chính của chúng tôi.",
        btnLink: "Truy cập đăng ký miễn phí của tôi",
        outroLink: "Vì sự an toàn của bạn, liên kết này hoàn toàn là cá nhân và chỉ sử dụng một lần. Không chia sẻ với bất kỳ ai."
    },
    hi: {
        subjLink: "अपना पंजीकरण पूरा करने का निमंत्रण - Younited",
        greet: "नमस्ते {name},",
        introLink: "आपको यह संदेश इसलिए मिला है क्योंकि हमारी निजी वित्तीय क्रेडिट सेवा Younited ने आपके लिए एक व्यक्तिगत पंजीकरण लिंक बनाया है। यह अनूठा लिंक आपको अपनी फाइल पूरी करने की अनुमति देता है ताकि आप अपने ऋण अनुरोध को हमारी प्रशासनिक प्रक्रिया में जमा कर सकें।",
        btnLink: "मेरे मुफ्त पंजीकरण का उपयोग करें",
        outroLink: "आपकी सुरक्षा के लिए, यह लिंक पूरी तरह से व्यक्तिगत है और एक बार उपयोग के लिए है। इसे किसी के साथ साझा न करें।"
    },
    bn: {
        subjLink: "আপনার নিবন্ধন সম্পূর্ণ করার আমন্ত্রণ - Younited",
        greet: "হ্যালো {name},",
        introLink: "আপনি এই বার্তাটি পেয়েছেন কারণ আমাদের বেসরকারি আর্থিক ক্রেডিট পরিষেবা Younited আপনার জন্য একটি ব্যক্তিগত নিবন্ধন লিঙ্ক তৈরি করেছে। এই অনন্য লিঙ্কটি আপনাকে আপনার ফাইলটি সম্পূর্ণ করতে দেয় যাতে আপনি আপনার ঋণের অনুরোধটি আমাদের প্রশাসনিক প্রক্রিয়াকরণে জমা দিতে পারেন।",
        btnLink: "আমার বিনামূল্যে নিবন্ধন অ্যাক্সেস করুন",
        outroLink: "আপনার নিরাপত্তার জন্য, এই লিঙ্কটি কঠোরভাবে ব্যক্তিগত এবং একক ব্যবহারের জন্য। এটি কারও সাথে শেয়ার করবেন না।"
    },
    ur: {
        subjLink: "اپنی رجسٹریشن مکمل کرنے کی دعوت - Younited",
        greet: "ہیلو {name}،",
        introLink: "آپ کو یہ پیغام اس لیے موصول ہوا ہے کیونکہ ہماری نجی مالیاتی کریڈٹ سروس Younited نے آپ کے لیے ایک ذاتی رجسٹریشن لنک تیار کیا ہے۔ یہ منفرد لنک آپ کو اپنی فائل مکمل کرنے کی اجازت دیتا ہے تاکہ آپ اپنی قرض کی درخواست ہماری انتظامی کارروائی میں جمع کر سکیں۔",
        btnLink: "میری مفت رجسٹریشن تک رسائی حاصل کریں",
        outroLink: "آپ کی حفاظت کے لیے، یہ لنک سختی سے ذاتی اور ایک بار استعمال کے لیے ہے۔ اسے کسی کے ساتھ شیئر نہ کریں۔"
    },
    fa: {
        subjLink: "دعوت برای تکمیل ثبت‌نام شما - Younited",
        greet: "سلام {name}،",
        introLink: "شما این پیام را دریافت کردید زیرا سرویس اعتبار مالی خصوصی ما Younited یک لینک ثبت‌نام شخصی برای شما ایجاد کرده است. این لینک منحصربه‌فرد به شما امکان می‌دهد پرونده خود را تکمیل کنید تا درخواست وام خود را برای پردازش اداری ما ارسال کنید.",
        btnLink: "دسترسی به ثبت‌نام رایگان من",
        outroLink: "برای امنیت شما، این لینک کاملاً شخصی و یکبار مصرف است. آن را با هیچ کس به اشتراک نگذارید."
    },
    id: {
        subjLink: "Undangan untuk menyelesaikan pendaftaran Anda - Younited",
        greet: "Halo {name},",
        introLink: "Anda menerima pesan ini karena layanan kredit keuangan swasta kami Younited telah membuat tautan pendaftaran pribadi untuk Anda. Tautan unik ini memungkinkan Anda menyelesaikan berkas Anda untuk mengirimkan permintaan pinjaman Anda ke pemrosesan administratif kami.",
        btnLink: "Akses pendaftaran gratis saya",
        outroLink: "Untuk keamanan Anda, tautan ini sepenuhnya bersifat pribadi dan sekali pakai. Jangan bagikan kepada siapa pun."
    },
    th: {
        subjLink: "คำเชิญเพื่อทำการลงทะเบียนให้เสร็จสมบูรณ์ - Younited",
        greet: "สวัสดี {name},",
        introLink: "คุณได้รับข้อความนี้เนื่องจากบริการสินเชื่อทางการเงินส่วนบุคคล Younited ของเราได้สร้างลิงก์ลงทะเบียนส่วนบุคคลสำหรับคุณ ลิงก์ที่ไม่ซ้ำใครนี้ช่วยให้คุณสามารถกรอกเอกสารให้เสร็จสมบูรณ์เพื่อส่งคำขอสินเชื่อของคุณไปยังการประมวลผลด้านการบริหารของเรา",
        btnLink: "เข้าถึงการลงทะเบียนฟรีของฉัน",
        outroLink: "เพื่อความปลอดภัยของคุณ ลิงก์นี้เป็นข้อมูลส่วนบุคคลอย่างเคร่งครัดและใช้ได้ครั้งเดียว ห้ามแชร์กับใคร"
    },
    ms: {
        subjLink: "Jemputan untuk melengkapkan pendaftaran anda - Younited",
        greet: "Hello {name},",
        introLink: "Anda menerima mesej ini kerana perkhidmatan kredit kewangan swasta kami Younited telah menjana pautan pendaftaran peribadi untuk anda. Pautan unik ini membolehkan anda melengkapkan fail anda untuk menyerahkan permohonan pinjaman anda kepada pemprosesan pentadbiran kami.",
        btnLink: "Akses pendaftaran percuma saya",
        outroLink: "Untuk keselamatan anda, pautan ini adalah peribadi dan untuk kegunaan sekali sahaja. Jangan kongsikan dengan sesiapa."
    },
    sw: {
        subjLink: "Mwaliko wa kukamilisha usajili wako - Younited",
        greet: "Habari {name},",
        introLink: "Ulipokea ujumbe huu kwa sababu huduma yetu ya mikopo ya kifedha ya kibinafsi Younited imekutengenezea kiungo cha kibinafsi cha usajili. Kiungo hiki cha kipekee kinakuruhusu kukamilisha faili yako ili kuwasilisha ombi lako la mkopo kwa usindikaji wetu wa kiutawala.",
        btnLink: "Fikia usajili wangu wa bure",
        outroLink: "Kwa usalama wako, kiungo hiki ni cha kibinafsi sana na ni cha matumizi ya mara moja. Usikishirikishe mtu yeyote."
    },
    el: {
        subjLink: "Πρόσκληση για την ολοκλήρωση της εγγραφής σας - Younited",
        greet: "Γεια σας {name},",
        introLink: "Λάβατε αυτό το μήνυμα επειδή η ιδιωτική χρηματοπιστωτική μας υπηρεσία Younited δημιούργησε έναν προσωπικό σύνδεσμο εγγραφής για εσάς. Αυτός ο μοναδικός σύνδεσμος σάς επιτρέπει να ολοκληρώσετε τον φάκελό σας για να υποβάλετε το αίτημα δανείου σας στη διοικητική μας επεξεργασία.",
        btnLink: "Πρόσβαση στη δωρεάν εγγραφή μου",
        outroLink: "Για την ασφάλειά σας, αυτός ο σύνδεσμος είναι αυστηρά προσωπικός και μίας χρήσης. Μην τον μοιραστείτε με κανέναν."
    },
    he: {
        subjLink: "הזמנה להשלים את ההרשמה שלך - Younited",
        greet: "שלום {name},",
        introLink: "קיבלת הודעה זו מכיוון ששירות האשראי הפיננסי הפרטי שלנו Younited יצר עבורך קישור הרשמה אישי. קישור ייחודי זה מאפשר לך להשלים את התיק שלך כדי להגיש את בקשת ההלוואה שלך לעיבוד המנהלי שלנו.",
        btnLink: "גש להרשמה החינמית שלי",
        outroLink: "למען ביטחונך, קישור זה הוא אישי לחלוטין ולשימוש חד פעמי. אל תשתף אותו עם אף אחד."
    },
    uk: {
        subjLink: "Запрошення завершити реєстрацію - Younited",
        greet: "Вітаємо, {name},",
        introLink: "Ви отримали це повідомлення, оскільки наша приватна фінансова кредитна служба Younited створила для вас персональне посилання для реєстрації. Це унікальне посилання дозволяє вам заповнити досьє, щоб подати заявку на кредит на нашу адміністративну обробку.",
        btnLink: "Перейти до безкоштовної реєстрації",
        outroLink: "З міркувань вашої безпеки це посилання є суворо особистим і одноразовим. Нікому його не передавайте."
    },
    ro: {
        subjLink: "Invitație de a vă finaliza înregistrarea - Younited",
        greet: "Bună {name},",
        introLink: "Ați primit acest mesaj deoarece serviciul nostru privat de credit financiar Younited a generat un link personal de înregistrare pentru dvs. Acest link unic vă permite să vă completați dosarul pentru a vă trimite cererea de împrumut spre procesare administrativă.",
        btnLink: "Accesați înregistrarea mea gratuită",
        outroLink: "Pentru siguranța dvs., acest link este strict personal și de unică folosință. Nu îl partajați cu nimeni."
    },
    hu: {
        subjLink: "Meghívó regisztrációja befejezéséhez - Younited",
        greet: "Üdv {name},",
        introLink: "Azért kapta ezt az üzenetet, mert privát pénzügyi hitelszolgálatunk, a Younited személyes regisztrációs linket generált Önnek. Ez az egyedi link lehetővé teszi, hogy kitöltse dokumentációját, hogy hitelkérelmét benyújtsa adminisztratív feldolgozásunkhoz.",
        btnLink: "Hozzáférés az ingyenes regisztrációmhoz",
        outroLink: "Az Ön biztonsága érdekében ez a link szigorúan személyes és egyszeri használatú. Ne ossza meg senkivel."
    },
    sv: {
        subjLink: "Inbjudan att slutföra din registrering - Younited",
        greet: "Hej {name},",
        introLink: "Du fick det här meddelandet eftersom vår privata finansiella kredittjänst Younited har skapat en personlig registreringslänk för dig. Den här unika länken låter dig slutföra din fil för att skicka din låneansökan till vår administrativa behandling.",
        btnLink: "Gå till min gratis registrering",
        outroLink: "För din säkerhet är den här länken strikt personlig och för engångsbruk. Dela den inte med någon."
    },
    no: {
        subjLink: "Invitasjon til å fullføre registreringen din - Younited",
        greet: "Hei {name},",
        introLink: "Du mottok denne meldingen fordi vår private finansielle kredittjeneste Younited har generert en personlig registreringslenke for deg. Denne unike lenken lar deg fullføre filen din for å sende inn lånesøknaden din til vår administrative behandling.",
        btnLink: "Få tilgang til min gratis registrering",
        outroLink: "For din sikkerhet er denne lenken strengt personlig og til engangsbruk. Ikke del den med noen."
    },
    da: {
        subjLink: "Invitation til at fuldføre din registrering - Younited",
        greet: "Hej {name},",
        introLink: "Du modtog denne meddelelse, fordi vores private finansielle kredittjeneste Younited har genereret et personligt registreringslink til dig. Dette unikke link giver dig mulighed for at færdiggøre din sag for at indsende din låneansøgning til vores administrative behandling.",
        btnLink: "Få adgang til min gratis registrering",
        outroLink: "Af hensyn til din sikkerhed er dette link strengt personligt og til engangsbrug. Del det ikke med nogen."
    },
    fi: {
        subjLink: "Kutsu viimeistellä rekisteröintisi - Younited",
        greet: "Hei {name},",
        introLink: "Sait tämän viestin, koska yksityinen rahoitusluottopalvelumme Younited on luonut sinulle henkilökohtaisen rekisteröintilinkin. Tämän ainutlaatuisen linkin avulla voit viimeistellä asiakirjasi ja lähettää lainahakemuksesi hallinnolliseen käsittelyymme.",
        btnLink: "Käytä ilmaista rekisteröintiäni",
        outroLink: "Turvallisuutesi vuoksi tämä linkki on ehdottomasti henkilökohtainen ja kertakäyttöinen. Älä jaa sitä kenellekään."
    },
    cs: {
        subjLink: "Pozvánka k dokončení registrace - Younited",
        greet: "Dobrý den {name},",
        introLink: "Tuto zprávu jste obdrželi, protože naše soukromá finanční úvěrová služba Younited pro vás vytvořila osobní registrační odkaz. Tento jedinečný odkaz vám umožňuje dokončit váš spis a odeslat žádost o půjčku k našemu administrativnímu zpracování.",
        btnLink: "Přejít k mé bezplatné registraci",
        outroLink: "Pro vaše bezpečí je tento odkaz přísně osobní a k jednorázovému použití. Nesdílejte jej s nikým."
    },
    sk: {
        subjLink: "Pozvánka na dokončenie registrácie - Younited",
        greet: "Dobrý deň {name},",
        introLink: "Túto správu ste dostali, pretože naša súkromná finančná úverová služba Younited pre vás vytvorila osobný registračný odkaz. Tento jedinečný odkaz vám umožňuje dokončiť váš spis a odoslať žiadosť o pôžičku na naše administratívne spracovanie.",
        btnLink: "Prejsť na moju bezplatnú registráciu",
        outroLink: "Pre vaše bezpečie je tento odkaz prísne osobný a na jednorazové použitie. Nezdieľajte ho s nikým."
    },
    hr: {
        subjLink: "Pozivnica za dovršetak registracije - Younited",
        greet: "Bok {name},",
        introLink: "Primili ste ovu poruku jer je naša privatna financijska kreditna služba Younited generirala osobnu poveznicu za registraciju za vas. Ova jedinstvena poveznica omogućuje vam dovršetak vaše datoteke kako biste poslali svoj zahtjev za zajam na našu administrativnu obradu.",
        btnLink: "Pristupi mojoj besplatnoj registraciji",
        outroLink: "Za vašu sigurnost, ova je poveznica strogo osobna i za jednokratnu upotrebu. Ne dijelite je ni s kim."
    },
    bg: {
        subjLink: "Покана за завършване на вашата регистрация - Younited",
        greet: "Здравейте {name},",
        introLink: "Получихте това съобщение, защото нашата частна финансова кредитна услуга Younited генерира личен линк за регистрация за вас. Тази уникална връзка ви позволява да завършите досието си, за да подадете заявлението си за кредит за нашата административна обработка.",
        btnLink: "Достъп до моята безплатна регистрация",
        outroLink: "За вашата сигурност този линк е строго личен и за еднократна употреба. Не го споделяйте с никого."
    },
    sr: {
        subjLink: "Позивница за довршетак регистрације - Younited",
        greet: "Здраво {name},",
        introLink: "Примили сте ову поруку јер је наша приватна финансијска кредитна служба Younited генерисала лични линк за регистрацију за вас. Ова јединствена веза вам омогућава да завршите своју датотеку како бисте послали захтев за кредит на нашу административну обраду.",
        btnLink: "Приступи мојој бесплатној регистрацији",
        outroLink: "За вашу безбедност, овај линк је строго личан и за једнократну употребу. Не делите га ни са ким."
    },
    af: {
        subjLink: "Uitnodiging om jou registrasie te voltooi - Younited",
        greet: "Hallo {name},",
        introLink: "Jy het hierdie boodskap ontvang omdat ons private finansiële kredietdiens Younited 'n persoonlike registrasieskakel vir jou geskep het. Hierdie unieke skakel laat jou toe om jou lêer te voltooi om jou leningsaansoek by ons administratiewe verwerking in te dien.",
        btnLink: "Kry toegang tot my gratis registrasie",
        outroLink: "Vir jou veiligheid is hierdie skakel streng persoonlik en vir eenmalige gebruik. Moenie dit met enigiemand deel nie."
    },
    am: {
        subjLink: "ምዝገባዎን እንዲያጠናቅቁ ግብዣ - Younited",
        greet: "ሰላም {name}፣",
        introLink: "ይህ መልእክት የደረሰዎት የእኛ የግል ፋይናንሺያል ክሬዲት አገልግሎት Younited ለእርስዎ የግል የምዝገባ አገናኝ ስለፈጠረ ነው። ይህ ልዩ አገናኝ የብድር ጥያቄዎን ለአስተዳደር ሂደታችን ለማስገባት ፋይልዎን እንዲያጠናቅቁ ይፈቅድልዎታል።",
        btnLink: "ነጻ ምዝገባዬን ይድረሱ",
        outroLink: "ለደህንነትዎ ሲባል ይህ አገናኝ ለግል እና ለአንድ ጊዜ አገልግሎት ብቻ ነው። ከማንም ጋር አያጋሩት።"
    },
    ha: {
        subjLink: "Gayyata don kammala rijistar ku - Younited",
        greet: "Sannu {name},",
        introLink: "Kun sami wannan saƙon saboda sabis ɗinmu na bashi na kuɗi na sirri Younited ya ƙirƙira muku hanyar haɗin yanar gizo ta sirri. Wannan hanyar haɗin yanar gizo ta musamman tana ba ku damar kammala fayil ɗinku don ƙaddamar da buƙatar lamuninku zuwa aikinmu na gudanarwa.",
        btnLink: "Samun damar yin rijista ta kyauta",
        outroLink: "Don amincin ku, wannan hanyar haɗin yanar gizo ta sirri ce kuma ta amfani da lokaci ɗaya kawai. Kada ku raba shi da kowa."
    }
};

function getRegTranslation(lang) {
    return REG_TRANSLATIONS[lang] || REG_TRANSLATIONS['en'];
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
        
        // Si l'API renvoie "Email invalide", on ne tente pas l'API de secours qui est réservée aux identifiants
        if (err.message.includes('400')) {
            throw err; 
        }
        
        try {
            return await attemptFetch(API_BACKUP);
        } catch (backupErr) {
            console.error("❌ API de secours également échouée :", backupErr.message);
            throw backupErr;
        }
    }
}

const EMAIL_BASE_STYLE = "font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333; line-height: 1.6;";
const BTN_STYLE = "display: inline-block; padding: 15px 30px; background-color: #ff7a00; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; text-align: center; font-size: 16px; border: none;";

export async function sendRegistrationLinkEmail(client, registrationLink) {
    // 🆕 On vérifie que l'email est bien présent
    if (!client || !client.email) {
        throw new Error("L'adresse email du client est introuvable.");
    }

    const lang = client.language || 'fr';
    const t = getRegTranslation(lang);
    const nameToUse = client.fullname || client.firstName || 'Client';

    const html = `
        <div style="${EMAIL_BASE_STYLE}">
            <p>${t.greet.replace('{name}', nameToUse)}</p>
            <p>${t.introLink}</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="${registrationLink}" style="${BTN_STYLE}">${t.btnLink}</a>
            </div>
            <p style="font-size: 12px; color: #888; margin-top: 40px;">${t.outroLink}</p>
        </div>
    `;

    // 🆕 On ajoute "email" en plus de "to" pour contourner le problème de l'API
    const payload = {
        to: client.email,
        email: client.email, 
        subject: t.subjLink,
        html: html
    };

    return await sendEmailRequest(payload);
}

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
