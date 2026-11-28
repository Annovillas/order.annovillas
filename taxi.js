/* Anno Villas — Taxi request (2026-11)
   Guests fill in the ride details; /api/taxi emails our staff and sends the guest an automatic confirmation.
   Deep links: /taxi  ·  /#taxi  ·  /taxi?from=grand-villa (pre-selects the pick-up villa, for in-room QR codes)
   Relies on globals from index.html at call time: LANG, $, setMode, SHOP_CONTACT. */

const TX_GROUPS = {
  sankando: {en:"Sankando", zh:"山間堂", ja:"山間堂", ko:"산칸도 (山間堂)", fr:"Sankando", th:"ซันคันโด (Sankando)"},
  newphase: {en:"Sankando New Phase", zh:"Sankando New Phase", ja:"Sankando New Phase", ko:"Sankando New Phase", fr:"Sankando New Phase", th:"Sankando New Phase"},
  more:     {en:"Other Anno Villas", zh:"其他 Anno Villas 住宿", ja:"その他の Anno Villas", ko:"기타 Anno Villas", fr:"Autres Anno Villas", th:"Anno Villas อื่น ๆ"},
  other:    {en:"Elsewhere", zh:"其他地點", ja:"その他の場所", ko:"기타 장소", fr:"Ailleurs", th:"สถานที่อื่น"}
};
/* id must match PLACES in api/taxi.js (the server adds the street address for staff) */
const TX_PLACES = [
  {id:"premier-villa-a", g:"sankando", n:{en:"Premier Villa A"}},
  {id:"premier-villa-b", g:"sankando", n:{en:"Premier Villa B"}},
  {id:"terrace-villa-c", g:"sankando", n:{en:"Terrace Villa C"}},
  {id:"panorama-villa",  g:"sankando", n:{en:"Panorama Villa"}},
  {id:"grand-villa",     g:"sankando", n:{en:"Grand Villa"}},
  {id:"villa-stello",    g:"newphase", n:{en:"Villa Stello"}},
  {id:"villa-morlla",    g:"newphase", n:{en:"Villa Morlla"}},
  {id:"villa-nevia",     g:"newphase", n:{en:"Villa Nevia"}},
  {id:"villa-vista",     g:"newphase", n:{en:"Villa Vista"}},
  {id:"necoana",         g:"more", n:{en:"Necoana Glamping", ja:"猫穴グランピング (Necoana Glamping)", zh:"Necoana Glamping 猫穴"}},
  {id:"cube",            g:"more", n:{en:"Villa The Cube"}},
  {id:"gekkouen",        g:"more", n:{en:"Gekkouen", zh:"月江苑", ja:"月江苑"}},
  {id:"station",         g:"other", n:{en:"Kawaguchiko Station", zh:"河口湖站", ja:"河口湖駅", ko:"가와구치코역", fr:"Gare de Kawaguchiko", th:"สถานีคาวากุจิโกะ"}},
  {id:"other",           g:"other", n:{en:"Other address…", zh:"其他地址…", ja:"その他の住所…", ko:"다른 주소…", fr:"Autre adresse…", th:"ที่อยู่อื่น…"}}
];
const TX_DEST = [
  {en:"Kawaguchiko Station", zh:"河口湖站", ja:"河口湖駅", ko:"가와구치코역", fr:"Gare de Kawaguchiko", th:"สถานีคาวากุจิโกะ"},
  {en:"Fujisan Station", zh:"富士山站", ja:"富士山駅", ko:"후지산역", fr:"Gare de Fujisan", th:"สถานีฟูจิซัง"},
  {en:"Chureito Pagoda", zh:"新倉山淺間公園（忠靈塔）", ja:"新倉山浅間公園（忠霊塔）", ko:"추레이토 탑 (아라쿠라야마 센겐 공원)", fr:"Pagode Chureito", th:"เจดีย์ชูเรโตะ"},
  {en:"Oshino Hakkai", zh:"忍野八海", ja:"忍野八海", ko:"오시노 핫카이", fr:"Oshino Hakkai", th:"โอชิโนะ ฮักไก"},
  {en:"Fuji-Q Highland", zh:"富士急樂園", ja:"富士急ハイランド", ko:"후지큐 하이랜드", fr:"Fuji-Q Highland", th:"ฟูจิคิว ไฮแลนด์"},
  {en:"Gotemba Premium Outlets", zh:"御殿場 Premium Outlets", ja:"御殿場プレミアム・アウトレット", ko:"고텐바 프리미엄 아웃렛", fr:"Gotemba Premium Outlets", th:"โกเทมบะ พรีเมียม เอาท์เล็ท"}
];

const TX = {
  pTag:{en:"Concierge · by request", zh:"禮賓服務・代為安排", ja:"コンシェルジュ・手配代行", ko:"컨시어지 · 요청 시 대행", fr:"Conciergerie · sur demande", th:"คอนเซียร์จ · บริการตามคำขอ"},
  pName:{en:"Taxi request", zh:"預約計程車", ja:"タクシーの予約依頼", ko:"택시 예약 요청", fr:"Réserver un taxi", th:"ขอจองแท็กซี่"},
  pDesc:{en:"Tell us when and where — we'll contact local taxi companies for you. Please request at least 24 hours ahead.", zh:"告訴我們時間與地點，我們會為您聯繫當地計程車公司。請至少提前 24 小時預約。", ja:"日時と行き先をお知らせください。地元のタクシー会社へお客様に代わって手配いたします。24時間前までのご依頼をお願いいたします。", ko:"날짜와 목적지를 알려 주시면 현지 택시 회사에 대신 연락해 드립니다. 최소 24시간 전에 요청해 주세요.", fr:"Indiquez-nous quand et où — nous contactons pour vous les compagnies de taxi locales. Merci de réserver au moins 24 heures à l'avance.", th:"แจ้งวันเวลาและจุดหมายให้เราทราบ เราจะติดต่อบริษัทแท็กซี่ในพื้นที่ให้ กรุณาแจ้งล่วงหน้าอย่างน้อย 24 ชั่วโมง"},
  pCta:{en:"Request", zh:"填寫預約", ja:"依頼する", ko:"요청하기", fr:"Demander", th:"ส่งคำขอ"},
  title:{en:"Request a taxi", zh:"預約計程車", ja:"タクシーの予約依頼", ko:"택시 예약 요청", fr:"Réserver un taxi", th:"ขอจองแท็กซี่"},
  sub:{en:"We'll contact local taxi companies on your behalf. Taxis around Lake Kawaguchi are limited, so please send your request at least 24 hours in advance.", zh:"我們會代您聯繫當地計程車公司。河口湖周邊計程車數量有限，請至少提前 24 小時送出預約。", ja:"お客様に代わって地元のタクシー会社へ手配いたします。河口湖周辺はタクシーの台数が限られているため、24時間前までにご依頼ください。", ko:"현지 택시 회사에 대신 연락해 드립니다. 가와구치코 주변은 택시 수가 적으므로 최소 24시간 전에 요청해 주세요.", fr:"Nous contactons pour vous les compagnies de taxi locales. Les taxis sont peu nombreux autour du lac Kawaguchi : merci d'envoyer votre demande au moins 24 heures à l'avance.", th:"เราจะติดต่อบริษัทแท็กซี่ในพื้นที่ให้คุณ แท็กซี่รอบทะเลสาบคาวากุจิมีจำนวนจำกัด กรุณาส่งคำขอล่วงหน้าอย่างน้อย 24 ชั่วโมง"},
  sRide:{en:"Your ride", zh:"乘車資訊", ja:"ご乗車内容", ko:"승차 정보", fr:"Votre trajet", th:"รายละเอียดการเดินทาง"},
  fFrom:{en:"Pick-up", zh:"上車地點", ja:"お迎え場所", ko:"승차 장소", fr:"Prise en charge", th:"จุดรับ"},
  fFromPh:{en:"Select your villa", zh:"請選擇您的住宿", ja:"ご宿泊先をお選びください", ko:"숙소를 선택해 주세요", fr:"Choisissez votre villa", th:"เลือกที่พักของคุณ"},
  fFromOther:{en:"Pick-up address", zh:"上車地址", ja:"お迎え先の住所", ko:"승차 주소", fr:"Adresse de prise en charge", th:"ที่อยู่จุดรับ"},
  fTo:{en:"Destination", zh:"目的地", ja:"行き先", ko:"목적지", fr:"Destination", th:"จุดหมาย"},
  fToPh:{en:"Station, restaurant name or address", zh:"車站、餐廳名稱或地址", ja:"駅名・店名・住所など", ko:"역, 식당 이름 또는 주소", fr:"Gare, nom du restaurant ou adresse", th:"สถานี ชื่อร้านอาหาร หรือที่อยู่"},
  quick:{en:"Popular", zh:"常用", ja:"よく使われる行き先", ko:"자주 가는 곳", fr:"Fréquents", th:"ยอดนิยม"},
  fDate:{en:"Date", zh:"日期", ja:"日付", ko:"날짜", fr:"Date", th:"วันที่"},
  fTime:{en:"Pick-up time", zh:"上車時間", ja:"お迎え時刻", ko:"승차 시간", fr:"Heure de prise en charge", th:"เวลารับ"},
  sParty:{en:"Passengers & luggage", zh:"乘客與行李", ja:"人数・お荷物", ko:"인원 및 짐", fr:"Passagers et bagages", th:"ผู้โดยสารและสัมภาระ"},
  fAdults:{en:"Adults", zh:"成人", ja:"大人", ko:"성인", fr:"Adultes", th:"ผู้ใหญ่"},
  fKids:{en:"Children (under 12)", zh:"兒童（12 歲以下）", ja:"お子様（12歳未満）", ko:"어린이 (12세 미만)", fr:"Enfants (moins de 12 ans)", th:"เด็ก (ต่ำกว่า 12 ปี)"},
  fBags:{en:"Large suitcases", zh:"大型行李箱", ja:"大きなスーツケース", ko:"대형 캐리어", fr:"Grandes valises", th:"กระเป๋าเดินทางใบใหญ่"},
  fSeat:{en:"Request a child seat (subject to availability)", zh:"需要兒童安全座椅（視供應情況）", ja:"チャイルドシートを希望（在庫状況によります）", ko:"카시트 요청 (가능한 경우)", fr:"Siège enfant souhaité (selon disponibilité)", th:"ต้องการคาร์ซีทสำหรับเด็ก (ขึ้นอยู่กับความพร้อม)"},
  big:{en:"For more than 4 passengers or a lot of luggage, a larger taxi or two taxis may be needed, and the fare may be higher.", zh:"超過 4 位乘客或行李較多時，可能需要大型車或兩台計程車，費用也可能較高。", ja:"5名様以上またはお荷物が多い場合は、ジャンボタクシーまたは2台での手配となり、料金が高くなることがあります。", ko:"승객이 5명 이상이거나 짐이 많으면 대형 택시 또는 택시 2대가 필요할 수 있으며 요금이 더 높아질 수 있습니다.", fr:"Au-delà de 4 passagers ou avec beaucoup de bagages, un grand taxi ou deux taxis peuvent être nécessaires, et le tarif peut être plus élevé.", th:"หากมีผู้โดยสารเกิน 4 คนหรือมีสัมภาระมาก อาจต้องใช้รถคันใหญ่หรือแท็กซี่ 2 คัน และค่าโดยสารอาจสูงขึ้น"},
  sYou:{en:"Your details", zh:"您的資料", ja:"お客様情報", ko:"고객 정보", fr:"Vos coordonnées", th:"ข้อมูลของคุณ"},
  fName:{en:"Name", zh:"姓名", ja:"お名前", ko:"성함", fr:"Nom", th:"ชื่อ"},
  fMail:{en:"Email", zh:"電子郵件", ja:"メールアドレス", ko:"이메일", fr:"E-mail", th:"อีเมล"},
  fMailHint:{en:"We'll send your confirmation here.", zh:"確認信將寄到這個信箱。", ja:"受付確認メールをお送りします。", ko:"확인 메일을 이 주소로 보내 드립니다.", fr:"Votre confirmation sera envoyée à cette adresse.", th:"เราจะส่งอีเมลยืนยันไปที่อีเมลนี้"},
  fPhone:{en:"Phone / WhatsApp", zh:"電話／WhatsApp", ja:"電話番号 / WhatsApp", ko:"전화 / WhatsApp", fr:"Téléphone / WhatsApp", th:"โทรศัพท์ / WhatsApp"},
  optional:{en:"(optional)", zh:"（選填）", ja:"（任意）", ko:"(선택)", fr:"(facultatif)", th:"(ไม่บังคับ)"},
  fNote:{en:"Notes (return trip, train or flight time, etc.)", zh:"備註（回程、電車或航班時間等）", ja:"備考（帰りのご希望、電車・飛行機の時刻など）", ko:"메모 (귀가편, 기차·항공편 시간 등)", fr:"Remarques (retour, horaire de train ou de vol, etc.)", th:"หมายเหตุ (เที่ยวกลับ เวลารถไฟหรือเที่ยวบิน ฯลฯ)"},
  warn24:{en:"Your pick-up is less than 24 hours away. Taxis here usually need to be booked at least 24 hours ahead, so this request is very likely not to be fulfilled. We will still do our best.", zh:"距離上車時間不到 24 小時。此地區計程車通常需提前 24 小時預約，本次預約極有可能無法成功，但我們仍會盡力為您安排。", ja:"ご乗車まで24時間を切っています。この地域のタクシーは通常24時間前までの予約が必要なため、今回のご依頼はお受けできない可能性が非常に高いです。可能な限り手配を試みます。", ko:"승차까지 24시간이 채 남지 않았습니다. 이 지역 택시는 보통 24시간 전에 예약해야 하므로 이번 요청은 성사되지 않을 가능성이 매우 높습니다. 그래도 최선을 다해 보겠습니다.", fr:"Votre prise en charge a lieu dans moins de 24 heures. Ici, les taxis doivent généralement être réservés au moins 24 heures à l'avance : cette demande a donc très peu de chances d'aboutir. Nous ferons tout de même de notre mieux.", th:"เหลือเวลาไม่ถึง 24 ชั่วโมงก่อนเวลารับ โดยปกติแท็กซี่ในพื้นที่นี้ต้องจองล่วงหน้าอย่างน้อย 24 ชั่วโมง คำขอนี้จึงมีโอกาสสูงมากที่จะไม่สำเร็จ แต่เราจะพยายามอย่างเต็มที่"},
  ack24:{en:"I understand that a booking within 24 hours is very unlikely to be confirmed.", zh:"我了解 24 小時內的預約極有可能無法成功。", ja:"24時間以内のご依頼は手配できない可能性が高いことを理解しました。", ko:"24시간 이내 요청은 예약이 어려울 가능성이 높다는 것을 이해했습니다.", fr:"Je comprends qu'une réservation à moins de 24 heures a très peu de chances d'être confirmée.", th:"ฉันเข้าใจว่าคำขอภายใน 24 ชั่วโมงมีโอกาสสูงที่จะจองไม่สำเร็จ"},
  hoursLeft:{en:"About {h} hours from now", zh:"距離現在約 {h} 小時", ja:"現在から約{h}時間後", ko:"지금으로부터 약 {h}시간 후", fr:"Dans environ {h} heures", th:"อีกประมาณ {h} ชั่วโมง"},
  ePast:{en:"Please choose a future date and time.", zh:"請選擇未來的日期與時間。", ja:"これからの日時をお選びください。", ko:"앞으로의 날짜와 시간을 선택해 주세요.", fr:"Veuillez choisir une date et une heure à venir.", th:"กรุณาเลือกวันและเวลาในอนาคต"},
  eFar:{en:"Please choose a date within the next 90 days.", zh:"請選擇 90 天內的日期。", ja:"90日以内の日付をお選びください。", ko:"90일 이내의 날짜를 선택해 주세요.", fr:"Veuillez choisir une date dans les 90 prochains jours.", th:"กรุณาเลือกวันที่ภายใน 90 วัน"},
  eFrom:{en:"Please choose a pick-up location.", zh:"請選擇上車地點。", ja:"お迎え場所をお選びください。", ko:"승차 장소를 선택해 주세요.", fr:"Veuillez choisir un lieu de prise en charge.", th:"กรุณาเลือกจุดรับ"},
  eFromOther:{en:"Please enter the pick-up address.", zh:"請填寫上車地址。", ja:"お迎え先の住所をご入力ください。", ko:"승차 주소를 입력해 주세요.", fr:"Veuillez saisir l'adresse de prise en charge.", th:"กรุณากรอกที่อยู่จุดรับ"},
  eTo:{en:"Please enter a destination.", zh:"請填寫目的地。", ja:"行き先をご入力ください。", ko:"목적지를 입력해 주세요.", fr:"Veuillez indiquer une destination.", th:"กรุณากรอกจุดหมาย"},
  eDate:{en:"Please choose a date and time.", zh:"請選擇日期與時間。", ja:"日付と時刻をお選びください。", ko:"날짜와 시간을 선택해 주세요.", fr:"Veuillez choisir une date et une heure.", th:"กรุณาเลือกวันและเวลา"},
  eName:{en:"Please enter your name.", zh:"請填寫姓名。", ja:"お名前をご入力ください。", ko:"성함을 입력해 주세요.", fr:"Veuillez saisir votre nom.", th:"กรุณากรอกชื่อ"},
  eMail:{en:"Please enter a valid email address.", zh:"請填寫有效的電子郵件。", ja:"有効なメールアドレスをご入力ください。", ko:"올바른 이메일 주소를 입력해 주세요.", fr:"Veuillez saisir une adresse e-mail valide.", th:"กรุณากรอกอีเมลที่ถูกต้อง"},
  eAck:{en:"Please tick the box above to continue.", zh:"請勾選上方確認欄後再送出。", ja:"上の確認欄にチェックを入れてください。", ko:"위의 확인란에 체크해 주세요.", fr:"Veuillez cocher la case ci-dessus pour continuer.", th:"กรุณาทำเครื่องหมายในช่องด้านบนเพื่อดำเนินการต่อ"},
  eFix:{en:"Please check the highlighted fields.", zh:"請檢查標示的欄位。", ja:"赤く表示された項目をご確認ください。", ko:"표시된 항목을 확인해 주세요.", fr:"Veuillez vérifier les champs signalés.", th:"กรุณาตรวจสอบช่องที่ไฮไลต์"},
  send:{en:"Send request", zh:"送出預約", ja:"依頼を送信", ko:"요청 보내기", fr:"Envoyer la demande", th:"ส่งคำขอ"},
  sending:{en:"Sending…", zh:"傳送中…", ja:"送信中…", ko:"보내는 중…", fr:"Envoi…", th:"กำลังส่ง…"},
  doneT:{en:"Request sent", zh:"預約已送出", ja:"ご依頼を受け付けました", ko:"요청이 접수되었습니다", fr:"Demande envoyée", th:"ส่งคำขอแล้ว"},
  doneP:{en:"Thank you. We have received your taxi request and sent a confirmation to {email}. We will contact taxi companies on your behalf and let you know by email once a taxi is arranged.", zh:"謝謝您！我們已收到您的計程車預約，確認信已寄至 {email}。我們會代您聯繫計程車公司，安排完成後以電子郵件通知您。", ja:"ありがとうございます。タクシーのご依頼を受け付け、確認メールを {email} にお送りしました。お客様に代わってタクシー会社へ手配し、手配が完了しましたらメールでお知らせいたします。", ko:"감사합니다. 택시 요청이 접수되었으며 확인 메일을 {email}(으)로 보내 드렸습니다. 택시 회사에 대신 연락하여 배차가 확정되면 이메일로 알려 드리겠습니다.", fr:"Merci ! Nous avons bien reçu votre demande de taxi et envoyé une confirmation à {email}. Nous contactons les compagnies de taxi pour vous et vous informerons par e-mail dès qu'un taxi sera réservé.", th:"ขอบคุณค่ะ เราได้รับคำขอแท็กซี่ของคุณแล้ว และส่งอีเมลยืนยันไปที่ {email} เราจะติดต่อบริษัทแท็กซี่ให้ และแจ้งทางอีเมลเมื่อจัดรถได้แล้ว"},
  doneNo:{en:"Please note: this is a request only. We will do our best, but we cannot guarantee that a taxi will be available.", zh:"請注意：這只是預約請求。我們會盡力安排，但無法保證一定能預約成功。", ja:"ご注意：こちらはご依頼の受付です。手配に努めますが、タクシーの確保をお約束するものではありません。", ko:"참고: 이것은 요청 접수이며, 최선을 다하겠지만 택시 배차를 보장해 드릴 수는 없습니다.", fr:"Attention : il s'agit d'une simple demande. Nous ferons de notre mieux, mais nous ne pouvons pas garantir la disponibilité d'un taxi.", th:"โปรดทราบ: นี่เป็นเพียงคำขอ เราจะพยายามอย่างเต็มที่ แต่ไม่สามารถรับประกันว่าจะมีแท็กซี่ว่าง"},
  doneSpam:{en:"Can't find the email? Please check your spam folder.", zh:"沒收到信？請檢查垃圾郵件匣。", ja:"メールが届かない場合は、迷惑メールフォルダをご確認ください。", ko:"메일이 보이지 않으면 스팸함을 확인해 주세요.", fr:"Vous ne trouvez pas l'e-mail ? Vérifiez vos courriers indésirables.", th:"ไม่พบอีเมล? กรุณาตรวจสอบโฟลเดอร์สแปม"},
  ask:{en:"Questions during your stay? Message us directly:", zh:"住宿期間有任何問題，歡迎直接聯繫我們：", ja:"ご滞在中のご質問は、こちらからお気軽にご連絡ください：", ko:"숙박 중 문의 사항은 아래로 바로 연락해 주세요:", fr:"Une question pendant votre séjour ? Écrivez-nous directement :", th:"มีคำถามระหว่างการเข้าพัก ติดต่อเราได้โดยตรง:"},
  again:{en:"Make another request", zh:"再預約一趟", ja:"別のご依頼をする", ko:"다른 요청하기", fr:"Faire une autre demande", th:"ส่งคำขออื่น"},
  failT:{en:"We couldn't send your request", zh:"預約未能送出", ja:"送信できませんでした", ko:"요청을 보내지 못했습니다", fr:"Votre demande n'a pas pu être envoyée", th:"ไม่สามารถส่งคำขอได้"},
  failP:{en:"Please try again in a moment, or send the same details to our staff directly:", zh:"請稍後再試，或直接將相同內容傳給我們的工作人員：", ja:"しばらくしてから再度お試しいただくか、同じ内容をスタッフへ直接お送りください：", ko:"잠시 후 다시 시도하시거나 같은 내용을 직원에게 직접 보내 주세요:", fr:"Réessayez dans un instant, ou envoyez les mêmes informations directement à notre équipe :", th:"กรุณาลองใหม่อีกครั้ง หรือส่งรายละเอียดเดียวกันถึงพนักงานโดยตรง:"},
  wa:{en:"Send via WhatsApp", zh:"用 WhatsApp 傳送", ja:"WhatsApp で送る", ko:"WhatsApp으로 보내기", fr:"Envoyer via WhatsApp", th:"ส่งทาง WhatsApp"},
  mail:{en:"Send by email", zh:"用電子郵件傳送", ja:"メールで送る", ko:"이메일로 보내기", fr:"Envoyer par e-mail", th:"ส่งทางอีเมล"},
  code:{en:"Request no.", zh:"預約編號", ja:"受付番号", ko:"요청 번호", fr:"N° de demande", th:"หมายเลขคำขอ"},
  lWhen:{en:"When", zh:"時間", ja:"日時", ko:"일시", fr:"Quand", th:"วันเวลา"},
  lFrom:{en:"From", zh:"出發", ja:"出発", ko:"출발", fr:"Départ", th:"จาก"},
  lTo:{en:"To", zh:"前往", ja:"行き先", ko:"도착", fr:"Arrivée", th:"ไปที่"},
  lPax:{en:"Passengers", zh:"乘客", ja:"人数", ko:"인원", fr:"Passagers", th:"ผู้โดยสาร"},
  lBags:{en:"Large suitcases", zh:"大型行李", ja:"大きな荷物", ko:"대형 짐", fr:"Grandes valises", th:"กระเป๋าใบใหญ่"},
  paxFmt:{en:"{a} adults, {c} children", zh:"成人 {a}・兒童 {c}", ja:"大人 {a}名・お子様 {c}名", ko:"성인 {a}명, 어린이 {c}명", fr:"{a} adultes, {c} enfants", th:"ผู้ใหญ่ {a} คน เด็ก {c} คน"},
  nT:{en:"About this service", zh:"服務說明", ja:"ご案内", ko:"서비스 안내", fr:"À propos de ce service", th:"เกี่ยวกับบริการนี้"},
  n1:{en:"Anno Villas contacts taxi companies as a courtesy on your behalf. The ride is provided by the taxi company, which sets the fare, availability and conditions.", zh:"Anno Villas 僅代為聯繫計程車公司。乘車服務由計程車公司提供，車資、車輛供應與相關條件均以該公司為準。", ja:"Anno Villas はお客様に代わってタクシー会社へ連絡する手配サービスです。運送はタクシー会社が行い、運賃・配車可否・条件は各社の定めによります。", ko:"Anno Villas는 고객님을 대신해 택시 회사에 연락해 드리는 서비스입니다. 운행은 택시 회사가 담당하며 요금, 배차 여부 및 조건은 해당 회사의 기준을 따릅니다.", fr:"Anno Villas contacte les compagnies de taxi pour vous, à titre de service. Le trajet est assuré par la compagnie de taxi, qui fixe le tarif, la disponibilité et les conditions.", th:"Anno Villas ติดต่อบริษัทแท็กซี่แทนคุณเพื่ออำนวยความสะดวก การเดินทางให้บริการโดยบริษัทแท็กซี่ ซึ่งเป็นผู้กำหนดค่าโดยสาร ความพร้อมของรถ และเงื่อนไขต่าง ๆ"},
  n2:{en:"Taxis are especially hard to book during holidays, local events, and early morning or late at night.", zh:"連假、當地活動期間以及清晨、深夜時段，計程車特別難預約。", ja:"連休・地域のイベント時や、早朝・深夜は特にタクシーの手配が難しくなります。", ko:"연휴, 지역 행사 기간, 이른 아침이나 늦은 밤에는 택시 예약이 특히 어렵습니다.", fr:"Les taxis sont particulièrement difficiles à réserver pendant les vacances, les événements locaux, tôt le matin et tard le soir.", th:"ช่วงวันหยุดยาว งานเทศกาลในท้องถิ่น และช่วงเช้าตรู่หรือดึก จะจองแท็กซี่ได้ยากเป็นพิเศษ"},
  n3:{en:"To change or cancel, reply to your confirmation email or contact our staff as early as possible.", zh:"如需變更或取消，請直接回覆確認信，或儘早聯繫我們的工作人員。", ja:"変更・キャンセルは、確認メールへのご返信またはスタッフまで、お早めにご連絡ください。", ko:"변경 또는 취소는 확인 메일에 회신하시거나 가능한 한 빨리 직원에게 연락해 주세요.", fr:"Pour modifier ou annuler, répondez à l'e-mail de confirmation ou contactez notre équipe au plus tôt.", th:"หากต้องการเปลี่ยนแปลงหรือยกเลิก กรุณาตอบกลับอีเมลยืนยัน หรือติดต่อพนักงานโดยเร็วที่สุด"}
};

const TAXI = (()=>{
  const tx = k => (TX[k]||{})[LANG] || (TX[k]||{}).en || "";
  const nm = o => o[LANG] || o.en;
  const esc = s => String(s).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const MAX_DAYS = 90;
  const st = {adults:2, kids:0, bags:0, sent:false, fromPreset:null};
  try{ const f = new URLSearchParams(location.search).get("from"); if(TX_PLACES.some(p=>p.id===f)) st.fromPreset = f; }catch(e){}

  /* --- time: always Japan time, whatever the phone's timezone --- */
  function jstNowParts(){
    const d = new Date(Date.now() + 9*3600e3);
    return {date: d.toISOString().slice(0,10), time: d.toISOString().slice(11,16)};
  }
  function pickupMs(date, time){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date||"") || !/^\d{2}:\d{2}$/.test(time||"")) return null;
    const [y,m,d] = date.split("-").map(Number), [hh,mm] = time.split(":").map(Number);
    return Date.UTC(y, m-1, d, hh-9, mm);
  }
  function hoursAhead(){ const ms = pickupMs($("#txDate").value, $("#txTime").value); return ms===null ? null : (ms - Date.now())/3600e3; }

  /* --- home card (sits above the external partner card) --- */
  function renderCard(){
    const box = $("#taxiEntry"); if(!box) return;
    box.innerHTML = `
      <p class="partner-tag">${tx("pTag")}</p>
      <button type="button" class="partner-card taxi-card" id="txOpen">
        <span class="partner-ic taxi-ic" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9h12l1.5 4h-15z"/><path d="M8 32v-8l4.5-9.5A3 3 0 0 1 15.2 13h17.6a3 3 0 0 1 2.7 1.5L40 24v8"/><path d="M5 32h38v5H5z"/><circle cx="14" cy="28" r="2"/><circle cx="34" cy="28" r="2"/><path d="M9 24h30M11 37v3M37 37v3"/></svg></span>
        <span class="partner-body">
          <span class="partner-name">${tx("pName")}</span>
          <span class="partner-desc">${tx("pDesc")}</span>
        </span>
        <span class="partner-cta taxi-cta">${tx("pCta")} →</span>
      </button>`;
    $("#txOpen").onclick = ()=> setMode("taxi");
  }

  function placeOptions(){
    const groups = ["sankando","newphase","more","other"];
    return `<option value="">${esc(tx("fFromPh"))}</option>` + groups.map(g=>
      `<optgroup label="${esc(nm(TX_GROUPS[g]))}">` +
      TX_PLACES.filter(p=>p.g===g).map(p=>`<option value="${p.id}">${esc(nm(p.n))}</option>`).join("") +
      `</optgroup>`).join("");
  }
  const stepper = (id, label, min, max) => `
    <div class="tx-step">
      <span class="tx-step-l">${label}</span>
      <span class="qty-ctrl"><button type="button" class="qty-btn" data-k="${id}" data-d="-1" aria-label="−">−</button><span class="qty-num" id="tx_${id}">${st[id]}</span><button type="button" class="qty-btn" data-k="${id}" data-d="1" aria-label="+">+</button></span>
    </div>`;

  /* --- form view --- */
  function renderForm(){
    const v = $("#taxiView"); if(!v) return;
    const keep = {};
    ["txFrom","txFromOther","txTo","txDate","txTime","txName","txMail","txPhone","txNote"].forEach(id=>{ const el=$("#"+id); if(el) keep[id]=el.value; });
    const seatWas = $("#txSeat") ? $("#txSeat").checked : false;
    const now = jstNowParts();
    const maxD = new Date(Date.now() + 9*3600e3 + MAX_DAYS*864e5).toISOString().slice(0,10);
    v.innerHTML = `
      <button class="back-btn" id="txBack">← <span>${esc(t("back"))}</span></button>
      <div id="txForm">
      <div class="tx-hero">
        <h2 class="home-title" style="margin-top:14px">${tx("title")}</h2>
        <p class="home-sub">${tx("sub")}</p>
      </div>

      <section class="step">
        <div class="step-head"><span class="step-dot">1</span><h2>${tx("sRide")}</h2></div>
        <div class="form-card">
          <div class="field" id="wTxFrom">
            <label>${tx("fFrom")} <span class="req">*</span></label>
            <select id="txFrom">${placeOptions()}</select>
            <p class="field-err">${tx("eFrom")}</p>
          </div>
          <div class="field" id="wTxFromOther" style="display:none">
            <label>${tx("fFromOther")} <span class="req">*</span></label>
            <input type="text" id="txFromOther" maxlength="200" autocomplete="street-address">
            <p class="field-err">${tx("eFromOther")}</p>
          </div>
          <div class="field" id="wTxTo">
            <label>${tx("fTo")} <span class="req">*</span></label>
            <input type="text" id="txTo" maxlength="200" placeholder="${esc(tx("fToPh"))}" enterkeyhint="next">
            <p class="field-err">${tx("eTo")}</p>
            <div class="tx-chips" aria-label="${esc(tx("quick"))}">
              ${TX_DEST.map((d,i)=>`<button type="button" class="tx-chip" data-i="${i}">${esc(nm(d))}</button>`).join("")}
            </div>
          </div>
          <div class="row2">
            <div class="field" id="wTxDate">
              <label>${tx("fDate")} <span class="req">*</span></label>
              <input type="date" id="txDate" min="${now.date}" max="${maxD}">
            </div>
            <div class="field" id="wTxTime">
              <label>${tx("fTime")} <span class="req">*</span></label>
              <input type="time" id="txTime" step="300">
            </div>
          </div>
          <p class="field-err tx-when-err" id="txWhenErr"></p>
          <p class="tx-left" id="txLeft"></p>
          <div class="tx-warn" id="txWarn" role="alert">
            <p>⚠️ ${tx("warn24")}</p>
            <label class="svc-check" id="txAckWrap"><input type="checkbox" id="txAck"><span>${tx("ack24")}</span></label>
          </div>
        </div>
      </section>

      <section class="step">
        <div class="step-head"><span class="step-dot">2</span><h2>${tx("sParty")}</h2></div>
        <div class="form-card tx-party">
          ${stepper("adults", tx("fAdults"), 1, 20)}
          ${stepper("kids", tx("fKids"), 0, 10)}
          <label class="svc-check" id="txSeatWrap" style="display:none"><input type="checkbox" id="txSeat"><span>${tx("fSeat")}</span></label>
          ${stepper("bags", tx("fBags"), 0, 20)}
          <p class="svc-note" id="txBig" style="display:none">${tx("big")}</p>
        </div>
      </section>

      <section class="step">
        <div class="step-head"><span class="step-dot">3</span><h2>${tx("sYou")}</h2></div>
        <div class="form-card">
          <div class="field" id="wTxName">
            <label>${tx("fName")} <span class="req">*</span></label>
            <input type="text" id="txName" maxlength="80" autocomplete="name" enterkeyhint="next">
            <p class="field-err">${tx("eName")}</p>
          </div>
          <div class="field" id="wTxMail">
            <label>${tx("fMail")} <span class="req">*</span></label>
            <input type="email" id="txMail" maxlength="120" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="you@example.com">
            <p class="field-err">${tx("eMail")}</p>
            <p class="tx-hint">${tx("fMailHint")}</p>
          </div>
          <div class="field">
            <label>${tx("fPhone")} <span class="opt-tag">${tx("optional")}</span></label>
            <input type="tel" id="txPhone" maxlength="40" autocomplete="tel" inputmode="tel">
          </div>
          <div class="field tx-hp" aria-hidden="true"><label>Website</label><input type="text" id="txWeb" tabindex="-1" autocomplete="off"></div>
          <div class="field" style="margin-bottom:0">
            <label>${tx("fNote")} <span class="opt-tag">${tx("optional")}</span></label>
            <textarea id="txNote" maxlength="1000"></textarea>
          </div>
        </div>
        <button class="gen-btn" id="txSend">${tx("send")}</button>
        <p class="err" id="txErr"></p>
      </section>

      <section class="legal tx-legal">
        <h4>${tx("nT")}</h4>
        <p>${tx("n1")}</p><p>${tx("n2")}</p><p>${tx("n3")}</p>
      </section>
      </div>
      <div id="txDone" style="display:none"></div>`;

    Object.entries(keep).forEach(([id,val])=>{ const el=$("#"+id); if(el && val!=null) el.value = val; });
    if(!keep.txFrom && st.fromPreset) $("#txFrom").value = st.fromPreset;
    $("#txSeat").checked = seatWas;
    bind();
    refresh();
  }

  function bind(){
    $("#txBack").onclick = ()=> setMode(null);
    $("#txFrom").onchange = ()=>{ refresh(); clearErr("#wTxFrom"); };
    $("#txFromOther").oninput = ()=> clearErr("#wTxFromOther");
    $("#txTo").oninput = ()=> clearErr("#wTxTo");
    ["#txDate","#txTime"].forEach(s=>{ $(s).addEventListener("input", refresh); $(s).addEventListener("change", refresh); });
    $("#txName").oninput = ()=> clearErr("#wTxName");
    $("#txMail").oninput = ()=> clearErr("#wTxMail");
    $("#txAck").onchange = ()=> $("#txAckWrap").classList.toggle("on", $("#txAck").checked);
    $("#txSeat").onchange = ()=> $("#txSeatWrap").classList.toggle("on", $("#txSeat").checked);
    document.querySelectorAll("#taxiView .tx-chip").forEach(b=>{
      b.onclick = ()=>{
        const d = TX_DEST[+b.dataset.i];
        $("#txTo").value = (LANG==="ja" || nm(d)===d.ja) ? d.ja : `${nm(d)} / ${d.ja}`;
        clearErr("#wTxTo");
      };
    });
    document.querySelectorAll("#taxiView .qty-btn").forEach(b=>{
      b.onclick = ()=>{
        const k = b.dataset.k, lim = {adults:[1,20], kids:[0,10], bags:[0,20]}[k];
        st[k] = Math.max(lim[0], Math.min(lim[1], st[k] + (+b.dataset.d)));
        $("#tx_"+k).textContent = st[k];
        refresh();
      };
    });
    $("#txSend").onclick = submit;
  }
  const clearErr = w => $(w).classList.remove("invalid");

  function refresh(){
    if(!$("#txFrom")) return;
    $("#wTxFromOther").style.display = $("#txFrom").value==="other" ? "block" : "none";
    $("#txSeatWrap").style.display = st.kids>0 ? "flex" : "none";
    $("#txBig").style.display = (st.adults+st.kids>4 || st.bags>3) ? "block" : "none";
    const h = hoursAhead(), left = $("#txLeft"), we = $("#txWhenErr");
    we.style.display = "none";
    left.textContent = "";
    $("#txWarn").classList.remove("show");
    if(h===null) return;
    if(h <= 0){ we.textContent = tx("ePast"); we.style.display = "block"; return; }
    if(h > MAX_DAYS*24){ we.textContent = tx("eFar"); we.style.display = "block"; return; }
    left.textContent = tx("hoursLeft").replace("{h}", h < 10 ? Math.max(1, Math.round(h*2)/2) : Math.round(h));
    if(h < 24) $("#txWarn").classList.add("show");
  }

  function collect(){
    const fromId = $("#txFrom").value;
    const place = TX_PLACES.find(p=>p.id===fromId);
    return {
      lang: LANG,
      from: fromId,
      fromLabel: place ? ((place.g==="sankando" || place.g==="newphase") ? nm(TX_GROUPS[place.g]) + " " : "") + nm(place.n) : "",
      fromOther: $("#txFromOther").value.trim(),
      to: $("#txTo").value.trim(),
      date: $("#txDate").value, time: $("#txTime").value,
      adults: st.adults, kids: st.kids, bags: st.bags,
      childSeat: st.kids>0 && $("#txSeat").checked,
      name: $("#txName").value.trim(), email: $("#txMail").value.trim(),
      phone: $("#txPhone").value.trim(), note: $("#txNote").value.trim(),
      ack24: $("#txAck").checked,
      website: $("#txWeb").value,          /* honeypot: real guests never see this field */
      elapsed: Date.now() - openedAt
    };
  }

  function validate(d){
    let first = null;
    const bad = (w, focus)=>{ $(w).classList.add("invalid"); if(!first) first = focus || w; };
    if(!d.from) bad("#wTxFrom", "#txFrom");
    if(d.from==="other" && !d.fromOther) bad("#wTxFromOther", "#txFromOther");
    if(!d.to) bad("#wTxTo", "#txTo");
    const h = hoursAhead();
    if(h===null){ const we=$("#txWhenErr"); we.textContent = tx("eDate"); we.style.display="block"; if(!first) first="#txDate"; }
    else if(h<=0 || h>MAX_DAYS*24){ if(!first) first="#txDate"; }
    if(!d.name) bad("#wTxName", "#txName");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) bad("#wTxMail", "#txMail");
    const needAck = h!==null && h>0 && h<24 && !d.ack24;
    if(needAck){ $("#txAckWrap").classList.add("need"); if(!first) first="#txAckWrap"; }
    return {first, needAck};
  }

  let openedAt = Date.now(), busy = false;
  async function submit(){
    if(busy) return;
    const err = $("#txErr"); err.style.display = "none";
    $("#txAckWrap").classList.remove("need");
    const d = collect();
    const {first, needAck} = validate(d);
    if(first){
      err.textContent = needAck && document.querySelectorAll("#taxiView .field.invalid").length===0 ? tx("eAck") : tx("eFix");
      err.style.display = "block";
      const el = $(first); if(el){ el.scrollIntoView({behavior:"smooth", block:"center"}); if(el.focus && el.tagName!=="LABEL") setTimeout(()=>el.focus({preventScroll:true}), 350); }
      return;
    }
    busy = true;
    const btn = $("#txSend"); btn.textContent = tx("sending"); btn.disabled = true;
    try{
      const r = await fetch("/api/taxi", {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(d)});
      const j = await r.json().catch(()=>({}));
      if(!r.ok || !j.ok) throw new Error(j.error || ("HTTP "+r.status));
      showDone(d, j);
    }catch(e){
      showFail(d);
    }finally{
      busy = false; btn.textContent = tx("send"); btn.disabled = false;
    }
  }

  function summaryRows(d){
    const from = d.from==="other" ? d.fromOther : d.fromLabel;
    const rows = [
      [tx("lWhen"), `${d.date} ${d.time}`],
      [tx("lFrom"), from], [tx("lTo"), d.to],
      [tx("lPax"), tx("paxFmt").replace("{a}", d.adults).replace("{c}", d.kids)],
      [tx("lBags"), String(d.bags)]
    ];
    return rows;
  }
  function plainText(d){
    return ["Taxi request — Anno Villas", ...summaryRows(d).map(([k,v])=>`${k}: ${v}`),
      d.childSeat ? tx("fSeat") : "", `${tx("fName")}: ${d.name}`, `${tx("fMail")}: ${d.email}`,
      d.phone ? `${tx("fPhone")}: ${d.phone}` : "", d.note ? `${tx("fNote")}: ${d.note}` : ""].filter(Boolean).join("\n");
  }

  function showDone(d, j){
    st.sent = true;
    const h = hoursAhead();
    $("#txForm").style.display = "none";
    const box = $("#txDone");
    box.innerHTML = `
      <div class="ticket tx-ticket">
        <div class="ticket-top">
          <div class="t-eyebrow">Anno Villas · Taxi</div>
          <h3>${tx("doneT")}</h3>
          <div class="code">${esc(j.code || "—")}</div>
        </div>
        <div class="ticket-perf"></div>
        <div class="ticket-body">
          ${summaryRows(d).map(([k,v])=>`<div class="t-row"><span class="t-key">${esc(k)}</span><span class="t-val">${esc(v)}</span></div>`).join("")}
          <div class="t-note">${esc(tx("doneP").replace("{email}", d.email))}</div>
          ${(j.urgent || (h!==null && h<24)) ? `<div class="tx-warn show" style="margin-top:12px"><p>⚠️ ${tx("warn24")}</p></div>` : ""}
          <p class="tx-done-no">${tx("doneNo")}</p>
          <p class="tx-hint" style="text-align:center;margin-top:10px">${tx("doneSpam")}</p>
          <p class="tx-ask">${tx("ask")}</p>
          <span class="svc-cta tx-contact"><a class="wa" href="https://wa.me/qr/M7M76S2GDQZ2C1" target="_blank" rel="noopener">WhatsApp</a><a class="wa tx-line" href="https://line.me/ti/p/ZwUt3X_K7-" target="_blank" rel="noopener">LINE</a></span>
        </div>
      </div>
      <div class="after-btns"><button class="btn-reset" id="txAgain">${tx("again")}</button></div>`;
    $("#txAgain").onclick = ()=>{ st.sent=false; ["#txTo","#txNote","#txDate","#txTime"].forEach(s=>$(s).value=""); $("#txAck").checked=false; $("#txDone").style.display="none"; $("#txForm").style.display="block"; refresh(); window.scrollTo({top:0,behavior:"smooth"}); };
    box.style.display = "block";
    window.scrollTo({top:0, behavior:"smooth"});
  }

  function showFail(d){
    const err = $("#txErr");
    const text = plainText(d);
    const c = (typeof SHOP_CONTACT!=="undefined") ? SHOP_CONTACT : {whatsapp:"819091066569", email:"cs@annovillas.com"};
    err.innerHTML = `<b>${esc(tx("failT"))}</b><br>${esc(tx("failP"))}
      <span class="svc-cta" style="margin-top:10px"><a class="wa" href="https://wa.me/${c.whatsapp}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${esc(tx("wa"))}</a><a class="ml" href="mailto:${c.email}?subject=${encodeURIComponent("Taxi request — Anno Villas")}&body=${encodeURIComponent(text)}">${esc(tx("mail"))}</a></span>`;
    err.style.display = "block";
    err.scrollIntoView({behavior:"smooth", block:"center"});
  }

  return {
    lang(){ renderCard(); if($("#taxiView") && $("#taxiView").innerHTML && !st.sent) renderForm(); else if(st.sent){ /* keep the done screen */ } },
    open(){ if(!st.sent){ openedAt = Date.now(); renderForm(); } },
    renderCard
  };
})();
