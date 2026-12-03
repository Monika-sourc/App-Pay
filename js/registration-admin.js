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
let editingLinkToken = null;

// --- LISTE COMPLÈTE DES PAYS ---
const COUNTRY_LIST = [
    { name: "Afghanistan", flag: "🇦🇫" }, { name: "Afrique du Sud", flag: "🇿🇦" },
    { name: "Albanie", flag: "🇦🇱" }, { name: "Algérie", flag: "🇩🇿" },
    { name: "Allemagne", flag: "🇩🇪" }, { name: "Andorre", flag: "🇦🇩" },
    { name: "Angola", flag: "🇦🇴" }, { name: "Arabie Saoudite", flag: "🇸🇦" },
    { name: "Argentine", flag: "🇦🇷" }, { name: "Arménie", flag: "🇦🇲" },
    { name: "Australie", flag: "🇦🇺" }, { name: "Autriche", flag: "🇦🇹" },
    { name: "Azerbaïdjan", flag: "🇦🇿" }, { name: "Bahamas", flag: "🇧🇸" },
    { name: "Bahreïn", flag: "🇧🇭" }, { name: "Bangladesh", flag: "🇧🇩" },
    { name: "Barbade", flag: "🇧🇧" }, { name: "Belgique", flag: "🇧🇪" },
    { name: "Belize", flag: "🇧🇿" }, { name: "Bénin", flag: "🇧🇯" },
    { name: "Bhoutan", flag: "🇧🇹" }, { name: "Biélorussie", flag: "🇧🇾" },
    { name: "Birmanie", flag: "🇲🇲" }, { name: "Bolivie", flag: "🇧🇴" },
    { name: "Bosnie-Herzégovine", flag: "🇧🇦" }, { name: "Botswana", flag: "🇧🇼" },
    { name: "Brésil", flag: "🇧🇷" }, { name: "Brunei", flag: "🇧🇳" },
    { name: "Bulgarie", flag: "🇧🇬" }, { name: "Burkina Faso", flag: "🇧🇫" },
    { name: "Burundi", flag: "🇧🇮" }, { name: "Cambodge", flag: "🇰🇭" },
    { name: "Cameroun", flag: "🇨🇲" }, { name: "Canada", flag: "🇨🇦" },
    { name: "Cap-Vert", flag: "🇨🇻" }, { name: "Chili", flag: "🇨🇱" },
    { name: "Chine", flag: "🇨🇳" }, { name: "Chypre", flag: "🇨🇾" },
    { name: "Colombie", flag: "🇨🇴" }, { name: "Comores", flag: "🇰🇲" },
    { name: "Congo", flag: "🇨🇬" }, { name: "Corée du Sud", flag: "🇰🇷" },
    { name: "Costa Rica", flag: "🇨🇷" }, { name: "Côte d'Ivoire", flag: "🇨🇮" },
    { name: "Croatie", flag: "🇭🇷" }, { name: "Cuba", flag: "🇨🇺" },
    { name: "Danemark", flag: "🇩🇰" }, { name: "Djibouti", flag: "🇩🇯" },
    { name: "Égypte", flag: "🇪🇬" }, { name: "Émirats Arabes Unis", flag: "🇦🇪" },
    { name: "Équateur", flag: "🇪🇨" }, { name: "Espagne", flag: "🇪🇸" },
    { name: "Estonie", flag: "🇪🇪" }, { name: "États-Unis", flag: "🇺🇸" },
    { name: "Éthiopie", flag: "🇪🇹" }, { name: "Finlande", flag: "🇫🇮" },
    { name: "France", flag: "🇫🇷" }, { name: "Gabon", flag: "🇬🇦" },
    { name: "Gambie", flag: "🇬🇲" }, { name: "Géorgie", flag: "🇬🇪" },
    { name: "Ghana", flag: "🇬🇭" }, { name: "Grèce", flag: "🇬🇷" },
    { name: "Guatemala", flag: "🇬🇹" }, { name: "Guinée", flag: "🇬🇳" },
    { name: "Guinée-Bissau", flag: "🇬🇼" }, { name: "Guyana", flag: "🇬🇾" },
    { name: "Haïti", flag: "🇭🇹" }, { name: "Honduras", flag: "🇭🇳" },
    { name: "Hongrie", flag: "🇭🇺" }, { name: "Inde", flag: "🇮🇳" },
    { name: "Indonésie", flag: "🇮🇩" }, { name: "Irak", flag: "🇮🇶" },
    { name: "Iran", flag: "🇮🇷" }, { name: "Irlande", flag: "🇮🇪" },
    { name: "Islande", flag: "🇮🇸" }, { name: "Israël", flag: "🇮🇱" },
    { name: "Italie", flag: "🇮🇹" }, { name: "Jamaïque", flag: "🇯🇲" },
    { name: "Japon", flag: "🇯🇵" }, { name: "Jordanie", flag: "🇯🇴" },
    { name: "Kazakhstan", flag: "🇰🇿" }, { name: "Kenya", flag: "🇰🇪" },
    { name: "Koweït", flag: "🇰🇼" }, { name: "Laos", flag: "🇱🇦" },
    { name: "Lesotho", flag: "🇱🇸" }, { name: "Lettonie", flag: "🇱🇻" },
    { name: "Liban", flag: "🇱🇧" }, { name: "Libéria", flag: "🇱🇷" },
    { name: "Libye", flag: "🇱🇾" }, { name: "Liechtenstein", flag: "🇱🇮" },
    { name: "Lituanie", flag: "🇱🇹" }, { name: "Luxembourg", flag: "🇱🇺" },
    { name: "Macédoine du Nord", flag: "🇲🇰" }, { name: "Madagascar", flag: "🇲🇬" },
    { name: "Malaisie", flag: "🇲🇾" }, { name: "Malawi", flag: "🇲🇼" },
    { name: "Mali", flag: "🇲🇱" }, { name: "Malte", flag: "🇲🇹" },
    { name: "Maroc", flag: "🇲🇦" }, { name: "Maurice", flag: "🇲🇺" },
    { name: "Mauritanie", flag: "🇲🇷" }, { name: "Mexique", flag: "🇲🇽" },
    { name: "Moldavie", flag: "🇲🇩" }, { name: "Monaco", flag: "🇲🇨" },
    { name: "Mongolie", flag: "🇲🇳" }, { name: "Monténégro", flag: "🇲🇪" },
    { name: "Mozambique", flag: "🇲🇿" }, { name: "Namibie", flag: "🇳🇦" },
    { name: "Népal", flag: "🇳🇵" }, { name: "Nicaragua", flag: "🇳🇮" },
    { name: "Niger", flag: "🇳🇪" }, { name: "Nigéria", flag: "🇳🇬" },
    { name: "Norvège", flag: "🇳🇴" }, { name: "Nouvelle-Zélande", flag: "🇳🇿" },
    { name: "Oman", flag: "🇴🇲" }, { name: "Ouganda", flag: "🇺🇬" },
    { name: "Ouzbékistan", flag: "🇺🇿" }, { name: "Pakistan", flag: "🇵🇰" },
    { name: "Palestine", flag: "🇵🇸" }, { name: "Panama", flag: "🇵🇦" },
    { name: "Paraguay", flag: "🇵🇾" }, { name: "Pays-Bas", flag: "🇳🇱" },
    { name: "Pérou", flag: "🇵🇪" }, { name: "Philippines", flag: "🇵🇭" },
    { name: "Pologne", flag: "🇵🇱" }, { name: "Portugal", flag: "🇵🇹" },
    { name: "Qatar", flag: "🇶🇦" }, { name: "République Démocratique du Congo", flag: "🇨🇩" },
    { name: "République Dominicaine", flag: "🇩🇴" }, { name: "République Tchèque", flag: "🇨🇿" },
    { name: "Roumanie", flag: "🇷🇴" }, { name: "Royaume-Uni", flag: "🇬🇧" },
    { name: "Russie", flag: "🇷🇺" }, { name: "Rwanda", flag: "🇷🇼" },
    { name: "Sénégal", flag: "🇸🇳" }, { name: "Serbie", flag: "🇷🇸" },
    { name: "Seychelles", flag: "🇸🇨" }, { name: "Sierra Leone", flag: "🇸🇱" },
    { name: "Singapour", flag: "🇸🇬" }, { name: "Slovaquie", flag: "🇸🇰" },
    { name: "Slovénie", flag: "🇸🇮" }, { name: "Somalie", flag: "🇸🇴" },
    { name: "Soudan", flag: "🇸🇩" }, { name: "Sri Lanka", flag: "🇱🇰" },
    { name: "Suède", flag: "🇸🇪" }, { name: "Suisse", flag: "🇨🇭" },
    { name: "Suriname", flag: "🇸🇷" }, { name: "Syrie", flag: "🇸🇾" },
    { name: "Tanzanie", flag: "🇹🇿" }, { name: "Tchad", flag: "🇹🇩" },
    { name: "Thaïlande", flag: "🇹🇭" }, { name: "Togo", flag: "🇹🇬" },
    { name: "Tunisie", flag: "🇹🇳" }, { name: "Turquie", flag: "🇹🇷" },
    { name: "Ukraine", flag: "🇺🇦" }, { name: "Uruguay", flag: "🇺🇾" },
    { name: "Venezuela", flag: "🇻🇪" }, { name: "Vietnam", flag: "🇻🇳" },
    { name: "Yémen", flag: "🇾🇪" }, { name: "Zambie", flag: "🇿🇲" },
    { name: "Zimbabwe", flag: "🇿🇼" }
];

const CURRENCY_LIST = [
    { value: "zł", label: "zł - Zloty polonais", group: "🌍 Devises principales" },
    { value: "€", label: "€ - Euro", group: "🌍 Devises principales" },
    { value: "$", label: "$ - Dollar américain", group: "🌍 Devises principales" },
    { value: "£", label: "£ - Livre sterling", group: "🌍 Devises principales" },
    { value: "CHF", label: "CHF - Franc suisse", group: "🌍 Devises principales" },
    { value: "¥", label: "¥ - Yen japonais", group: "🌍 Devises principales" },
    { value: "¥ CNY", label: "¥ - Yuan chinois (CNY)", group: "🌍 Devises principales" },
    { value: "CAD", label: "CAD - Dollar canadien", group: "🌍 Devises principales" },
    { value: "AUD", label: "AUD - Dollar australien", group: "🌍 Devises principales" },
    { value: "NZD", label: "NZD - Dollar néo-zélandais", group: "🌍 Devises principales" },
    { value: "RUB", label: "₽ - Rouble russe (RUB)", group: "🇪🇺 Europe" },
    { value: "UAH", label: "₴ - Hryvnia ukrainienne (UAH)", group: "🇪🇺 Europe" },
    { value: "BYN", label: "Br - Rouble biélorusse (BYN)", group: "🇪🇺 Europe" },
    { value: "TRY", label: "₺ - Livre turque (TRY)", group: "🇪🇺 Europe" },
    { value: "SEK", label: "kr - Couronne suédoise (SEK)", group: "🇪🇺 Europe" },
    { value: "NOK", label: "kr - Couronne norvégienne (NOK)", group: "🇪🇺 Europe" },
    { value: "DKK", label: "kr - Couronne danoise (DKK)", group: "🇪🇺 Europe" },
    { value: "ISK", label: "kr - Couronne islandaise (ISK)", group: "🇪🇺 Europe" },
    { value: "CZK", label: "Kč - Couronne tchèque (CZK)", group: "🇪🇺 Europe" },
    { value: "HUF", label: "Ft - Forint hongrois (HUF)", group: "🇪🇺 Europe" },
    { value: "RON", label: "lei - Leu roumain (RON)", group: "🇪🇺 Europe" },
    { value: "BGN", label: "лв - Lev bulgare (BGN)", group: "🇪🇺 Europe" },
    { value: "RSD", label: "дин - Dinar serbe (RSD)", group: "🇪🇺 Europe" },
    { value: "BAM", label: "KM - Mark convertible (BAM)", group: "🇪🇺 Europe" },
    { value: "MKD", label: "ден - Denar macédonien (MKD)", group: "🇪🇺 Europe" },
    { value: "ALL", label: "L - Lek albanais (ALL)", group: "🇪🇺 Europe" },
    { value: "MDL", label: "L - Leu moldave (MDL)", group: "🇪🇺 Europe" },
    { value: "GEL", label: "₾ - Lari géorgien (GEL)", group: "🇪🇺 Europe" },
    { value: "AMD", label: "֏ - Dram arménien (AMD)", group: "🇪🇺 Europe" },
    { value: "AZN", label: "₼ - Manat azerbaïdjanais (AZN)", group: "🇪🇺 Europe" },
    { value: "MXN", label: "$ - Peso mexicain (MXN)", group: "🌎 Amérique" },
    { value: "BRL", label: "R$ - Réal brésilien (BRL)", group: "🌎 Amérique" },
    { value: "ARS", label: "$ - Peso argentin (ARS)", group: "🌎 Amérique" },
    { value: "CLP", label: "$ - Peso chilien (CLP)", group: "🌎 Amérique" },
    { value: "COP", label: "$ - Peso colombien (COP)", group: "🌎 Amérique" },
    { value: "PEN", label: "S/ - Sol péruvien (PEN)", group: "🌎 Amérique" },
    { value: "BOB", label: "Bs. - Boliviano (BOB)", group: "🌎 Amérique" },
    { value: "PYG", label: "₲ - Guaraní paraguayen (PYG)", group: "🌎 Amérique" },
    { value: "UYU", label: "$U - Peso uruguayen (UYU)", group: "🌎 Amérique" },
    { value: "VES", label: "Bs. - Bolívar vénézuélien (VES)", group: "🌎 Amérique" },
    { value: "CRC", label: "₡ - Colón costaricien (CRC)", group: "🌎 Amérique" },
    { value: "GTQ", label: "Q - Quetzal guatémaltèque (GTQ)", group: "🌎 Amérique" },
    { value: "HNL", label: "L - Lempira hondurien (HNL)", group: "🌎 Amérique" },
    { value: "NIO", label: "C$ - Córdoba nicaraguayen (NIO)", group: "🌎 Amérique" },
    { value: "PAB", label: "B/. - Balboa panaméen (PAB)", group: "🌎 Amérique" },
    { value: "DOP", label: "RD$ - Peso dominicain (DOP)", group: "🌎 Amérique" },
    { value: "CUP", label: "$ - Peso cubain (CUP)", group: "🌎 Amérique" },
    { value: "HTG", label: "G - Gourde haïtienne (HTG)", group: "🌎 Amérique" },
    { value: "JMD", label: "J$ - Dollar jamaïcain (JMD)", group: "🌎 Amérique" },
    { value: "TTD", label: "TT$ - Dollar trinidadien (TTD)", group: "🌎 Amérique" },
    { value: "BBD", label: "Bds$ - Dollar barbadien (BBD)", group: "🌎 Amérique" },
    { value: "BSD", label: "B$ - Dollar bahaméen (BSD)", group: "🌎 Amérique" },
    { value: "BZD", label: "BZ$ - Dollar bélizien (BZD)", group: "🌎 Amérique" },
    { value: "XCD", label: "EC$ - Dollar des Caraïbes orientales (XCD)", group: "🌎 Amérique" },
    { value: "SRD", label: "$ - Dollar surinamais (SRD)", group: "🌎 Amérique" },
    { value: "GYD", label: "G$ - Dollar guyanien (GYD)", group: "🌎 Amérique" },
    { value: "INR", label: "₹ - Roupie indienne (INR)", group: "🌏 Asie" },
    { value: "PKR", label: "₨ - Roupie pakistanaise (PKR)", group: "🌏 Asie" },
    { value: "BDT", label: "৳ - Taka bangladais (BDT)", group: "🌏 Asie" },
    { value: "LKR", label: "රු - Roupie srilankaise (LKR)", group: "🌏 Asie" },
    { value: "NPR", label: "रू - Roupie népalaise (NPR)", group: "🌏 Asie" },
    { value: "BTN", label: "Nu. - Ngultrum bhoutanais (BTN)", group: "🌏 Asie" },
    { value: "MMK", label: "K - Kyat birman (MMK)", group: "🌏 Asie" },
    { value: "THB", label: "฿ - Baht thaïlandais (THB)", group: "🌏 Asie" },
    { value: "VND", label: "₫ - Dong vietnamien (VND)", group: "🌏 Asie" },
    { value: "PHP", label: "₱ - Peso philippin (PHP)", group: "🌏 Asie" },
    { value: "IDR", label: "Rp - Roupie indonésienne (IDR)", group: "🌏 Asie" },
    { value: "MYR", label: "RM - Ringgit malaisien (MYR)", group: "🌏 Asie" },
    { value: "SGD", label: "S$ - Dollar singapourien (SGD)", group: "🌏 Asie" },
    { value: "HKD", label: "HK$ - Dollar de Hong Kong (HKD)", group: "🌏 Asie" },
    { value: "TWD", label: "NT$ - Nouveau dollar taïwanais (TWD)", group: "🌏 Asie" },
    { value: "MOP", label: "MOP$ - Pataca macanaise (MOP)", group: "🌏 Asie" },
    { value: "KRW", label: "₩ - Won sud-coréen (KRW)", group: "🌏 Asie" },
    { value: "KHR", label: "៛ - Riel cambodgien (KHR)", group: "🌏 Asie" },
    { value: "LAK", label: "₭ - Kip laotien (LAK)", group: "🌏 Asie" },
    { value: "BND", label: "B$ - Dollar brunéien (BND)", group: "🌏 Asie" },
    { value: "MVR", label: "Rf - Rufiyaa maldivienne (MVR)", group: "🌏 Asie" },
    { value: "MNT", label: "₮ - Tugrik mongol (MNT)", group: "🌏 Asie" },
    { value: "KZT", label: "₸ - Tenge kazakh (KZT)", group: "🌏 Asie" },
    { value: "UZS", label: "soʻm - Sum ouzbek (UZS)", group: "🌏 Asie" },
    { value: "SAR", label: "﷼ - Riyal saoudien (SAR)", group: "🕌 Moyen-Orient" },
    { value: "AED", label: "د.إ - Dirham des Émirats (AED)", group: "🕌 Moyen-Orient" },
    { value: "QAR", label: "ر.ق - Riyal qatari (QAR)", group: "🕌 Moyen-Orient" },
    { value: "KWD", label: "د.ك - Dinar koweïtien (KWD)", group: "🕌 Moyen-Orient" },
    { value: "BHD", label: "د.ب - Dinar bahreïni (BHD)", group: "🕌 Moyen-Orient" },
    { value: "OMR", label: "ر.ع. - Rial omanais (OMR)", group: "🕌 Moyen-Orient" },
    { value: "JOD", label: "د.أ - Dinar jordanien (JOD)", group: "🕌 Moyen-Orient" },
    { value: "LBP", label: "ل.ل - Livre libanaise (LBP)", group: "🕌 Moyen-Orient" },
    { value: "ILS", label: "₪ - Shekel israélien (ILS)", group: "🕌 Moyen-Orient" },
    { value: "IQD", label: "ع.د - Dinar irakien (IQD)", group: "🕌 Moyen-Orient" },
    { value: "SYP", label: "£S - Livre syrienne (SYP)", group: "🕌 Moyen-Orient" },
    { value: "YER", label: "﷼ - Rial yéménite (YER)", group: "🕌 Moyen-Orient" },
    { value: "IRR", label: "﷼ - Rial iranien (IRR)", group: "🕌 Moyen-Orient" },
    { value: "AFN", label: "؋ - Afghani afghan (AFN)", group: "🕌 Moyen-Orient" },
    { value: "NGN", label: "₦ - Naira nigérian (NGN)", group: "🌍 Afrique" },
    { value: "GHS", label: "₵ - Cedi ghanéen (GHS)", group: "🌍 Afrique" },
    { value: "KES", label: "KSh - Shilling kényan (KES)", group: "🌍 Afrique" },
    { value: "ZAR", label: "R - Rand sud-africain (ZAR)", group: "🌍 Afrique" },
    { value: "MAD", label: "د.م. - Dirham marocain (MAD)", group: "🌍 Afrique" },
    { value: "DZD", label: "د.ج - Dinar algérien (DZD)", group: "🌍 Afrique" },
    { value: "TND", label: "د.ت - Dinar tunisien (TND)", group: "🌍 Afrique" },
    { value: "EGP", label: "E£ - Livre égyptienne (EGP)", group: "🌍 Afrique" },
    { value: "FCFA", label: "FCFA - Franc CFA (XOF/XAF)", group: "🌍 Afrique" },
    { value: "ETB", label: "Br - Birr éthiopien (ETB)", group: "🌍 Afrique" },
    { value: "UGX", label: "USh - Shilling ougandais (UGX)", group: "🌍 Afrique" },
    { value: "TZS", label: "TSh - Shilling tanzanien (TZS)", group: "🌍 Afrique" },
    { value: "RWF", label: "FRw - Franc rwandais (RWF)", group: "🌍 Afrique" },
    { value: "BIF", label: "FBu - Franc burundais (BIF)", group: "🌍 Afrique" },
    { value: "CDF", label: "FC - Franc congolais (CDF)", group: "🌍 Afrique" },
    { value: "AOA", label: "Kz - Kwanza angolais (AOA)", group: "🌍 Afrique" },
    { value: "MZN", label: "MT - Metical mozambicain (MZN)", group: "🌍 Afrique" },
    { value: "ZMW", label: "ZK - Kwacha zambien (ZMW)", group: "🌍 Afrique" },
    { value: "ZWL", label: "Z$ - Dollar zimbabwéen (ZWL)", group: "🌍 Afrique" },
    { value: "BWP", label: "P - Pula botswanais (BWP)", group: "🌍 Afrique" },
    { value: "NAD", label: "N$ - Dollar namibien (NAD)", group: "🌍 Afrique" },
    { value: "SZL", label: "E - Lilangeni swazi (SZL)", group: "🌍 Afrique" },
    { value: "LSL", label: "L - Loti lesothan (LSL)", group: "🌍 Afrique" },
    { value: "MWK", label: "MK - Kwacha malawite (MWK)", group: "🌍 Afrique" },
    { value: "MGA", label: "Ar - Ariary malgache (MGA)", group: "🌍 Afrique" },
    { value: "MUR", label: "₨ - Roupie mauricienne (MUR)", group: "🌍 Afrique" },
    { value: "SCR", label: "₨ - Roupie seychelloise (SCR)", group: "🌍 Afrique" },
    { value: "KMF", label: "CF - Franc comorien (KMF)", group: "🌍 Afrique" },
    { value: "DJF", label: "Fdj - Franc djiboutien (DJF)", group: "🌍 Afrique" },
    { value: "SOS", label: "Sh - Shilling somalien (SOS)", group: "🌍 Afrique" },
    { value: "SDG", label: "ج.س. - Livre soudanaise (SDG)", group: "🌍 Afrique" },
    { value: "LYD", label: "ل.د - Dinar libyen (LYD)", group: "🌍 Afrique" },
    { value: "MRU", label: "UM - Ouguiya mauritanien (MRU)", group: "🌍 Afrique" },
    { value: "GMD", label: "D - Dalasi gambien (GMD)", group: "🌍 Afrique" },
    { value: "GNF", label: "FG - Franc guinéen (GNF)", group: "🌍 Afrique" },
    { value: "SLE", label: "Le - Leone sierra-léonais (SLE)", group: "🌍 Afrique" },
    { value: "LRD", label: "L$ - Dollar libérien (LRD)", group: "🌍 Afrique" },
    { value: "CVE", label: "$ - Escudo cap-verdien (CVE)", group: "🌍 Afrique" },
    { value: "STN", label: "Db - Dobra santoméen (STN)", group: "🌍 Afrique" },
    { value: "ERN", label: "Nfk - Nakfa érythréen (ERN)", group: "🌍 Afrique" },
    { value: "SSP", label: "£ - Livre sud-soudanaise (SSP)", group: "🌍 Afrique" },
    { value: "FJD", label: "FJ$ - Dollar fidjien (FJD)", group: "🌊 Océanie" },
    { value: "PGK", label: "K - Kina papou-néo-guinéen (PGK)", group: "🌊 Océanie" },
    { value: "WST", label: "WS$ - Tala samoan (WST)", group: "🌊 Océanie" },
    { value: "TOP", label: "T$ - Pa'anga tongien (TOP)", group: "🌊 Océanie" },
    { value: "VUV", label: "VT - Vatu vanuatais (VUV)", group: "🌊 Océanie" },
    { value: "SBD", label: "SI$ - Dollar des Îles Salomon (SBD)", group: "🌊 Océanie" },
    { value: "XPF", label: "₣ - Franc pacifique (XPF)", group: "🌊 Océanie" }
];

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
    const countryPrefixMap = { "Pologne": "PL", "France": "FR", "Allemagne": "DE", "Espagne": "ES", "Italie": "IT", "Royaume-Uni": "GB", "Belgique": "BE", "Suisse": "CH", "Israël": "IL", "États-Unis": "US", "Canada": "CA", "Bénin": "BJ", "Côte d'Ivoire": "CI", "Sénégal": "SN", "Cameroun": "CM", "Togo": "TG", "Maroc": "MA", "Tunisie": "TN", "Algérie": "DZ", "Égypte": "EG", "Nigéria": "NG", "Ghana": "GH", "Afrique du Sud": "ZA", "Kenya": "KE", "Chine": "CN", "Japon": "JP", "Inde": "IN", "Brésil": "BR", "Argentine": "AR", "Mexique": "MX", "Australie": "AU", "Nouvelle-Zélande": "NZ", "Russie": "RU", "Turquie": "TR", "Pays-Bas": "NL", "Portugal": "PT", "Suède": "SE", "Norvège": "NO", "Danemark": "DK", "Finlande": "FI", "Irlande": "IE", "Autriche": "AT", "Grèce": "GR" };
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
// 🆕 FENÊTRE DE CONFIRMATION (MODALE) POUR REMPLACER CONFIRM()
// ============================================================
function showConfirmModal({ title = 'Attention', message = '', confirmText = 'Confirmer', cancelText = 'Annuler', type = 'danger' }) {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirm-modal');
        if (!modal) {
            resolve(confirm(message));
            return;
        }

        const titleEl = document.getElementById('confirm-title');
        const msgEl = document.getElementById('confirm-message');
        const btnOk = document.getElementById('confirm-btn-ok');
        const btnCancel = document.getElementById('confirm-btn-cancel');

        titleEl.textContent = title;
        msgEl.textContent = message;
        btnOk.textContent = confirmText;
        btnCancel.textContent = cancelText;

        const newBtnOk = btnOk.cloneNode(true);
        const newBtnCancel = btnCancel.cloneNode(true);
        btnOk.parentNode.replaceChild(newBtnOk, btnOk);
        btnCancel.parentNode.replaceChild(newBtnCancel, btnCancel);

        if (type === 'danger') newBtnOk.style.backgroundColor = '#e02424';
        else newBtnOk.style.backgroundColor = 'var(--primary-color, #ff7a00)';

        const close = (result) => { modal.classList.remove('show'); resolve(result); };
        newBtnOk.addEventListener('click', () => close(true));
        newBtnCancel.addEventListener('click', () => close(false));
        modal.classList.add('show');
    });
}

// Fonction pour générer les options du select Devise
function buildCurrencyOptionsHTML(selectedCurrency) {
    const groups = {};
    CURRENCY_LIST.forEach(c => {
        const g = c.group || 'Autres';
        if (!groups[g]) groups[g] = [];
        groups[g].push(c);
    });

    return Object.entries(groups).map(([groupName, currencies]) => {
        const options = currencies.map(c =>
            `<option value="${c.value}" ${selectedCurrency === c.value ? 'selected' : ''}>${c.label}</option>`
        ).join('');
        return `<optgroup label="${groupName}">${options}</optgroup>`;
    }).join('');
}

// ============================================================
// INJECTION DE L'INTERFACE DANS L'ADMINISTRATION
// ============================================================
function injectAdminUI() {
    const container = document.querySelector('.admin-container');
    if (!container) return;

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
                                ${COUNTRY_LIST.map(c => `<option value="${c.name}" data-flag="${c.flag}">${c.flag} ${c.name}</option>`).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Devise</label>
                            <select id="l-currency" required>
                                <option value="">-- Sélectionner --</option>
                                ${buildCurrencyOptionsHTML('')}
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
    
    // 🆕 FONCTIONS POUR GERER L'AFFICHAGE
    const openRegInterface = () => {
        const otherSections = container.querySelectorAll(':scope > .form-section, :scope > .clients-section');
        otherSections.forEach(s => s.style.display = 'none');
        regCard.style.display = 'none';
        regInterface.style.display = 'block';
    };

    const closeRegInterface = () => {
        const otherSections = container.querySelectorAll(':scope > .form-section, :scope > .clients-section');
        otherSections.forEach(s => s.style.display = '');
        regCard.style.display = 'block';
        regInterface.style.display = 'none';
        resetForm();
    };

    // 🆕 GESTION DE L'HISTORIQUE DU NAVIGATEUR (BOUTON RETOUR DU TÉLÉPHONE)
    regCard.addEventListener('click', () => {
        history.pushState({ view: 'registration' }, '', '#registration');
        openRegInterface();
    });

    document.getElementById('btn-back-to-admin').addEventListener('click', () => {
        history.back(); // Déclenche l'événement popstate
    });

    window.addEventListener('popstate', (e) => {
        if (e.state && e.state.view === 'registration') {
            openRegInterface();
        } else {
            closeRegInterface();
        }
    });

    document.getElementById('l-country').addEventListener('change', (e) => {
        const country = e.target.value;
        const bankSelect = document.getElementById('l-bank');
        bankSelect.innerHTML = '<option value="">-- Sélectionner --</option>';
        
        if (BANKS_BY_COUNTRY[country]) {
            BANKS_BY_COUNTRY[country].forEach(bank => {
                bankSelect.innerHTML += `<option value="${bank.domain}" data-name="${bank.name}">${bank.name}</option>`;
            });
        } else {
            bankSelect.innerHTML += `<option value="international-bank" data-name="Banque Internationale">Banque Internationale</option>`;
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

        const countryOption = document.querySelector(`#l-country option[value="${country}"]`);
        const countryFlag = countryOption ? countryOption.dataset.flag : '';

        const linkData = {
            fullname: String(fullname),
            email: String(email),
            country: String(country),
            countryFlag: String(countryFlag),
            currency: String(currency),
            language: String(language),
            pin: String(pin),
            activationCode: String(activationCode),
            bankName: String(bankName || ''),
            bankDomain: String(bankDomain),
            bankLogo: String(bankLogo),
        };

        if (editingLinkToken) {
            await updateDoc(doc(db, 'registration_links', editingLinkToken), linkData);
            showToast("Lien modifié avec succès !", 'success');
            resetForm();
        } else {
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
            document.getElementById('l-bank').innerHTML = '<option value="">-- Sélectionner --</option>';
            if (BANKS_BY_COUNTRY['France']) {
                BANKS_BY_COUNTRY['France'].forEach(b => document.getElementById('l-bank').innerHTML += `<option value="${b.domain}" data-name="${b.name}">${b.name}</option>`);
            }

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

window.handleEditLink = function(token) {
    const link = allLinks.find(l => l.token === token);
    if (!link || link.status !== 'pending') return;

    editingLinkToken = token;

    document.getElementById('l-fullname').value = link.fullname || '';
    document.getElementById('l-email').value = link.email || '';
    
    const countrySelect = document.getElementById('l-country');
    countrySelect.value = link.country || '';
    
    const bankSelect = document.getElementById('l-bank');
    bankSelect.innerHTML = '<option value="">-- Sélectionner --</option>';
    if (BANKS_BY_COUNTRY[link.country]) {
        BANKS_BY_COUNTRY[link.country].forEach(bank => {
            bankSelect.innerHTML += `<option value="${bank.domain}" data-name="${bank.name}">${bank.name}</option>`;
        });
    } else {
        bankSelect.innerHTML += `<option value="international-bank" data-name="Banque Internationale">Banque Internationale</option>`;
    }
    
    document.getElementById('l-currency').value = link.currency || 'zł';
    document.getElementById('l-language').value = link.language || '';
    document.getElementById('l-pin').value = link.pin || '';
    document.getElementById('l-activation').value = link.activationCode || '';
    bankSelect.value = link.bankDomain || '';

    document.getElementById('create-link-title').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Modifier le lien de ${link.fullname}`;
    document.getElementById('btn-submit-link').innerHTML = 'Enregistrer les modifications';
    document.getElementById('btn-cancel-edit').style.display = 'inline-block';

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
                        <div style="font-size: 13px; color: #666; margin-top: 4px;">Pays : ${link.countryFlag || ''} ${link.country} | Devise : ${link.currency}</div>
                        <div style="font-size: 12px; color: #888; margin-top: 4px;">Créé le : ${new Date(link.createdAt).toLocaleDateString()}</div>
                        <div style="margin-top: 8px; display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; color: white; background-color: ${badgeColor};">${badgeText}</div>
                        ${link.status === 'registered' && link.clientDetails ? `<div style="margin-top: 8px; font-size: 13px; color: #444; background: #f8f9fa; padding: 8px; border-radius: 6px;">
                            <strong>Détails de l'inscription :</strong><br>
                            <span style="display:block; margin-top:4px;">Date de naissance : <strong>${link.clientDetails.dateOfBirth || '--'}</strong></span>
                            <span style="display:block;">Montant demandé : <strong>${link.clientDetails.requestedAmount || 0} ${link.currency}</strong></span>
                            <span style="display:block;">Raison : <strong>${link.clientDetails.reason || '--'}</strong></span>
                            <span style="display:block;">Consentement : <strong>${link.clientDetails.consentGiven ? 'Oui' : 'Non'}</strong></span>
                        </div>` : ''}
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
        showToast(`Erreur d'envoi : ${err.message || 'inconnue'}`, 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Envoyer'; }
    }
};

window.handleDeleteLink = async function(token) {
    const isConfirmed = await showConfirmModal({
        title: 'Supprimer le lien',
        message: 'Voulez-vous vraiment supprimer ce lien ? Il ne fonctionnera plus jamais.',
        confirmText: 'Supprimer',
        cancelText: 'Annuler',
        type: 'danger'
    });

    if (!isConfirmed) return;

    try {
        await deleteDoc(doc(db, 'registration_links', token));
        showToast("Lien supprimé.", 'info');
    } catch (err) {
        console.error(err);
        showToast("Erreur lors de la suppression.", 'error');
    }
};

window.handleValidateLink = async function(token) {
    const link = allLinks.find(l => l.token === token);
    if (!link || link.status !== 'registered') return;

    const isConfirmed = await showConfirmModal({
        title: 'Valider l\'inscription',
        message: 'Valider cette inscription ? Le compte client sera créé et les identifiants seront envoyés.',
        confirmText: 'Valider',
        cancelText: 'Annuler',
        type: 'primary'
    });

    if (!isConfirmed) return;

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
            countryFlag: link.countryFlag || '',
            address: link.clientDetails.address,
            email: link.email,
            phone: link.clientDetails.phone,
            dateOfBirth: link.clientDetails.dateOfBirth || '',
            requestedAmount: link.clientDetails.requestedAmount || 0,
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
        // 🆕 On pousse un état initial pour empêcher le retour de quitter l'admin immédiatement
        history.replaceState({ view: 'admin' }, '', window.location.href);
        
        setTimeout(() => {
            injectAdminUI();
            loadLinks();
        }, 1000);
    } else {
        currentAdmin = null;
        if (unsubLinksListener) unsubLinksListener();
    }
});
