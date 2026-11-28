/* Ekran „Kierowca” i dodatki (2026-11-29):
   - „Utknąłem” – przyciski [data-utknalem]: lokalizacja GPS → gotowy SMS do pomocy drogowej z linkiem do mapy
   - słownik kontrolek ([data-kontrolki])
   - przypomnienie o serwisie ([data-przypomnienie]) → plik .ics / Kalendarz Google
   - checklisty przed zimą / wakacjami ([data-checklisty]) – zaznaczenia w localStorage
   - status naprawy ([data-status]) – arkusz Google jako CSV (SITE_CONFIG.statusNaprawyUrl), puste = tryb pokazowy
   - przed/po ([data-przedpo] na ekranie Warsztat) – SITE_CONFIG.przedPo, puste = przykład z rysunkiem
   UWAGA: opisy kontrolek i interwały serwisowe to ogólne wskazówki – do przejrzenia z mechanikiem. */
(() => {
  const cfg = window.SITE_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const czesc = (nazwa, fn) => { try { fn(); } catch (e) { console.error(`[kierowca: ${nazwa}]`, e); } };
  const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ik = id => `<svg aria-hidden="true"><use href="#ik-${id}"/></svg>`;
  // „Umów wizytę” z wybraną usługą (ten sam mechanizm co okienka usług)
  const wybierzPakiet = id => {
    window.REZ_PAKIET = id;
    const b = document.querySelector(`#booking [data-pak="${CSS.escape(id)}"]`);
    if (b && !b.classList.contains("is-active")) b.click();
  };
  document.addEventListener("click", e => {
    const a = e.target.closest("#kierowca a[data-pakiet]");
    if (a) wybierzPakiet(a.dataset.pakiet);
  });

  /* ---------- Utknąłem: SMS z lokalizacją ---------- */
  czesc("utknalem", () => {
    const sms = (tel, tekst) => `sms:${tel}?&body=${encodeURIComponent(tekst)}`;
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-utknalem]");
      if (!b) return;
      const tel = b.dataset.tel || "";
      const bezGps = "Dzień dobry, potrzebuję pomocy drogowej. Nie udało się pobrać lokalizacji – jestem w miejscu: ";
      if (!navigator.geolocation) { location.href = sms(tel, bezGps); return; }
      const napis = b.querySelector("b") || b;
      const stary = napis.innerHTML;
      napis.textContent = "Ustalam położenie…";
      b.disabled = true;
      const koniec = () => { napis.innerHTML = stary; b.disabled = false; };
      navigator.geolocation.getCurrentPosition(p => {
        const { latitude: la, longitude: lo, accuracy: acc } = p.coords;
        const tekst = `Dzień dobry, potrzebuję pomocy drogowej. Jestem tutaj: https://maps.google.com/?q=${la.toFixed(6)},${lo.toFixed(6)} (dokładność ok. ${Math.round(acc)} m). Auto: `;
        koniec();
        location.href = sms(tel, tekst);
      }, () => { koniec(); location.href = sms(tel, bezGps); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
  });

  /* ---------- słownik kontrolek ---------- */
  czesc("kontrolki", () => {
    const box = $("[data-kontrolki]");
    if (!box) return;
    const tel = box.dataset.tel, telTxt = box.dataset.telTxt;
    const IK = {
      olej: '<path d="M3 9h4l2-2h6l5 3-6 8H5a2 2 0 0 1-2-2zM7 9V7M5 5h4"/><path d="M21 15.5c0 1-.7 1.8-1.5 1.8S18 16.5 18 15.5c0-1 1.5-3 1.5-3s1.5 2 1.5 3z"/>',
      temp: '<path d="M12 3v10M12 5h2.5M12 8h2.5M12 11h2.5"/><circle cx="12" cy="15.5" r="2.6"/><path d="M3 20.5c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 3 1.2 4.5 0"/>',
      akumulator: '<rect x="3" y="7" width="18" height="12" rx="1.5"/><path d="M6.5 7V5h3v2M14.5 7V5h3v2M6.5 13h3.5M14 13h3.5M15.75 11.25v3.5"/>',
      hamulce: '<circle cx="12" cy="12" r="6.5"/><path d="M4.5 5.5a9.5 9.5 0 0 0 0 13M19.5 5.5a9.5 9.5 0 0 1 0 13M12 8.5v4.2M12 15.6v.1"/>',
      kierownica: '<circle cx="10.5" cy="12" r="7.5"/><circle cx="10.5" cy="12" r="2.2"/><path d="M3 11h5.3M12.7 11H18M10.5 14.2v5.3M21.5 6.5v5.5M21.5 15v.1"/>',
      silnik: '<path d="M5 9h2V7h3V5.5h5V7h2l2 2.5h2.5v6H19L17 18H9l-2-2.5H5zM2.5 10.5v4M5 12H2.5"/>',
      abs: '<circle cx="12" cy="12" r="7"/><path d="M3.8 5.5a9.8 9.8 0 0 0 0 13M20.2 5.5a9.8 9.8 0 0 1 0 13"/><text x="12" y="14.3" text-anchor="middle" font-size="6.4" font-weight="700" font-family="Arial, sans-serif" fill="currentColor" stroke="none">ABS</text>',
      esp: '<path d="M6.5 11l1.5-4.5h8L17.5 11v4.5h-11zM6.5 15.5v2M17.5 15.5v2M9 13h.1M15 13h.1"/><path d="M5 21c1.2-1.6 2.4-1.6 3.6 0M15.4 21c1.2-1.6 2.4-1.6 3.6 0"/>',
      airbag: '<circle cx="7.5" cy="4.5" r="2"/><path d="M7.5 8v6.5l4 1.5v5M7.5 11H5M5.5 21h6"/><circle cx="16.5" cy="10" r="4.3"/>',
      opony: '<path d="M6.5 19C3.5 16 3.5 8 6.5 5M17.5 19c3-3 3-11 0-14M6.5 19h11M6.5 5h2.5M15 5h2.5M12 8.5v5M12 16v.1"/><path d="M4 21.5h2M9 21.5h2M13 21.5h2M18 21.5h2"/>',
      swiece: '<path d="M2.5 13h3c0-4 3-4 3 0s3 4 3 0 3-4 3 0 3 4 3 0h3"/>',
      dpf: '<rect x="4.5" y="7" width="15" height="10" rx="2"/><path d="M2 12h2.5M19.5 12H22"/><circle cx="8.5" cy="10.5" r=".7"/><circle cx="12" cy="13.5" r=".7"/><circle cx="15.5" cy="10.5" r=".7"/><circle cx="9.5" cy="14" r=".7"/><circle cx="14.5" cy="14" r=".7"/>',
    };
    // k: czerwona | zolta; co = co znaczy; rob = co robić
    const LISTA = [
      { id: "olej", n: "Ciśnienie oleju", k: "czerwona", co: "Za niskie ciśnienie oleju w silniku.", rob: "Zatrzymaj się w bezpiecznym miejscu i zgaś silnik. Jazda bez smarowania potrafi w kilka minut zniszczyć silnik. Nie jedź dalej – zadzwoń." },
      { id: "temp", n: "Temperatura płynu chłodzącego", k: "czerwona", co: "Silnik się przegrzewa albo brakuje płynu chłodzącego.", rob: "Zatrzymaj się i zgaś silnik. Nie odkręcaj korka chłodnicy na gorącym silniku – płyn jest pod ciśnieniem i parzy. Zadzwoń." },
      { id: "akumulator", n: "Ładowanie akumulatora", k: "czerwona", co: "Alternator nie ładuje – auto jedzie na resztkach prądu z akumulatora.", rob: "Auto może za chwilę zgasnąć. Zjedź w bezpieczne miejsce i zadzwoń – nie planuj dalszej trasy." },
      { id: "hamulce", n: "Układ hamulcowy", k: "czerwona", co: "Zaciągnięty hamulec ręczny – albo za mało płynu hamulcowego / usterka hamulców.", rob: "Sprawdź, czy ręczny jest zwolniony. Jeśli kontrolka dalej świeci – nie jedź, hamulce mogą nie zadziałać. Zadzwoń." },
      { id: "kierownica", n: "Wspomaganie kierownicy", k: "czerwona", co: "Usterka wspomagania – kierownica może nagle stać się bardzo ciężka.", rob: "Zwolnij, zjedź bezpiecznie i zadzwoń. W niektórych autach ta kontrolka jest żółta – wtedy umów wizytę jak najszybciej." },
      { id: "silnik", n: "Check engine (silnik)", k: "zolta", co: "Sterownik wykrył usterkę silnika lub układu wydechowego.", rob: "Świeci stale – umów diagnostykę komputerową jak najszybciej. MIGA – ryzyko uszkodzenia silnika i katalizatora: zwolnij, zjedź i zadzwoń." },
      { id: "abs", n: "ABS", k: "zolta", co: "Usterka ABS. Hamulce działają, ale przy mocnym hamowaniu koła mogą się zablokować.", rob: "Jedź ostrożnie, z większym odstępem i umów diagnostykę. Jeśli razem świeci czerwona kontrolka hamulców – nie jedź." },
      { id: "esp", n: "ESP / kontrola trakcji", k: "zolta", co: "Miga w czasie jazdy – system właśnie pilnuje, żeby auto nie wpadło w poślizg. Świeci stale – usterka lub system wyłączony.", rob: "Miga: zwolnij, jest ślisko. Świeci stale: jedź ostrożniej i umów diagnostykę." },
      { id: "airbag", n: "Poduszki powietrzne", k: "zolta", co: "Usterka poduszek lub napinaczy pasów.", rob: "Auto jedzie normalnie, ale w razie wypadku poduszki mogą nie zadziałać. Umów diagnostykę." },
      { id: "opony", n: "Ciśnienie w oponach", k: "zolta", co: "W którymś kole spadło ciśnienie.", rob: "Sprawdź ciśnienie we wszystkich kołach na najbliższej stacji. Jeśli koło wyraźnie siada lub szybko traci powietrze – nie jedź na nim, zadzwoń." },
      { id: "swiece", n: "Świece żarowe (diesel)", k: "zolta", co: "Świeci chwilę po przekręceniu kluczyka – to normalne (świece się grzeją). Miga albo świeci w czasie jazdy – usterka.", rob: "Jeśli miga lub nie gaśnie – umów diagnostykę." },
      { id: "dpf", n: "Filtr cząstek stałych (DPF)", k: "zolta", co: "Filtr DPF jest zapchany sadzą.", rob: "Sprawdź w instrukcji auta, jak go wypalić (zwykle kilkanaście minut jazdy trasą ze stałą prędkością). Jeśli kontrolka nie gaśnie – umów się, zanim filtr zapcha się całkiem." },
    ];
    box.innerHTML = `<div class="kontrolki__deska" role="group" aria-label="Kontrolki">${LISTA.map(x =>
      `<button type="button" class="kontrolka kontrolka--${x.k}" data-k="${x.id}" aria-pressed="false" title="${esc(x.n)}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IK[x.id]}</svg>
        <span>${esc(x.n)}</span></button>`).join("")}</div>
      <div class="kontrolki__opis" aria-live="polite"><p class="kontrolki__pusto">← Wybierz kontrolkę</p></div>`;
    const opis = $(".kontrolki__opis", box);
    box.addEventListener("click", e => {
      const b = e.target.closest(".kontrolka");
      if (!b) return;
      const x = LISTA.find(k => k.id === b.dataset.k);
      box.querySelectorAll(".kontrolka").forEach(k => k.setAttribute("aria-pressed", k === b));
      const czerw = x.k === "czerwona";
      opis.innerHTML = `<div class="kontrolki__karta kontrolki__karta--${x.k}">
        <p class="kontrolki__stopien">${czerw ? "Czerwona – zatrzymaj się" : "Żółta – umów wizytę"}</p>
        <h4>${esc(x.n)}</h4>
        <p><b>Co to znaczy:</b> ${esc(x.co)}</p>
        <p><b>Co zrobić:</b> ${esc(x.rob)}</p>
        <div class="kontrolki__akcje">${czerw
          ? `<a class="btn btn--alarm" href="tel:${esc(tel)}">${ik("tel")}Pomoc drogowa ${esc(telTxt)}</a>
             <button type="button" class="btn btn--ghost" data-utknalem data-tel="${esc(tel)}">${ik("pin")}<b>Wyślij lokalizację</b></button>`
          : `<a class="btn" href="#rezerwacja" data-pakiet="DIAG">Umów diagnostykę ${ik("strzalka")}</a>
             <a class="btn btn--ghost" href="tel:${esc(tel)}">${ik("tel")}Zapytaj</a>`}</div>
      </div>`;
      if (matchMedia("(max-width: 760px)").matches) opis.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });

  /* ---------- przypomnienie o serwisie ---------- */
  czesc("przypomnienie", () => {
    const box = $("[data-przypomnienie]");
    if (!box) return;
    // mies = co ile miesięcy, km = co ile km (null = nie dotyczy). Wartości typowe – zawsze wygrywa książka serwisowa auta.
    const RODZAJE = [
      { id: "olej", n: "Wymiana oleju i filtrów", mies: 12, km: 15000, pak: "OLEJ" },
      { id: "przeglad", n: "Przegląd techniczny (stacja kontroli)", mies: 12, km: null, pak: "DIAG" },
      { id: "klima", n: "Serwis klimatyzacji", mies: 12, km: null, pak: "KLIMA" },
      { id: "hamulcowy", n: "Wymiana płynu hamulcowego", mies: 24, km: null, pak: "NAPRAWA" },
      { id: "rozrzad", n: "Rozrząd", mies: null, km: null, pak: "NAPRAWA", uwaga: "Interwał rozrządu bardzo zależy od silnika – wpisz go z książki serwisowej albo zapytaj nas." },
      { id: "opony", n: "Sezonowa wymiana opon", sezon: true, pak: "NAPRAWA" },
    ];
    const dzis = new Date().toISOString().slice(0, 10);
    box.innerHTML = `<form class="przyp" novalidate>
      <label class="przyp__pole przyp__pole--szer">Co?
        <select name="rodzaj">${RODZAJE.map(r => `<option value="${r.id}">${r.n}</option>`).join("")}</select></label>
      <label class="przyp__pole" data-pole="data">Ostatnio robione<input type="date" name="data" max="${dzis}" value=""></label>
      <label class="przyp__pole" data-pole="mies">Co ile miesięcy<input type="number" name="mies" min="1" max="120" inputmode="numeric"></label>
      <label class="przyp__pole" data-pole="km">Przebieg wtedy (km)<input type="number" name="przebieg" min="0" step="1000" inputmode="numeric" placeholder="opcjonalnie"></label>
      <label class="przyp__pole" data-pole="km">Co ile km<input type="number" name="km" min="1000" step="1000" inputmode="numeric" placeholder="opcjonalnie"></label>
      <p class="przyp__uwaga" hidden></p>
      <button class="btn" type="submit">Policz termin</button>
    </form>
    <div class="przyp__wynik" aria-live="polite"></div>`;
    const f = $("form", box), wynik = $(".przyp__wynik", box), uwaga = $(".przyp__uwaga", box);
    const r = () => RODZAJE.find(x => x.id === f.rodzaj.value);
    const ustaw = () => {
      const x = r();
      f.mies.value = x.mies ?? ""; f.km.value = x.km ?? "";
      box.querySelectorAll("[data-pole]").forEach(p => { p.hidden = !!x.sezon; });
      uwaga.hidden = !x.uwaga && !x.sezon;
      uwaga.textContent = x.sezon ? "Zimówki zakładamy, gdy temperatura spada poniżej ok. 7°C (zwykle październik–listopad), letnie – od kwietnia." : (x.uwaga || "");
      wynik.innerHTML = "";
    };
    f.rodzaj.addEventListener("change", ustaw);
    ustaw();
    const fmt = d => d.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
    const ymd = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const ics = (tytul, d, opis) => {
      const nast = new Date(d); nast.setDate(nast.getDate() + 1);
      const txt = s => s.replace(/[\\,;]/g, m => "\\" + m).replace(/\n/g, "\\n");
      const tresc = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Auto-Naprawa Urbanski//PL", "BEGIN:VEVENT",
        `UID:${Date.now()}@auto-naprawa`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
        `DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(nast)}`, `SUMMARY:${txt(tytul)}`, `DESCRIPTION:${txt(opis)}`,
        "BEGIN:VALARM", "TRIGGER:-P7D", "ACTION:DISPLAY", `DESCRIPTION:${txt(tytul)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      return URL.createObjectURL(new Blob([tresc], { type: "text/calendar" }));
    };
    f.addEventListener("submit", e => {
      e.preventDefault();
      const x = r();
      let termin, dodatek = "";
      if (x.sezon) {
        const t = new Date(); const m = t.getMonth();
        // kwiecień–wrzesień → zimowe 15 października; październik–marzec → letnie 1 kwietnia
        termin = m >= 3 && m <= 8 ? new Date(t.getFullYear(), 9, 15) : new Date(t.getFullYear() + (m >= 9 ? 1 : 0), 3, 1);
        dodatek = m >= 3 && m <= 8 ? " – na zimowe" : " – na letnie";
      } else {
        if (!f.data.value) { wynik.innerHTML = '<p class="przyp__blad">Wpisz datę ostatniego serwisu.</p>'; f.data.focus(); return; }
        const mies = parseInt(f.mies.value, 10);
        if (!mies) { wynik.innerHTML = '<p class="przyp__blad">Wpisz, co ile miesięcy (z książki serwisowej).</p>'; f.mies.focus(); return; }
        termin = new Date(f.data.value + "T12:00");
        termin.setMonth(termin.getMonth() + mies);
        const prz = parseInt(f.przebieg.value, 10), km = parseInt(f.km.value, 10);
        if (prz >= 0 && km) dodatek = ` albo przy ${(prz + km).toLocaleString("pl-PL")} km – co nastąpi pierwsze`;
      }
      const tytul = `Auto: ${x.n.toLowerCase()} – umów wizytę`;
      const opis = `Czas na: ${x.n}${dodatek}.\nAuto-Naprawa Aleksander Urbański: ${location.origin + location.pathname}#rezerwacja`;
      const minelo = termin < new Date();
      const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(tytul)}&dates=${ymd(termin)}/${ymd(new Date(termin.getTime() + 864e5))}&details=${encodeURIComponent(opis)}`;
      wynik.innerHTML = `<div class="przyp__karta${minelo ? " przyp__karta--po" : ""}">
        <p class="przyp__kiedy">${minelo ? "Termin już minął:" : "Następny termin:"}</p>
        <p class="przyp__data">${fmt(termin)}<small>${esc(dodatek)}</small></p>
        <div class="przyp__akcje">
          ${minelo ? `<a class="btn" href="#rezerwacja" data-pakiet="${x.pak}">Umów wizytę ${ik("strzalka")}</a>` : ""}
          <a class="btn${minelo ? " btn--ghost" : ""}" href="${ics(tytul, termin, opis)}" download="serwis-${x.id}.ics">${ik("kalendarz")}Dodaj do kalendarza</a>
          <a class="btn btn--ghost" href="${gcal}" target="_blank" rel="noopener">Kalendarz Google</a>
        </div>
        <p class="przyp__male">Przypomnienie wyskoczy tydzień wcześniej. Interwały to typowe wartości – pierwszeństwo ma książka serwisowa Twojego auta.</p>
      </div>`;
    });
  });

  /* ---------- checklisty sezonowe ---------- */
  czesc("checklisty", () => {
    const box = $("[data-checklisty]");
    if (!box) return;
    const LISTY = {
      zima: { n: "Przed zimą", pak: "DIAG", pkt: [
        "Akumulator – sprawdzony (słaby najczęściej „pada” przy pierwszym mrozie)",
        "Opony zimowe – bieżnik min. 4 mm, właściwe ciśnienie",
        "Płyn do spryskiwaczy zimowy",
        "Płyn chłodniczy – odporny na mróz",
        "Wycieraczki – nie smużą",
        "Wszystkie światła działają, reflektory ustawione",
        "Skrobaczka i odmrażacz w aucie",
        "Hamulce – klocki i tarcze",
        "Klimatyzacja – włączaj też zimą, osusza szyby",
      ] },
      lato: { n: "Przed wakacjami", pak: "KLIMA", pkt: [
        "Klimatyzacja – serwis i odgrzybianie",
        "Opony letnie – ciśnienie pod pełne obciążenie (instrukcja / klapka wlewu)",
        "Poziom oleju i płynu chłodniczego",
        "Hamulce – klocki, tarcze, płyn",
        "Wszystkie światła i ustawienie reflektorów (z bagażem)",
        "Apteczka, trójkąt, gaśnica (data ważności), kamizelki",
        "Koło zapasowe / zestaw naprawczy",
        "Dokumenty, ubezpieczenie i ważny przegląd",
      ] },
    };
    const KLUCZ = "checklisty-v1";
    let stan = {};
    try { stan = JSON.parse(localStorage.getItem(KLUCZ) || "{}"); } catch {}
    const m = new Date().getMonth();
    let aktywna = m >= 2 && m <= 7 ? "lato" : "zima";
    const rysuj = () => {
      const L = LISTY[aktywna];
      const zrobione = L.pkt.filter((_, i) => stan[`${aktywna}-${i}`]).length;
      box.innerHTML = `<div class="chips" role="group" aria-label="Sezon">${Object.entries(LISTY).map(([k, v]) =>
        `<button type="button" data-sezon="${k}" aria-pressed="${k === aktywna}">${v.n}</button>`).join("")}</div>
        <div class="check">
          <div class="check__pasek" role="progressbar" aria-valuemin="0" aria-valuemax="${L.pkt.length}" aria-valuenow="${zrobione}" aria-label="Sprawdzone punkty"><span style="width:${zrobione / L.pkt.length * 100}%"></span></div>
          <p class="check__ile">${zrobione} z ${L.pkt.length} sprawdzone</p>
          <ul>${L.pkt.map((p, i) => `<li><label><input type="checkbox" data-i="${i}"${stan[`${aktywna}-${i}`] ? " checked" : ""}><span>${esc(p)}</span></label></li>`).join("")}</ul>
          <div class="check__akcje"><a class="btn" href="#rezerwacja" data-pakiet="${L.pak}">Zrób to za mnie – umów przegląd ${ik("strzalka")}</a>
          ${zrobione ? '<button type="button" class="check__reset" data-reset>wyczyść zaznaczenia</button>' : ""}</div>
        </div>`;
    };
    box.addEventListener("click", e => {
      const s = e.target.closest("[data-sezon]");
      if (s) { aktywna = s.dataset.sezon; rysuj(); return; }
      if (e.target.closest("[data-reset]")) {
        Object.keys(stan).filter(k => k.startsWith(aktywna)).forEach(k => delete stan[k]);
        try { localStorage.setItem(KLUCZ, JSON.stringify(stan)); } catch {}
        rysuj();
      }
    });
    box.addEventListener("change", e => {
      const c = e.target.closest("input[data-i]");
      if (!c) return;
      stan[`${aktywna}-${c.dataset.i}`] = c.checked;
      try { localStorage.setItem(KLUCZ, JSON.stringify(stan)); } catch {}
      const i = c.dataset.i;
      rysuj();
      box.querySelector(`input[data-i="${i}"]`)?.focus();
    });
    rysuj();
  });

  /* ---------- status naprawy ---------- */
  czesc("status", () => {
    const box = $("[data-status]");
    if (!box) return;
    const ETAPY = ["Przyjęte", "Diagnoza", "Czekamy na części", "W naprawie", "Gotowe do odbioru"];
    const demo = !cfg.statusNaprawyUrl;
    const DEMO = {
      1001: [1, "Auto na placu, wkrótce zaczynamy.", "dziś 8:10"],
      1002: [2, "Sprawdzamy zawieszenie – oddzwonimy z wyceną.", "dziś 10:40"],
      1003: [3, "Zamówione tarcze i klocki – będą jutro rano.", "wczoraj 15:20"],
      1004: [4, "Wymiana sprzęgła w toku.", "dziś 11:05"],
      1005: [5, "Gotowe! Zapraszamy po odbiór w godzinach otwarcia.", "dziś 13:30"],
    };
    box.innerHTML = `<form class="status__form" novalidate>
        <label class="przyp__pole">Numer zlecenia<input name="nr" inputmode="numeric" autocomplete="off" maxlength="12" required placeholder="np. 1003"></label>
        <button class="btn" type="submit">Sprawdź</button>
      </form>
      ${demo ? '<p class="status__demo">Tryb pokazowy – wpisz numer od 1001 do 1005. Docelowo statusy będą brane z arkusza, który prowadzi warsztat.</p>' : ""}
      <div class="status__wynik" aria-live="polite"></div>`;
    const f = $("form", box), wynik = $(".status__wynik", box);
    // prosty parser CSV (cudzysłowy, przecinki w polach)
    const csv = t => t.trim().split(/\r?\n/).map(w => {
      const out = []; let pole = "", cyt = false;
      for (let i = 0; i < w.length; i++) {
        const c = w[i];
        if (cyt) { if (c === '"' && w[i + 1] === '"') { pole += '"'; i++; } else if (c === '"') cyt = false; else pole += c; }
        else if (c === '"') cyt = true; else if (c === ",") { out.push(pole); pole = ""; } else pole += c;
      }
      out.push(pole); return out;
    });
    const pokaz = ([etap, uwagi, data]) => {
      const n = Math.min(5, Math.max(1, parseInt(etap, 10) || 1));
      wynik.innerHTML = `<div class="status__karta${n === 5 ? " status__karta--gotowe" : ""}">
        <ol class="status__os">${ETAPY.map((e, i) => `<li class="${i + 1 < n ? "is-zrobione" : i + 1 === n ? "is-teraz" : ""}"${i + 1 === n ? ' aria-current="step"' : ""}><span>${i + 1}</span>${e}</li>`).join("")}</ol>
        <p class="status__teraz"><b>${ETAPY[n - 1]}</b>${uwagi ? ` – ${esc(uwagi)}` : ""}</p>
        ${data ? `<p class="status__data">Aktualizacja: ${esc(data)}</p>` : ""}
      </div>`;
    };
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const nr = f.nr.value.trim().replace(/\s/g, "");
      if (!nr) { f.nr.focus(); return; }
      if (demo) {
        if (DEMO[nr]) pokaz(DEMO[nr]);
        else wynik.innerHTML = '<p class="przyp__blad">Nie znamy takiego numeru. W trybie pokazowym działają numery 1001–1005.</p>';
        return;
      }
      wynik.innerHTML = "<p>Sprawdzam…</p>";
      try {
        const res = await fetch(cfg.statusNaprawyUrl + (cfg.statusNaprawyUrl.includes("?") ? "&" : "?") + "t=" + Date.now());
        const wiersze = csv(await res.text());
        const w = wiersze.find(r => (r[0] || "").trim().toLowerCase() === nr.toLowerCase());
        if (w) pokaz([w[1], w[2], w[3]]);
        else wynik.innerHTML = '<p class="przyp__blad">Nie znaleźliśmy takiego numeru zlecenia. Sprawdź numer albo zadzwoń.</p>';
      } catch {
        wynik.innerHTML = '<p class="przyp__blad">Nie udało się sprawdzić statusu – zadzwoń do nas.</p>';
      }
    });
  });

  /* ---------- przed / po ---------- */
  czesc("przedpo", () => {
    const box = $("[data-przedpo]");
    if (!box) return;
    const pary = (cfg.przedPo || []).filter(p => p.przed && p.po);
    const tarcza = rdza => `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="260" fill="${rdza ? "#3a2f29" : "#2b2f35"}"/>
      <circle cx="200" cy="130" r="108" fill="${rdza ? "#8a4b2a" : "#aab2bb"}" stroke="#16181b" stroke-width="4"/>
      ${rdza ? '<g fill="#5e2f18" opacity=".8"><circle cx="150" cy="80" r="22"/><circle cx="262" cy="170" r="30"/><circle cx="130" cy="180" r="16"/><circle cx="250" cy="70" r="12"/><circle cx="290" cy="110" r="9"/></g><g fill="#b56a35" opacity=".7"><circle cx="175" cy="200" r="12"/><circle cx="280" cy="140" r="7"/><circle cx="120" cy="120" r="9"/></g>'
        : '<g fill="none" stroke="#d6dce2" stroke-width="2" opacity=".8"><circle cx="200" cy="130" r="95"/><circle cx="200" cy="130" r="82"/><circle cx="200" cy="130" r="70"/></g><path d="M120 70 A100 100 0 0 1 240 40" stroke="#fff" stroke-width="6" opacity=".35" fill="none" stroke-linecap="round"/>'}
      <circle cx="200" cy="130" r="44" fill="${rdza ? "#6e3b22" : "#7d858e"}" stroke="#16181b" stroke-width="4"/>
      ${[0, 72, 144, 216, 288].map(a => `<circle cx="${200 + 26 * Math.cos(a * Math.PI / 180)}" cy="${130 + 26 * Math.sin(a * Math.PI / 180)}" r="5.5" fill="#16181b"/>`).join("")}
      <path d="M290 40 q60 20 70 90 q-10 70 -70 90 l-14 -26 q40 -16 46 -64 q-6 -48 -46 -64 z" fill="${rdza ? "#7a2a22" : "#e0322b"}" stroke="#16181b" stroke-width="4"/>
    </svg>`;
    const lista = pary.length ? pary : [{ demo: true, opis: "Tarcze i klocki hamulcowe" }];
    box.innerHTML = lista.map((p, i) => `<figure class="pp" style="--poz:50%">
      <div class="pp__ramka">
        <div class="pp__po">${p.demo ? tarcza(false) : `<img src="${esc(p.po)}" alt="Po naprawie: ${esc(p.opis || "")}" loading="lazy">`}</div>
        <div class="pp__przed">${p.demo ? tarcza(true) : `<img src="${esc(p.przed)}" alt="Przed naprawą: ${esc(p.opis || "")}" loading="lazy">`}</div>
        <span class="pp__etyk pp__etyk--przed">Przed</span><span class="pp__etyk pp__etyk--po">Po</span>
        <span class="pp__linia" aria-hidden="true"></span>
        <input type="range" min="0" max="100" value="50" aria-label="Porównanie przed i po${p.opis ? ": " + esc(p.opis) : ""}">
      </div>
      <figcaption>${esc(p.opis || "")}${p.demo ? ' <em class="review__tag">przykład</em>' : ""}</figcaption>
    </figure>`).join("");
    box.addEventListener("input", e => {
      const r = e.target.closest(".pp input[type=range]");
      if (r) r.closest(".pp").style.setProperty("--poz", r.value + "%");
    });
  });
})();
