// Anno Villas — taxi request endpoint (Vercel Node function)
// POST /api/taxi  → emails our staff (Reply-To: guest) and sends the guest an automatic confirmation.
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   SMTP_USER   Google Workspace mailbox that sends the mails, e.g. cs@annovillas.com
//   SMTP_PASS   16-character Google "app password" for that mailbox (never commit it)
//   TAXI_TO     (optional) where staff requests go; comma-separated; default = cs, support, info @annovillas.com
//   SMTP_FROM   (optional) display sender; default = "Anno Villas <SMTP_USER>"
//   SUPABASE_URL          (optional) e.g. https://hoznnwhmoahtcmeafezj.supabase.co — also log each request
//   SUPABASE_SERVICE_KEY  (optional) service_role / secret key → row in extra_orders (admin "Extra Orders" tab)
//   — or, instead of SMTP (no app password needed) —
//   MAIL_WEBHOOK  URL of the Google Apps Script web app (see apps-script/TaxiMailer.gs)
//   MAIL_SECRET   the same secret string written in that script

const nodemailer = require("nodemailer");

const PLACES = {
  "premier-villa-a": { en: "Sankando Premier Villa A", ja: "山間堂 Premier Villa A", addr: "山梨県南都留郡富士河口湖町船津1644-1" },
  "premier-villa-b": { en: "Sankando Premier Villa B", ja: "山間堂 Premier Villa B", addr: "山梨県南都留郡富士河口湖町船津1644-1" },
  "terrace-villa-c": { en: "Sankando Terrace Villa C", ja: "山間堂 Terrace Villa C", addr: "山梨県南都留郡富士河口湖町船津1644-1" },
  "panorama-villa":  { en: "Sankando Panorama Villa", ja: "山間堂 Panorama Villa（望山閣）", addr: "山梨県南都留郡富士河口湖町船津1644-1" },
  "grand-villa":     { en: "Sankando Grand Villa", ja: "山間堂 Grand Villa", addr: "山梨県南都留郡富士河口湖町船津1644-1" },
  "villa-stello":    { en: "Sankando New Phase Villa Stello", ja: "Sankando New Phase Villa Stello（星澄）", addr: "" },
  "villa-morlla":    { en: "Sankando New Phase Villa Morlla", ja: "Sankando New Phase Villa Morlla", addr: "" },
  "villa-nevia":     { en: "Sankando New Phase Villa Nevia", ja: "Sankando New Phase Villa Nevia", addr: "" },
  "villa-vista":     { en: "Sankando New Phase Villa Vista", ja: "Sankando New Phase Villa Vista", addr: "" },
  "necoana":         { en: "Necoana Glamping", ja: "猫穴グランピング（Necoana Glamping）", addr: "〒401-0301 山梨県南都留郡富士河口湖町船津3554-1" },
  "cube":            { en: "Villa The Cube", ja: "Villa The Cube", addr: "〒401-0301 山梨県南都留郡富士河口湖町船津986-2" },
  "gekkouen":        { en: "Gekkouen", ja: "月江苑", addr: "〒403-0004 山梨県富士吉田市下吉田3丁目12−6" },
  "station":         { en: "Kawaguchiko Station", ja: "河口湖駅", addr: "山梨県南都留郡富士河口湖町船津3641" },
  "other":           { en: "Other address", ja: "その他（住所入力）", addr: "" }
};
const LANGS = ["en", "zh", "ja", "ko", "fr", "th"];
const LANG_NAME = { en: "English", zh: "中文", ja: "日本語", ko: "한국어", fr: "Français", th: "ไทย" };
const WD_JA = ["日", "月", "火", "水", "木", "金", "土"];
const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Staff contacts shown to guests (same accounts as the "during your stay" QR codes on stay.annovillas.com)
const CONTACT = {
  wa: "https://wa.me/qr/M7M76S2GDQZ2C1",
  line: "https://line.me/ti/p/ZwUt3X_K7-",
  waQr: "https://shop.annovillas.com/img/qr-whatsapp.png",
  lineQr: "https://shop.annovillas.com/img/qr-line.png"
};

// Guest confirmation mail, 6 languages
const G = {
  subj:   { en: "We've received your taxi request", zh: "已收到您的計程車預約", ja: "タクシーのご依頼を受け付けました", ko: "택시 요청이 접수되었습니다", fr: "Nous avons bien reçu votre demande de taxi", th: "เราได้รับคำขอแท็กซี่ของคุณแล้ว" },
  hi:     { en: "Dear {name},", zh: "{name} 您好，", ja: "{name} 様", ko: "{name} 님, 안녕하세요.", fr: "Bonjour {name},", th: "เรียนคุณ {name}" },
  p1:     { en: "Thank you for your taxi request. We have received it with the details below. Our staff will contact taxi companies on your behalf and email you again once a taxi is arranged.",
            zh: "感謝您的計程車預約，我們已收到以下內容。工作人員將代您聯繫計程車公司，安排完成後會再以電子郵件通知您。",
            ja: "タクシーのご依頼をいただき、ありがとうございます。下記の内容で受け付けました。スタッフがお客様に代わってタクシー会社へ手配し、手配が完了しましたら改めてメールでお知らせいたします。",
            ko: "택시 요청을 보내 주셔서 감사합니다. 아래 내용으로 접수되었습니다. 직원이 고객님을 대신해 택시 회사에 연락하고, 배차가 확정되면 다시 이메일로 안내해 드리겠습니다.",
            fr: "Merci pour votre demande de taxi, que nous avons bien reçue avec les informations ci-dessous. Notre équipe contacte les compagnies de taxi pour vous et vous écrira de nouveau dès qu'un taxi sera réservé.",
            th: "ขอบคุณสำหรับคำขอแท็กซี่ เราได้รับรายละเอียดด้านล่างแล้ว พนักงานจะติดต่อบริษัทแท็กซี่แทนคุณ และจะแจ้งทางอีเมลอีกครั้งเมื่อจัดรถได้แล้ว" },
  noGuar: { en: "Please note: this is a request only. We will do our best, but we cannot guarantee that a taxi will be available. The ride is provided by the taxi company, which sets the fare and conditions.",
            zh: "請注意：這只是預約請求。我們會盡力安排，但無法保證一定能預約成功。乘車服務由計程車公司提供，車資與條件以該公司為準。",
            ja: "ご注意：こちらはご依頼の受付です。手配に努めますが、タクシーの確保をお約束するものではありません。運送はタクシー会社が行い、運賃・条件は各社の定めによります。",
            ko: "참고: 이것은 요청 접수이며, 최선을 다하겠지만 택시 배차를 보장해 드릴 수는 없습니다. 운행은 택시 회사가 담당하며 요금과 조건은 해당 회사의 기준을 따릅니다.",
            fr: "Attention : il s'agit d'une simple demande. Nous ferons de notre mieux, mais nous ne pouvons pas garantir la disponibilité d'un taxi. Le trajet est assuré par la compagnie de taxi, qui en fixe le tarif et les conditions.",
            th: "โปรดทราบ: นี่เป็นเพียงคำขอ เราจะพยายามอย่างเต็มที่ แต่ไม่สามารถรับประกันว่าจะมีแท็กซี่ว่าง การเดินทางให้บริการโดยบริษัทแท็กซี่ ซึ่งเป็นผู้กำหนดค่าโดยสารและเงื่อนไข" },
  urgent: { en: "Your pick-up is less than 24 hours away. Taxis here usually need to be booked at least 24 hours ahead, so this request is very likely not to be fulfilled. We will still do our best — please also consider other options.",
            zh: "距離上車時間不到 24 小時。此地區計程車通常需提前 24 小時預約，本次預約極有可能無法成功。我們仍會盡力安排，也建議您同時考慮其他交通方式。",
            ja: "ご乗車まで24時間を切っています。この地域のタクシーは通常24時間前までの予約が必要なため、今回のご依頼はお受けできない可能性が非常に高いです。可能な限り手配を試みますが、他の交通手段もあわせてご検討ください。",
            ko: "승차까지 24시간이 채 남지 않았습니다. 이 지역 택시는 보통 24시간 전에 예약해야 하므로 이번 요청은 성사되지 않을 가능성이 매우 높습니다. 최선을 다하겠지만 다른 교통수단도 함께 고려해 주세요.",
            fr: "Votre prise en charge a lieu dans moins de 24 heures. Ici, les taxis doivent généralement être réservés au moins 24 heures à l'avance : cette demande a donc très peu de chances d'aboutir. Nous ferons de notre mieux, mais pensez aussi à d'autres solutions.",
            th: "เหลือเวลาไม่ถึง 24 ชั่วโมงก่อนเวลารับ โดยปกติแท็กซี่ในพื้นที่นี้ต้องจองล่วงหน้าอย่างน้อย 24 ชั่วโมง คำขอนี้จึงมีโอกาสสูงมากที่จะไม่สำเร็จ เราจะพยายามอย่างเต็มที่ แต่แนะนำให้พิจารณาทางเลือกอื่นด้วย" },
  change: { en: "To change or cancel, simply reply to this email.", zh: "如需變更或取消，請直接回覆這封郵件。", ja: "変更・キャンセルは、このメールにそのままご返信ください。", ko: "변경 또는 취소는 이 메일에 회신해 주세요.", fr: "Pour modifier ou annuler, répondez simplement à cet e-mail.", th: "หากต้องการเปลี่ยนแปลงหรือยกเลิก กรุณาตอบกลับอีเมลนี้" },
  auto:   { en: "This is an automatic message from Anno Villas.", zh: "此為 Anno Villas 自動發送的郵件。", ja: "本メールは Anno Villas より自動送信しています。", ko: "Anno Villas에서 자동으로 발송된 메일입니다.", fr: "Ceci est un message automatique d'Anno Villas.", th: "อีเมลนี้ส่งโดยอัตโนมัติจาก Anno Villas" },
  code:   { en: "Request no.", zh: "預約編號", ja: "受付番号", ko: "요청 번호", fr: "N° de demande", th: "หมายเลขคำขอ" },
  when:   { en: "Pick-up time", zh: "上車時間", ja: "お迎え日時", ko: "승차 일시", fr: "Prise en charge", th: "เวลารับ" },
  from:   { en: "From", zh: "出發", ja: "出発", ko: "출발", fr: "Départ", th: "จาก" },
  to:     { en: "To", zh: "前往", ja: "行き先", ko: "도착", fr: "Arrivée", th: "ไปที่" },
  pax:    { en: "Passengers", zh: "乘客", ja: "人数", ko: "인원", fr: "Passagers", th: "ผู้โดยสาร" },
  paxFmt: { en: "{a} adults, {c} children", zh: "成人 {a}・兒童 {c}", ja: "大人 {a}名・お子様 {c}名", ko: "성인 {a}명, 어린이 {c}명", fr: "{a} adultes, {c} enfants", th: "ผู้ใหญ่ {a} คน เด็ก {c} คน" },
  seat:   { en: "Child seat requested", zh: "需要兒童安全座椅", ja: "チャイルドシート希望", ko: "카시트 요청", fr: "Siège enfant demandé", th: "ขอคาร์ซีทสำหรับเด็ก" },
  bags:   { en: "Large suitcases", zh: "大型行李", ja: "大きな荷物", ko: "대형 짐", fr: "Grandes valises", th: "กระเป๋าใบใหญ่" },
  note:   { en: "Notes", zh: "備註", ja: "備考", ko: "메모", fr: "Remarques", th: "หมายเหตุ" },
  phone:  { en: "Phone / WhatsApp", zh: "電話／WhatsApp", ja: "電話 / WhatsApp", ko: "전화 / WhatsApp", fr: "Téléphone / WhatsApp", th: "โทรศัพท์ / WhatsApp" },
  ask:    { en: "Questions during your stay? Message us directly:", zh: "住宿期間有任何問題，歡迎直接聯繫我們：", ja: "ご滞在中のご質問は、こちらからお気軽にご連絡ください：", ko: "숙박 중 문의 사항은 아래로 바로 연락해 주세요:", fr: "Une question pendant votre séjour ? Écrivez-nous directement :", th: "มีคำถามระหว่างการเข้าพัก ติดต่อเราได้โดยตรง:" },
  scan:   { en: "Tap the button on your phone, or scan the QR code from another device.", zh: "在手機上直接點按鈕，或用另一台裝置掃描 QR Code。", ja: "スマートフォンではボタンをタップ、別の端末からは QR コードを読み取ってください。", ko: "휴대폰에서는 버튼을 누르고, 다른 기기에서는 QR 코드를 스캔해 주세요.", fr: "Sur téléphone, touchez le bouton ; depuis un autre appareil, scannez le QR code.", th: "บนมือถือแตะปุ่ม หรือสแกน QR Code จากอุปกรณ์อื่น" },
  yes:    { en: "Yes", zh: "是", ja: "あり", ko: "예", fr: "Oui", th: "ใช่" }
};
const g = (k, lang) => G[k][lang] || G[k].en;

// ---------- helpers ----------
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const oneLine = (s, max) => clean(s, max).replace(/[\r\n]+/g, " ");
const int = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };
const EMAIL_RE = /^[^\s@<>()",;:\\[\]]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

function makeCode(date) {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let r = "";
  const bytes = require("crypto").randomBytes(4);
  for (let i = 0; i < 4; i++) r += chars[bytes[i] % chars.length];
  return `TX-${date.slice(5, 7)}${date.slice(8, 10)}-${r}`;
}

// best-effort in-memory rate limit (per warm instance). Only requests that actually sent mail count,
// so failed attempts / typos never lock a guest out. Guests in one villa share an IP → allow 12 per 10 min.
const HITS = new Map();
const WIN = 10 * 60e3, MAX_SENT = 12;
function recent(ip) { const now = Date.now(); return (HITS.get(ip) || []).filter((t) => now - t < WIN); }
function limited(ip) { return recent(ip).length >= MAX_SENT; }
function countSent(ip) { const a = recent(ip); a.push(Date.now()); HITS.set(ip, a); if (HITS.size > 5000) HITS.clear(); }

function allowedOrigin(req) {
  const o = req.headers.origin || "";
  if (!o) return true; // some in-app browsers omit Origin on same-origin POST
  try {
    const h = new URL(o).hostname;
    return h === "shop.annovillas.com" || h === (req.headers.host || "").split(":")[0] || h.endsWith(".vercel.app") || h === "localhost";
  } catch { return false; }
}

function rowsHtml(rows) {
  return rows.map(([k, v, strong]) =>
    `<tr><td style="padding:9px 12px;border-bottom:1px solid #eee;color:#6B6F7B;font-size:13px;white-space:nowrap;vertical-align:top">${esc(k)}</td>` +
    `<td style="padding:9px 12px;border-bottom:1px solid #eee;font-size:14px;${strong ? "font-weight:600;" : ""}">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("");
}
function shell(inner) {
  return `<!doctype html><html><body style="margin:0;background:#FAFAF7;font-family:-apple-system,'Segoe UI','Hiragino Sans','Noto Sans JP','PingFang TC',sans-serif;color:#141414">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#1B2340;color:#FFC400;padding:14px 18px;border-radius:12px 12px 0 0;letter-spacing:.2em;font-size:12px;text-transform:uppercase">Anno Villas · Taxi</div>
<div style="background:#fff;border:1px solid #E7E5DE;border-top:none;border-radius:0 0 12px 12px;padding:18px">${inner}</div>
</div></body></html>`;
}
const box = (txt, warn) => `<p style="margin:14px 0 0;padding:12px 14px;border-radius:10px;font-size:13.5px;line-height:1.7;${warn ? "background:#FFF1EF;border:1px solid #E7A39B;color:#7A2A22" : "background:#FFF6DB;color:#5C4A12"}">${esc(txt).replace(/\n/g, "<br>")}</p>`;

// Describes which kind of key is configured, without revealing it (for diagnosis only).
function keyKind(k) {
  const v = String(k || "").trim();
  if (v !== k) return "has-spaces";
  if (v.startsWith("sb_secret_")) return `secret/len${v.length}`;
  if (v.startsWith("sb_publishable_")) return "publishable(wrong)";
  if (v.startsWith("eyJ")) {
    try { const p = JSON.parse(Buffer.from(v.split(".")[1], "base64url").toString()); return `jwt-${p.role || "?"}${p.ref ? "-" + p.ref : ""}`; } catch { return "jwt-unreadable"; }
  }
  return "unknown-format";
}

// Log the request in the guest admin (Supabase table extra_orders). Best effort: never blocks the guest.
async function logToAdmin(row) {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, ""), key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return "skipped";
  const headers = { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`; // legacy service_role JWT
  try {
    const r = await fetch(`${url}/rest/v1/extra_orders`, { method: "POST", headers, body: JSON.stringify(row), signal: AbortSignal.timeout(6000) });
    if (!r.ok) {
      const t = (await r.text()).slice(0, 300);
      console.error("extra_orders insert failed", r.status, t);
      let j = {}; try { j = JSON.parse(t); } catch {}
      // short, key-free reason so staff/Claude can diagnose from the browser (e.g. failed:401, failed:400:PGRST204)
      return `failed:${r.status}${j.code ? ":" + j.code : ""}${j.message ? ":" + String(j.message).slice(0, 100) : ""} [key:${keyKind(key)}]`;
    }
    return "ok";
  } catch (e) { console.error("extra_orders insert error", e && e.message); return "failed:network:" + String(e && e.message).slice(0, 80); }
}

function contactHtml(lang) {
  const btn = (href, label, bg) => `<a href="${href}" style="display:inline-block;padding:11px 18px;border-radius:999px;background:${bg};color:#fff;text-decoration:none;font-weight:600;font-size:14px">${label}</a>`;
  const qr = (src, label) => `<td style="text-align:center;padding:6px 10px"><img src="${src}" width="120" height="120" alt="${label} QR" style="display:block;margin:0 auto;border:1px solid #eee;border-radius:8px"><div style="font-size:12px;color:#6B6F7B;margin-top:4px">${label}</div></td>`;
  return `<div style="margin-top:18px;padding-top:16px;border-top:1px solid #eee;text-align:center">
<p style="margin:0 0 12px;font-size:14px;font-weight:600">${esc(g("ask", lang))}</p>
<p style="margin:0 0 12px">${btn(CONTACT.wa, "WhatsApp", "#1F8F55")} &nbsp; ${btn(CONTACT.line, "LINE", "#06C755")}</p>
<table role="presentation" style="margin:0 auto;border-collapse:collapse"><tr>${qr(CONTACT.waQr, "WhatsApp")}${qr(CONTACT.lineQr, "LINE")}</tr></table>
<p style="margin:8px 0 0;font-size:11.5px;color:#6B6F7B">${esc(g("scan", lang))}</p></div>`;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ ok: false, error: "method" }); }
  if (!allowedOrigin(req)) return res.status(403).json({ ok: false, error: "origin" });

  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== "object") return res.status(400).json({ ok: false, error: "body" });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ ok: false, error: "rate" });

  // honeypot / too-fast bots: pretend success, send nothing
  if (clean(b.website, 200) || Number(b.elapsed) < 3000) return res.status(200).json({ ok: true, code: "TX-0000-OK" });

  const lang = LANGS.includes(b.lang) ? b.lang : "en";
  const from = PLACES[b.from] ? b.from : null;
  const d = {
    fromOther: oneLine(b.fromOther, 200),
    fromLabel: oneLine(b.fromLabel, 120),
    to: oneLine(b.to, 200),
    date: String(b.date || ""), time: String(b.time || ""),
    adults: int(b.adults, 1, 20), kids: int(b.kids, 0, 10), bags: int(b.bags, 0, 20),
    childSeat: !!b.childSeat && int(b.kids, 0, 10) > 0,
    name: oneLine(b.name, 80), email: oneLine(b.email, 120).toLowerCase(),
    phone: oneLine(b.phone, 40), note: clean(b.note, 1000)
  };
  const bad = [];
  if (!from) bad.push("from");
  if (from === "other" && !d.fromOther) bad.push("fromOther");
  if (!d.to) bad.push("to");
  if (!d.name) bad.push("name");
  if (!EMAIL_RE.test(d.email)) bad.push("email");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || !/^\d{2}:\d{2}$/.test(d.time)) bad.push("when");
  if (bad.length) return res.status(400).json({ ok: false, error: "invalid", fields: bad });

  const [y, m, dd] = d.date.split("-").map(Number), [hh, mi] = d.time.split(":").map(Number);
  const pickup = Date.UTC(y, m - 1, dd, hh - 9, mi); // the date/time the guest typed is Japan time
  const hours = (pickup - Date.now()) / 3600e3;
  if (!Number.isFinite(hours) || hours <= 0 || hours > 90 * 24 + 24 || hh > 23 || mi > 59) {
    return res.status(400).json({ ok: false, error: "invalid", fields: ["when"] });
  }
  const urgent = hours < 24;

  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  const hook = process.env.MAIL_WEBHOOK, hookSecret = process.env.MAIL_SECRET;
  if (!(hook && hookSecret) && !(user && pass)) return res.status(503).json({ ok: false, error: "mail-not-configured" });
  const staffTo = process.env.TAXI_TO || "cs@annovillas.com,support@annovillas.com,info@annovillas.com";
  const sender = process.env.SMTP_FROM || `Anno Villas <${user}>`;
  const staffList = staffTo.split(",").map((x) => x.trim()).filter(Boolean);

  const code = makeCode(d.date);
  const wd = WD_JA[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()];
  const whenJa = `${y}/${m}/${dd}(${wd}) ${d.time}`;
  const whenEn = `${WD_EN[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]} ${dd} ${MON_EN[m - 1]} ${y}, ${d.time}`;
  const place = PLACES[from];
  const fromStaff = from === "other" ? d.fromOther : `${place.en}${place.ja !== place.en ? " / " + place.ja : ""}`;
  const fromAddr = from === "other" ? d.fromOther : place.addr;
  const hrs = hours < 10 ? Math.max(0.5, Math.round(hours * 2) / 2) : Math.round(hours);
  const pax = d.adults + d.kids;
  const big = pax > 4 || d.bags > 3;
  const nowJst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ");

  // ---- staff mail: English / 日本語 (staff read both; guest free text is shown as typed) ----
  const staffSubject = `${urgent ? "⚠ <24h " : ""}[Taxi / タクシー依頼] ${m}/${dd}(${wd}) ${d.time} ${place.en} → ${d.to} | ${d.adults}A ${d.kids}C, ${d.bags} bags [${code}]`.slice(0, 220);
  const staffRows = [
    ["Request no. / 受付番号", code, true],
    ["Pick-up / 乗車日時", `${whenEn}  ·  ${whenJa}\n(in about ${hrs} h / 約${hrs}時間後)`, true],
    ["From / 出発地", fromStaff, true],
    ["Address / 住所", fromAddr || "(internal / 社内で確認)"],
    ["To / 行き先", d.to, true],
    ["Passengers / 人数", `${d.adults} adults, ${d.kids} children (total ${pax}) / 大人${d.adults}名・子供${d.kids}名`],
    ["Child seat / チャイルドシート", d.childSeat ? "Requested / 希望あり" : "—"],
    ["Large luggage / 大きな荷物", `${d.bags}`],
    ["Vehicle / 車両目安", big ? "Jumbo taxi or 2 cars likely / ジャンボ or 2台の可能性" : "1 standard car / 普通車1台"],
    ["Guest / お名前", d.name],
    ["Email / メール", d.email],
    ["Phone / 電話・WhatsApp", d.phone || "—"],
    ["Notes / 備考", d.note || "—", !!d.note],
    ["Guest language / 言語", `${LANG_NAME[lang]}${lang === "en" || lang === "ja" ? "" : " — reply in English is fine / 英語での返信で可"}`],
    ["Sent / 送信日時", `${nowJst} JST`]
  ];
  const staffHtml = shell(
    (urgent ? box(`⚠ Less than 24 hours before pick-up (about ${hrs} h). The guest has been told automatically that it will very likely not be possible.\n⚠ 24時間以内のご依頼です（約${hrs}時間後）。手配できない可能性が高い旨、お客様へ自動で案内済みです。`, true) : "") +
    `<table style="width:100%;border-collapse:collapse;margin-top:${urgent ? 14 : 0}px">${rowsHtml(staffRows)}</table>` +
    box("Reply to this email to reach the guest directly. If the guest wrote in Chinese, Korean etc., use Gmail's \"Translate\" at the top of the message.\nこのメールに返信するとお客様に直接届きます。中国語・韓国語などの記入は、Gmail の「翻訳」機能をご利用ください。")
  );
  const staffText = staffRows.map(([k, v]) => `${k}: ${v}`).join("\n");

  // ---- guest mail ----
  const gRows = [
    [g("code", lang), code, true],
    [g("when", lang), `${d.date} ${d.time}`, true],
    [g("from", lang), from === "other" ? d.fromOther : (d.fromLabel || place.ja)],
    [g("to", lang), d.to],
    [g("pax", lang), g("paxFmt", lang).replace("{a}", d.adults).replace("{c}", d.kids)],
    ...(d.childSeat ? [[g("seat", lang), g("yes", lang)]] : []),
    [g("bags", lang), String(d.bags)],
    ...(d.phone ? [[g("phone", lang), d.phone]] : []),
    ...(d.note ? [[g("note", lang), d.note]] : [])
  ];
  const guestHtml = shell(
    `<p style="margin:0 0 10px;font-size:15px">${esc(g("hi", lang).replace("{name}", d.name))}</p>` +
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.75">${esc(g("p1", lang))}</p>` +
    (urgent ? box("⚠ " + g("urgent", lang), true) : "") +
    `<table style="width:100%;border-collapse:collapse;margin-top:14px">${rowsHtml(gRows)}</table>` +
    box(g("noGuar", lang)) +
    `<p style="margin:14px 0 0;font-size:13px;line-height:1.7">${esc(g("change", lang))}</p>` +
    contactHtml(lang) +
    `<p style="margin:16px 0 0;font-size:11.5px;color:#6B6F7B">${esc(g("auto", lang))}<br>Anno Villas · stay.annovillas.com</p>`
  );
  const guestText = [g("hi", lang).replace("{name}", d.name), "", g("p1", lang), "", ...(urgent ? ["⚠ " + g("urgent", lang), ""] : []),
    ...gRows.map(([k, v]) => `${k}: ${v}`), "", g("noGuar", lang), g("change", lang), "", g("ask", lang), "WhatsApp: " + CONTACT.wa, "LINE: " + CONTACT.line, "", g("auto", lang)].join("\n");

  // Two ways to send:
  //  A) MAIL_WEBHOOK + MAIL_SECRET → a Google Apps Script web app running as the company Gmail (no password needed)
  //  B) SMTP_USER + SMTP_PASS     → Gmail SMTP with an app password
  const staffMsg = { to: staffList, replyTo: d.email, replyName: d.name, subject: staffSubject, text: staffText, html: staffHtml };
  const guestMsg = { to: [d.email], replyTo: staffList[0], subject: `${g("subj", lang)} [${code}]`, text: guestText, html: guestHtml };
  let send;
  if (hook && hookSecret) {
    send = async (m) => {
      const r = await fetch(hook, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ secret: hookSecret, ...m }), redirect: "follow" });
      const t = await r.text();
      let j = null; try { j = JSON.parse(t); } catch {}
      if (!r.ok || !j || !j.ok) throw new Error("webhook " + r.status + " " + t.slice(0, 120));
    };
  } else {
    const tr = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
    send = (m) => tr.sendMail({ from: sender, to: m.to.join(","), replyTo: m.replyName ? { name: m.replyName, address: m.replyTo } : m.replyTo, subject: m.subject, text: m.text, html: m.html, priority: urgent && m === staffMsg ? "high" : "normal" });
  }

  const adminRow = {
    source: "shop_api",
    customer_name: d.name,
    customer_email: d.email,
    customer_phone: d.phone || null,
    item_summary: `${urgent ? "⚠<24h " : ""}🚕 Taxi ${d.time} · ${place.en} → ${d.to} · ${d.adults}A ${d.kids}C${d.childSeat ? " (child seat)" : ""} · ${d.bags} bags · ${code}`.slice(0, 300),
    item_count: 1,
    total_amount: null,
    currency: "JPY",
    delivery_date: d.date,
    delivery_location: `${fromStaff} → ${d.to}`.slice(0, 300),
    status: "pending",
    notes: [d.note, `Guest language: ${LANG_NAME[lang]}`].filter(Boolean).join(" | ").slice(0, 1000)
  };
  const logged = logToAdmin(adminRow);

  try {
    await send(staffMsg);
    countSent(ip);
    let guestSent = true;
    try { await send(guestMsg); } catch (e) { guestSent = false; console.error("guest mail failed", code, e && e.message); }
    const admin = await logged;
    return res.status(200).json({ ok: true, code, urgent, guestSent, admin });
  } catch (e) {
    console.error("staff mail failed", e && e.message);
    await logged;
    return res.status(502).json({ ok: false, error: "mail-failed" });
  }
};
