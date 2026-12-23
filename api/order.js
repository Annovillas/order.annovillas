// Anno Villas — shop order notification (Vercel Node function)
// POST /api/order — sent automatically when a guest generates a request ticket (AV-xxxx) for
// cakes, flowers, merch, BBQ, decoration, breakfast. Emails staff (Reply-To: guest), sends the guest a
// confirmation, and logs the order in the admin "Extra Orders" tab. The guest still sends the screenshot
// as before — this is an extra safety net so no order is missed.
// Uses the same environment variables as api/taxi.js (SMTP_USER/SMTP_PASS, TAXI_TO, SUPABASE_URL/SUPABASE_SERVICE_KEY).

const nodemailer = require("nodemailer");

const LANGS = ["en", "zh", "ja", "ko", "fr", "th"];
const LANG_NAME = { en: "English", zh: "中文", ja: "日本語", ko: "한국어", fr: "Français", th: "ไทย" };
const WD_JA = ["日", "月", "火", "水", "木", "金", "土"];
const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MODE_LABEL = { cake: "Cake / ケーキ", flower: "Flowers / 花束", merch: "Boutique / グッズ", bbq: "BBQ", decor: "Decoration / 飾り付け", breakfast: "Breakfast / 朝食" };
const MODE_ICON = { cake: "🎂", flower: "💐", merch: "🛍️", bbq: "🥩", decor: "🎈", breakfast: "🥐" };
const CONTACT = {
  wa: "https://wa.me/qr/M7M76S2GDQZ2C1",
  line: "https://line.me/ti/p/ZwUt3X_K7-",
  waQr: "https://shop.annovillas.com/img/qr-whatsapp.png",
  lineQr: "https://shop.annovillas.com/img/qr-line.png"
};

// Guest confirmation mail, 6 languages

// Guest confirmation mail, 6 languages
const G = {
  subj:   { en: "We've received your request", zh: "已收到您的預訂請求", ja: "ご依頼を受け付けました", ko: "요청이 접수되었습니다", fr: "Nous avons bien reçu votre demande", th: "เราได้รับคำขอของคุณแล้ว" },
  hi:     { en: "Dear {name},", zh: "{name} 您好，", ja: "{name} 様", ko: "{name} 님, 안녕하세요.", fr: "Bonjour {name},", th: "เรียนคุณ {name}" },
  p1:     { en: "Thank you for your request. We have received it with the details below. Our staff will check availability and email you once your order is confirmed.",
            zh: "感謝您的預訂，我們已收到以下內容。工作人員確認後，會再以電子郵件通知您訂單是否成立。",
            ja: "ご依頼いただきありがとうございます。下記の内容で受け付けました。スタッフが確認のうえ、ご注文が確定しましたら改めてメールでお知らせいたします。",
            ko: "요청해 주셔서 감사합니다. 아래 내용으로 접수되었습니다. 직원이 확인 후 주문이 확정되면 이메일로 안내해 드리겠습니다.",
            fr: "Merci pour votre demande, que nous avons bien reçue avec les informations ci-dessous. Notre équipe vérifiera la disponibilité et vous écrira dès que votre commande sera confirmée.",
            th: "ขอบคุณสำหรับคำขอ เราได้รับรายละเอียดด้านล่างแล้ว พนักงานจะตรวจสอบและแจ้งทางอีเมลเมื่อคำสั่งซื้อได้รับการยืนยัน" },
  shot:   { en: "As before, please also send a screenshot of your request ticket to our staff via WhatsApp or LINE (buttons below).",
            zh: "與以往相同，也請將預訂單截圖，透過 WhatsApp 或 LINE 傳給我們的工作人員（按鈕在下方）。",
            ja: "これまで通り、リクエストチケットのスクリーンショットを WhatsApp または LINE でスタッフへお送りください（下のボタンから）。",
            ko: "기존과 같이 요청 티켓 스크린샷을 WhatsApp 또는 LINE으로 직원에게 보내 주세요 (아래 버튼).",
            fr: "Comme d'habitude, merci d'envoyer aussi une capture d'écran de votre ticket à notre équipe via WhatsApp ou LINE (boutons ci-dessous).",
            th: "เช่นเคย กรุณาส่งภาพหน้าจอตั๋วคำขอให้พนักงานทาง WhatsApp หรือ LINE ด้วย (ปุ่มด้านล่าง)" },
  final:  { en: "This is a request only — your order becomes final once we confirm it by email.", zh: "這只是預訂請求，經我們以電子郵件確認後訂單才會成立。", ja: "こちらはご依頼の受付です。メールでの確定のご連絡をもって、ご注文が成立いたします。", ko: "이것은 요청 접수이며, 이메일로 확정 안내를 드린 후 주문이 성립됩니다.", fr: "Il s'agit d'une simple demande : votre commande est définitive une fois confirmée par e-mail.", th: "นี่เป็นเพียงคำขอ คำสั่งซื้อจะสมบูรณ์เมื่อเรายืนยันทางอีเมล" },
  change: { en: "To change or cancel, simply reply to this email.", zh: "如需變更或取消，請直接回覆這封郵件。", ja: "変更・キャンセルは、このメールにそのままご返信ください。", ko: "변경 또는 취소는 이 메일에 회신해 주세요.", fr: "Pour modifier ou annuler, répondez simplement à cet e-mail.", th: "หากต้องการเปลี่ยนแปลงหรือยกเลิก กรุณาตอบกลับอีเมลนี้" },
  auto:   { en: "This is an automatic message from Anno Villas.", zh: "此為 Anno Villas 自動發送的郵件。", ja: "本メールは Anno Villas より自動送信しています。", ko: "Anno Villas에서 자동으로 발송된 메일입니다.", fr: "Ceci est un message automatique d'Anno Villas.", th: "อีเมลนี้ส่งโดยอัตโนมัติจาก Anno Villas" },
  code:   { en: "Request no.", zh: "預訂編號", ja: "受付番号", ko: "요청 번호", fr: "N° de demande", th: "หมายเลขคำขอ" },
  date:   { en: "Date", zh: "日期", ja: "日付", ko: "날짜", fr: "Date", th: "วันที่" },
  time:   { en: "Time", zh: "時段", ja: "時間帯", ko: "시간대", fr: "Horaire", th: "ช่วงเวลา" },
  room:   { en: "Villa / booking ref.", zh: "別墅／預訂編號", ja: "ヴィラ・予約番号", ko: "빌라 / 예약번호", fr: "Villa / réf.", th: "วิลล่า / รหัสการจอง" },
  total:  { en: "Total (tax incl.)", zh: "合計（含稅）", ja: "合計（税込）", ko: "합계 (세금 포함)", fr: "Total (TTC)", th: "รวม (รวมภาษี)" },
  note:   { en: "Notes", zh: "備註", ja: "備考", ko: "메모", fr: "Remarques", th: "หมายเหตุ" },
  ask:    { en: "Send your screenshot or questions here:", zh: "截圖或任何問題，請傳到這裡：", ja: "スクリーンショットやご質問はこちらへ：", ko: "스크린샷이나 문의는 여기로 보내 주세요:", fr: "Envoyez votre capture ou vos questions ici :", th: "ส่งภาพหน้าจอหรือคำถามได้ที่นี่:" },
  scan:   { en: "Tap the button on your phone, or scan the QR code from another device.", zh: "在手機上直接點按鈕，或用另一台裝置掃描 QR Code。", ja: "スマートフォンではボタンをタップ、別の端末からは QR コードを読み取ってください。", ko: "휴대폰에서는 버튼을 누르고, 다른 기기에서는 QR 코드를 스캔해 주세요.", fr: "Sur téléphone, touchez le bouton ; depuis un autre appareil, scannez le QR code.", th: "บนมือถือแตะปุ่ม หรือสแกน QR Code จากอุปกรณ์อื่น" }
};
const g = (k, lang) => G[k][lang] || G[k].en;
const yen = (n) => "¥" + Number(n).toLocaleString("ja-JP");

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const oneLine = (s, max) => clean(s, max).replace(/[\r\n]+/g, " ");
const int = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };
const EMAIL_RE = /^[^\s@<>()",;:\\[\]]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;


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
<div style="background:#1B2340;color:#FFC400;padding:14px 18px;border-radius:12px 12px 0 0;letter-spacing:.2em;font-size:12px;text-transform:uppercase">Anno Villas · Order</div>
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
  if (clean(b.website, 200)) return res.status(200).json({ ok: true });

  const lang = LANGS.includes(b.lang) ? b.lang : "en";
  const mode = MODE_LABEL[b.mode] ? b.mode : "cake";
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 30).map((it) => ({
    icon: oneLine(it && it.icon, 4),
    en: oneLine(it && it.en, 120), ja: oneLine(it && it.ja, 120), local: oneLine(it && it.local, 120),
    detail: oneLine(it && it.detail, 200),
    qty: int(it && it.qty, 1, 99),
    amount: int(it && it.amount, 0, 10000000)
  })).filter((it) => it.en || it.local);
  const d = {
    code: /^AV-\d{4}-[A-Z0-9]{4}$/.test(String(b.code || "")) ? String(b.code) : null,
    name: oneLine(b.name, 80), email: oneLine(b.email, 120).toLowerCase(),
    room: oneLine(b.room, 120), date: String(b.date || ""),
    timeEn: oneLine(b.timeEn, 80), timeLocal: oneLine(b.timeLocal, 80),
    note: clean(b.note, 1000), total: int(b.total, 0, 10000000)
  };
  const bad = [];
  if (!d.code) bad.push("code");
  if (!items.length) bad.push("items");
  if (!d.name) bad.push("name");
  if (!EMAIL_RE.test(d.email)) bad.push("email");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) bad.push("date");
  if (bad.length) return res.status(400).json({ ok: false, error: "invalid", fields: bad });

  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  if (!user || !pass) return res.status(503).json({ ok: false, error: "mail-not-configured" });
  const staffList = (process.env.TAXI_TO || "cs@annovillas.com,support@annovillas.com,info@annovillas.com").split(",").map((x) => x.trim()).filter(Boolean);
  const sender = process.env.SMTP_FROM || `Anno Villas <${user}>`;

  const [y, m, dd] = d.date.split("-").map(Number);
  const wdi = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
  const whenEn = `${WD_EN[wdi]} ${dd} ${MON_EN[m - 1]} ${y}`, whenJa = `${y}/${m}/${dd}(${WD_JA[wdi]})`;
  const nowJst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
  const itemCount = items.reduce((s, it) => s + it.qty, 0);
  const shortItems = items.map((it) => `${it.icon} ${it.en}${it.qty > 1 ? " ×" + it.qty : ""}`).join(", ");

  // ---- staff mail: English / 日本語 ----
  const staffSubject = `[Order / ご注文] ${m}/${dd}(${WD_JA[wdi]}) ${shortItems} | ${yen(d.total)} | ${d.name} [${d.code}]`.slice(0, 220);
  const itemRows = items.map((it) => [
    `${it.icon} ${it.en}${it.ja && it.ja !== it.en ? " / " + it.ja : ""}${it.qty > 1 ? " × " + it.qty : ""}`,
    `${yen(it.amount)}${it.detail ? "\n" + it.detail : ""}`
  ]);
  const staffRows = [
    ["Request no. / 受付番号", d.code, true],
    ["Category / 種類", MODE_LABEL[mode]],
    ...itemRows,
    ["Total / 合計（税込）", yen(d.total), true],
    ["Date / 日付", `${whenEn} · ${whenJa}`, true],
    ["Time / 時間帯", d.timeEn || "—"],
    ["Villa / ヴィラ・予約番号", d.room || "—"],
    ["Guest / お名前", d.name],
    ["Email / メール", d.email],
    ["Notes / 備考", d.note || "—", !!d.note],
    ["Guest language / 言語", `${LANG_NAME[lang]}${lang === "en" || lang === "ja" ? "" : " — reply in English is fine / 英語での返信で可"}`],
    ["Sent / 送信日時", `${nowJst} JST`]
  ];
  const staffHtml = shell(
    `<table style="width:100%;border-collapse:collapse">${rowsHtml(staffRows)}</table>` +
    box("The guest was also asked to send the ticket screenshot via WhatsApp/LINE. Reply to this email to reach the guest directly.\nお客様にはこれまで通りスクリーンショットの送付もお願いしています。このメールに返信するとお客様に直接届きます。")
  );
  const staffText = staffRows.map(([k, v]) => `${k}: ${v}`).join("\n");

  // ---- guest mail ----
  const gRows = [
    [g("code", lang), d.code, true],
    ...items.map((it) => [`${it.icon} ${it.local || it.en}${it.qty > 1 ? " × " + it.qty : ""}`, `${yen(it.amount)}${it.detail ? "\n" + it.detail : ""}`]),
    [g("total", lang), yen(d.total), true],
    [g("date", lang), d.date, true],
    [g("time", lang), d.timeLocal || d.timeEn || "—"],
    ...(d.room ? [[g("room", lang), d.room]] : []),
    ...(d.note ? [[g("note", lang), d.note]] : [])
  ];
  const guestHtml = shell(
    `<p style="margin:0 0 10px;font-size:15px">${esc(g("hi", lang).replace("{name}", d.name))}</p>` +
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.75">${esc(g("p1", lang))}</p>` +
    `<table style="width:100%;border-collapse:collapse">${rowsHtml(gRows)}</table>` +
    box("📸 " + g("shot", lang)) + box(g("final", lang)) +
    `<p style="margin:14px 0 0;font-size:13px;line-height:1.7">${esc(g("change", lang))}</p>` +
    contactHtml(lang) +
    `<p style="margin:16px 0 0;font-size:11.5px;color:#6B6F7B">${esc(g("auto", lang))}<br>Anno Villas · stay.annovillas.com</p>`
  );
  const guestText = [g("hi", lang).replace("{name}", d.name), "", g("p1", lang), "", ...gRows.map(([k, v]) => `${k}: ${v}`), "",
    "📸 " + g("shot", lang), g("final", lang), g("change", lang), "", "WhatsApp: " + CONTACT.wa, "LINE: " + CONTACT.line, "", g("auto", lang)].join("\n");

  const adminRow = {
    source: "shop_api",
    customer_name: d.name,
    customer_email: d.email,
    item_summary: `${shortItems} · ${d.code}`.slice(0, 300),
    item_count: itemCount,
    total_amount: d.total,
    currency: "JPY",
    delivery_date: d.date,
    delivery_location: d.room || null,
    status: "pending",
    notes: [d.timeEn && `Time: ${d.timeEn}`, ...items.filter((it) => it.detail).map((it) => it.detail), d.note, `Guest language: ${LANG_NAME[lang]}`].filter(Boolean).join(" | ").slice(0, 1000)
  };
  const logged = logToAdmin(adminRow);

  const tr = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  try {
    await tr.sendMail({ from: sender, to: staffList.join(","), replyTo: { name: d.name, address: d.email }, subject: staffSubject, text: staffText, html: staffHtml });
    countSent(ip);
    let guestSent = true;
    try {
      await tr.sendMail({ from: sender, to: { name: d.name, address: d.email }, replyTo: staffList[0], subject: `${g("subj", lang)} [${d.code}]`, text: guestText, html: guestHtml });
    } catch (e) { guestSent = false; console.error("order guest mail failed", d.code, e && e.message); }
    const admin = await logged;
    return res.status(200).json({ ok: true, code: d.code, guestSent, admin });
  } catch (e) {
    console.error("order staff mail failed", e && e.message);
    await logged;
    return res.status(502).json({ ok: false, error: "mail-failed" });
  }
};
