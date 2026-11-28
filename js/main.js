(() => {
  const cfg = window.SITE_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const { esc, https, MIES_D, MIES_KR, DNI } = window.EK;   // js/wspolne.js
  // każda część strony osobno – błąd w jednej (np. w wydarzeniach) nie wyłącza pozostałych
  const czesc = (nazwa, fn) => {
    try { fn(); } catch (e) {
      console.error(`[${nazwa}]`, e);
      if (nazwa === "warsztat") document.documentElement.classList.replace("js", "no-js");   // treść pod sceną, bez szuflady
    }
  };
  // zdjęcie: wersja WebP (mniejsza), a gdyby przeglądarka jej nie wyświetliła – JPG
  const ustawZdjecie = (img, webp, jpg) => {
    img.onerror = null;
    if (!webp) { img.src = jpg; return; }
    img.onerror = () => { img.onerror = null; img.src = jpg; };
    img.src = webp;
  };

  /* ---------- formularz kontaktowy – podpięty jako pierwszy, żeby nigdy nie wysłał się „po staremu” ---------- */
  czesc("formularz", () => {
    const form = $("#contact-form");
    const status = $("#form-status");
    const btn = form.querySelector('button[type="submit"]');
    form.addEventListener("submit", async e => {
      e.preventDefault();
      status.className = "form__status";
      if (!form.checkValidity()) {
        status.textContent = "Uzupełnij imię, poprawny e-mail i wiadomość.";
        status.classList.add("err");
        form.querySelector(":invalid")?.focus();
        return;
      }
      if (!cfg.rezerwacjeUrl) {
        status.textContent = "Formularz nie jest jeszcze skonfigurowany (brak adresu skryptu rezerwacjeUrl w js/config.js).";
        status.classList.add("err");
        return;
      }
      const f = Object.fromEntries(new FormData(form));
      const dane = {
        akcja: "kontakt",
        imie: f.name, email: f.email, rodzaj: f.session_type, wiadomosc: f.message,
        strona: f.strona || "",
      };
      status.textContent = "Wysyłanie…";
      btn.disabled = true;
      try {
        // text/plain – bez preflight CORS (Apps Script go nie obsługuje)
        const res = await fetch(cfg.rezerwacjeUrl, { method: "POST", body: JSON.stringify(dane) });
        const json = await res.json();
        if (!json.ok) throw new Error(json.blad || "błąd");
        form.reset();
        status.textContent = "Dziękujemy! Wiadomość wysłana – potwierdzenie przyjdzie na Twojego maila.";
        status.classList.add("ok");
      } catch (err) {
        status.textContent = {
          limit: "Wysłano już kilka wiadomości z tego adresu – napisz proszę bezpośrednio na maila.",
          limitDzienny: "Formularz przyjął dziś już bardzo dużo wiadomości – napisz proszę bezpośrednio na maila.",
          poczta: "Formularz chwilowo nie może wysłać wiadomości – napisz proszę bezpośrednio na maila albo spróbuj jutro.",
        }[err.message] || "Ups, coś poszło nie tak. Zadzwoń albo napisz bezpośrednio na maila.";
        status.classList.add("err");
      } finally {
        btn.disabled = false;
      }
    });
  });

  /* ---------- warsztat (wersja C): scena + szuflada ----------
     Przedmiot w scenie to link #uslugi, #rezerwacja… – adres wybiera panel w szufladzie (section[data-panel]).
     #warsztat (albo pusty adres) zamyka szufladę. Działa „wstecz” w przeglądarce i linki do elementów w panelu (#galeria).
     data-miejsce na linku = filtr kafelków usług (silnik, kola…; puste = wszystkie). */
  const filtrUslug = { ustaw: () => {} };      // wypełnia część „uslugi”
  czesc("warsztat", () => {
    const szuflada = $("#szuflada");
    const panele = [...document.querySelectorAll("[data-panel]")];
    if (!szuflada || !panele.length) return;
    const tresc = $("[data-szuflada-tresc]");
    const gdzie = $("[data-gdzie]");
    const bezRuchu = matchMedia("(prefers-reduced-motion: reduce)");
    const tytulStrony = document.title;
    let otwarty = null, opener = null;
    szuflada.inert = true;

    const cel = hash => {
      let id = String(hash || "").replace(/^#/, "");
      try { id = decodeURIComponent(id); } catch {}
      const el = id && document.getElementById(id);
      if (!el) return null;
      const p = el.closest("[data-panel]");
      return p ? { p, el: el === p ? null : el } : null;
    };
    const otworz = ({ p, el }, { fokus = true } = {}) => {
      const zmiana = p !== otwarty;
      otwarty = p;
      panele.forEach(x => x.classList.toggle("is-active", x === p));
      gdzie.textContent = p.dataset.tytul || "";
      document.title = `${p.dataset.tytul} · ${tytulStrony}`;
      szuflada.inert = false;
      document.documentElement.classList.add("szuflada-otwarta");
      document.querySelectorAll(".spot").forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === "#" + p.id && (p.id !== "uslugi" || a.dataset.miejsce === (filtrUslug.obecny || ""))));
      if (zmiana) { tresc.scrollTo(0, 0); p.classList.remove("wjazd"); void p.offsetWidth; p.classList.add("wjazd"); }
      if (el) el.scrollIntoView({ behavior: bezRuchu.matches ? "auto" : "smooth" });
      // telefon: szuflada zakrywa ekran – strona pod nią się nie przewija
      if (fokus) {
        const h = (el || p).querySelector("h2, h3") || p;
        h.tabIndex = -1; h.focus({ preventScroll: true });
      }
      window.dispatchEvent(new Event("resize"));            // kropki slidera liczą się od nowa
    };
    const zamknij = () => {
      if (!otwarty) return;
      otwarty = null;
      document.documentElement.classList.remove("szuflada-otwarta");
      document.title = tytulStrony;
      document.querySelectorAll(".spot.is-active").forEach(a => a.classList.remove("is-active"));
      szuflada.inert = true;
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
    const trasa = (opcje) => { const c = cel(location.hash); c ? otworz(c, opcje) : zamknij(); };

    // kliknięcie przedmiotu / linku: zapamiętaj filtr usług i skąd przyszliśmy (tam wróci fokus po zamknięciu)
    document.addEventListener("click", e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (!szuflada.contains(a)) opener = a;
      if (a.hasAttribute("data-miejsce")) filtrUslug.ustaw(a.dataset.miejsce);
      else if (a.getAttribute("href") === "#uslugi") filtrUslug.ustaw("");
      if (a.getAttribute("href") === location.hash) { e.preventDefault(); trasa(); }   // ten sam adres – hashchange nie przyjdzie
      document.querySelector("[data-podpowiedz]")?.classList.add("is-ukryta");
    });
    window.addEventListener("hashchange", () => trasa());
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape" || !otwarty || document.querySelector("dialog[open]") || !$("#lightbox").hidden) return;
      location.hash = "#warsztat";
    });
    trasa({ fokus: false });
  });

  /* ---------- scena: pora dnia, zegar, kalendarz, podpisy, przewinięcie na telefonie ---------- */
  czesc("scena", () => {
    const scena = $("#warsztat");
    if (!scena) return;
    // podpisy: prostokąt pod tekstem dopasowany do jego długości
    document.querySelectorAll(".etykieta").forEach(g => {
      const t = g.querySelector("text"), r = g.querySelector("rect");
      const w = t.getComputedTextLength() + 28;
      r.setAttribute("x", -w / 2); r.setAttribute("y", -19); r.setAttribute("width", w); r.setAttribute("height", 34); r.setAttribute("rx", 17);
      t.setAttribute("text-anchor", "middle"); t.setAttribute("y", 4);
    });
    if (document.fonts) document.fonts.ready.then(() => document.querySelectorAll(".etykieta").forEach(g => {
      const t = g.querySelector("text"), r = g.querySelector("rect"), w = t.getComputedTextLength() + 28;
      r.setAttribute("x", -w / 2); r.setAttribute("width", w);
    }));
    // zegar: prawdziwa godzina
    const h = $('[data-zegar="h"]'), m = $('[data-zegar="m"]');
    const tyk = () => {
      const d = new Date();
      h.setAttribute("transform", `rotate(${(d.getHours() % 12) * 30 + d.getMinutes() / 2} 1330 178)`);
      m.setAttribute("transform", `rotate(${d.getMinutes() * 6} 1330 178)`);
    };
    tyk(); setInterval(tyk, 30000);
    // kalendarz: dzisiejsza data
    const d = new Date();
    $('[data-kal="dzien"]').textContent = d.getDate();
    $('[data-kal="mies"]').textContent = MIES_KR ? String(MIES_KR[d.getMonth()]).toUpperCase() : "";
    // telefon: scena szersza niż ekran – startujemy od środka (auto), dalej przesuwa się palcem
    const przew = $("[data-przewijak]");
    const doSrodka = () => { if (przew.scrollWidth > przew.clientWidth + 4) przew.scrollLeft = (przew.scrollWidth - przew.clientWidth) * 0.5; };
    doSrodka();
    przew.addEventListener("scroll", () => $("[data-podpowiedz]")?.classList.add("is-ukryta"), { once: true, passive: true });
  });

  /* ---------- usługi: filtr wg miejsca w warsztacie i okienka „na czym to polega” (<dialog>) ---------- */
  czesc("uslugi", () => {
    const tiles = [...document.querySelectorAll("[data-tiles] .tile")];
    const chips = $("[data-chips]");
    const tytul = $("[data-uslugi-tytul]");
    const numeruj = () => tiles.filter(t => !t.hidden).forEach((t, i) => {
      t.style.setProperty("--i", Math.min(i, 12));
      t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";   // animacja od nowa
    });
    filtrUslug.ustaw = miejsce => {
      miejsce = miejsce || "";
      if (miejsce && !tiles.some(t => t.dataset.miejsce === miejsce)) miejsce = "";
      filtrUslug.obecny = miejsce;
      let nazwa = "";
      chips?.querySelectorAll("button").forEach(x => {
        const on = x.dataset.miejsce === miejsce;
        x.setAttribute("aria-pressed", on);
        if (on && miejsce) nazwa = x.firstChild.textContent.trim();
      });
      tiles.forEach(t => (t.hidden = !!miejsce && t.dataset.miejsce !== miejsce));
      if (tytul) tytul.textContent = nazwa || tytul.dataset.uslugiTytul;
      numeruj();
    };
    chips?.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (b) filtrUslug.ustaw(b.dataset.miejsce);
    });
    numeruj();
    document.addEventListener("click", e => {
      const btn = e.target.closest("[data-pop]");
      if (btn) {
        const d = document.getElementById(btn.dataset.pop);
        if (d && d.showModal) { d.showModal(); d.querySelector(".pop__body")?.scrollTo(0, 0); }
        return;
      }
      const d = e.target.closest("dialog.pop");
      if (!d) return;
      // zamknięcie: przycisk ×, kliknięcie w tło (poza okienkiem) albo przejście dalej (link w okienku)
      if (e.target === d || e.target.closest("[data-zamknij]")) { d.close(); return; }
      const link = e.target.closest("a");
      if (link) {
        if (link.dataset.pakiet) wybierzPakiet(link.dataset.pakiet);
        d.close();
      }
    });
    // „Umów wizytę” w okienku usługi → kalendarz od razu z tą usługą
    const wybierzPakiet = id => {
      window.REZ_PAKIET = id;                                     // gdy kalendarz jeszcze się nie uruchomił (js/rezerwacje.js)
      const b = document.querySelector(`#booking [data-pak="${CSS.escape(id)}"]`);
      if (b && !b.classList.contains("is-active")) b.click();     // gdy już działa
    };
  });

  /* ---------- animacje przy przewijaniu ---------- */
  let io = null;
  czesc("animacje", () => {
    if (!("IntersectionObserver" in window)) { document.documentElement.classList.remove("js"); return; }
    io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll(".reveal").forEach(el => io.observe(el));
  });
  const reveal = root => root.querySelectorAll(".reveal").forEach(el => (io ? io.observe(el) : el.classList.add("is-visible")));

  /* ---------- portfolio + filtry + lightbox ---------- */
  czesc("portfolio", () => {
    const photos = window.PORTFOLIO || [];
    const cats = window.CATEGORIES || {};
    const gallery = $("#gallery");
    const filters = $("#filters");
    const more = $("#gallery-more");
    const NA_START = 12;          // w „Wszystkie” najpierw tyle zdjęć, reszta po „Pokaż więcej”
    if (!photos.length) return;   // bez zdjęć sekcja galerii zostaje ukryta
    $("#galeria").hidden = false;
    document.querySelectorAll("[data-galeria-link]").forEach(a => (a.hidden = false));
    let visible = photos;
    let shown = 0;

    const addFilter = (key, label) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.dataset.cat = key;
      b.setAttribute("aria-pressed", key === "all");
      filters.appendChild(b);
    };
    addFilter("all", "Wszystkie");
    Object.entries(cats).forEach(([k, v]) => {
      if (photos.some(p => p.category === k)) addFilter(k, v);
    });

    const addItems = upTo => {
      visible.slice(shown, upTo).forEach((p, j) => {
        const i = shown + j;
        // link do pełnego zdjęcia: działa z klawiatury (Tab + Enter), a bez JavaScriptu po prostu otwiera zdjęcie
        const a = document.createElement("a");
        a.className = "gallery__item";
        a.href = p.src;
        a.dataset.i = i;
        a.style.animationDelay = `${Math.min(j, 8) * 60}ms`;
        const img = document.createElement("img");
        ustawZdjecie(img, p.thumbW || (p.thumb ? "" : p.srcW), p.thumb || p.src);
        img.alt = p.alt || p.caption || "Zdjęcie z warsztatu – powiększ";
        if (p.w && p.h) { img.width = p.w; img.height = p.h; }   // miejsce zarezerwowane – kolumny nie skaczą przy ładowaniu
        img.loading = "lazy";
        img.decoding = "async";
        a.appendChild(img);
        if (p.caption) {
          const cap = document.createElement("span");
          cap.className = "gallery__caption";
          cap.textContent = p.caption;
          a.appendChild(cap);
        }
        gallery.appendChild(a);
      });
      shown = Math.min(upTo, visible.length);
      more.hidden = shown >= visible.length;
    };
    const render = cat => {
      visible = cat === "all" ? photos : photos.filter(p => p.category === cat);
      gallery.innerHTML = "";
      shown = 0;
      // kilka zdjęć ponad limit pokazujemy od razu – przycisk dla 2–3 zdjęć nie ma sensu
      addItems(visible.length > NA_START + 3 ? NA_START : visible.length);
    };
    filters.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      filters.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
      render(b.dataset.cat);
    });
    $("button", more).addEventListener("click", () => {
      const first = shown;
      addItems(visible.length);
      gallery.querySelector(`[data-i="${first}"]`)?.focus();
    });
    render("all");

    /* lightbox */
    const lb = $("#lightbox");
    const lbImg = $("img", lb);
    const lbCap = $(".lightbox__caption", lb);
    let idx = 0;
    let opener = null;
    const show = i => {
      idx = (i + visible.length) % visible.length;
      const p = visible[idx];
      ustawZdjecie(lbImg, p.srcW, p.src);
      lbImg.alt = p.alt || p.caption || `Zdjęcie ${idx + 1} z ${visible.length}`;
      lbCap.textContent = p.caption || "";
    };
    const open = (i, from) => {
      opener = from || null;
      show(i);
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      $(".lightbox__close", lb).focus();
    };
    const close = () => {
      lb.hidden = true;
      document.body.style.overflow = "";
      // fokus wraca na zdjęcie, które było ostatnio oglądane (albo to, z którego otwarto podgląd)
      const back = gallery.querySelector(`[data-i="${idx}"]`) || opener;
      back?.focus();
    };
    gallery.addEventListener("click", e => {
      const a = e.target.closest(".gallery__item");
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return;   // ctrl+klik = nowa karta
      e.preventDefault();
      open(+a.dataset.i, a);
    });
    $(".lightbox__close", lb).addEventListener("click", close);
    $(".lightbox__prev", lb).addEventListener("click", e => { e.stopPropagation(); show(idx - 1); });
    $(".lightbox__next", lb).addEventListener("click", e => { e.stopPropagation(); show(idx + 1); });
    lb.addEventListener("click", e => { if (e.target === lb || e.target.classList.contains("lightbox__fig")) close(); });
    document.addEventListener("keydown", e => {
      if (lb.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") show(idx - 1);
      else if (e.key === "ArrowRight") show(idx + 1);
      else if (e.key === "Tab") {         // fokus zostaje w podglądzie
        const btns = [...lb.querySelectorAll("button")];
        const at = btns.indexOf(document.activeElement);
        e.preventDefault();
        btns[(at + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
      }
    });
    let touchX = null;
    lb.addEventListener("touchstart", e => { touchX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", e => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
      touchX = null;
    });
  });

  /* ---------- aktualności (content/wydarzenia/): wpis widoczny do swojej daty, potem znika sam ---------- */
  czesc("aktualnosci", () => {
    const sekcja = $("#aktualnosci");
    const lista = $("#events-list");
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const wpisy = (window.WYDARZENIA || [])
      .map(e => ({ ...e, d: new Date(e.data + "T00:00:00") }))
      .filter(e => !isNaN(e.d) && e.d >= today)
      .sort((a, b) => a.d - b.d);
    const KADR = { srodek: 1, gora: 1, dol: 1, cale: 1 };   // pole „Kadrowanie zdjęcia” z panelu
    if (!wpisy.length) return;
    sekcja.hidden = false;
    document.querySelectorAll("[data-events-link]").forEach(a => (a.hidden = false));
    wpisy.forEach(e => {
      const dzien = `${e.d.getDate()} ${MIES_D[e.d.getMonth()]} ${e.d.getFullYear()}`;
      const godz = e.od ? `${e.od}${e.do ? "–" + e.do : ""}` : "";
      const meta = [["Gdzie", e.miejsce], ["Godziny", godz], ["Cena", e.cena], ["Miejsca", e.brak_miejsc ? "brak wolnych miejsc" : e.miejsca]]
        .filter(([, v]) => v).map(([k, v]) => `<li><span>${k}</span>${esc(v)}</li>`).join("");
      const link = https(e.zapisy);
      const cta = link
        ? `<a class="btn btn--small" href="${esc(link)}" target="_blank" rel="noopener">Więcej</a>`
        : `<a class="btn btn--small" href="#rezerwacja">Umów wizytę</a>`;
      lista.insertAdjacentHTML("beforeend", `
        <article class="event">
          ${e.zdjecie ? `<div class="event__img event__img--${KADR[e.kadrowanie] ? e.kadrowanie : "srodek"}"><picture>${e.zdjecieW ? `<source type="image/webp" srcset="${esc(e.zdjecieW)}">` : ""}<img src="${esc(e.zdjecie)}" alt="" loading="lazy"></picture></div>` : ""}
          <div class="event__body">
            <p class="event__date">aktualne do ${dzien}</p>
            <h3>${esc(e.tytul)}</h3>
            ${e.opis_html ? `<div class="event__desc">${e.opis_html}</div>` : ""}
            ${meta ? `<ul class="event__meta">${meta}</ul>` : ""}
            <div class="event__cta">${cta}</div>
          </div>
        </article>`);
    });
    reveal(lista);
  });

  /* ---------- opinie: slider (przewijanie z przyciągnięciem, kropki, strzałki, automat co 6 s) ---------- */
  czesc("opinie", () => {
    const box = $("[data-slider]");
    if (!box) return;
    const track = $(".slider__track", box);
    const slajdy = [...track.children];
    const dots = $(".slider__dots", box);
    const [prev, next] = box.querySelectorAll(".slider__btn");
    const ileNaEkranie = () => Math.max(1, Math.round(track.clientWidth / (slajdy[0].getBoundingClientRect().width || 1)));
    const strony = () => Math.max(1, slajdy.length - ileNaEkranie() + 1);
    const obecny = () => {
      const x = track.scrollLeft;
      let best = 0;
      slajdy.forEach((s, i) => { if (Math.abs(s.offsetLeft - track.offsetLeft - x) < Math.abs(slajdy[best].offsetLeft - track.offsetLeft - x)) best = i; });
      return best;
    };
    const idzDo = i => {
      const n = strony();
      i = ((i % n) + n) % n;
      track.scrollTo({ left: slajdy[i].offsetLeft - track.offsetLeft, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    const rysujKropki = () => {
      const n = strony();
      box.querySelector(".slider__controls").hidden = n < 2;
      dots.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" aria-label="Opinia ${i + 1} z ${n}"></button>`).join("");
      zaznacz();
    };
    const zaznacz = () => {
      const i = Math.min(obecny(), strony() - 1);
      dots.querySelectorAll("button").forEach((b, j) => b.setAttribute("aria-current", j === i));
    };
    dots.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { idzDo([...dots.children].indexOf(b)); stop(); } });
    prev.addEventListener("click", () => { idzDo(obecny() - 1); stop(); });
    next.addEventListener("click", () => { idzDo(obecny() + 1); stop(); });
    track.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { e.preventDefault(); idzDo(obecny() + 1); stop(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); idzDo(obecny() - 1); stop(); }
    });
    let t = null;
    track.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(zaznacz, 80); }, { passive: true });
    window.addEventListener("resize", rysujKropki);
    rysujKropki();
    // automat: tylko gdy widać slider, nikt go nie dotyka i nie ma „ogranicz ruch”
    let auto = null, widoczny = false, zatrzymany = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = () => { if (!auto && widoczny && !zatrzymany) auto = setInterval(() => idzDo(obecny() + 1), 6000); };
    const pauza = () => { clearInterval(auto); auto = null; };
    const stop = () => { zatrzymany = true; pauza(); };   // po ręcznym użyciu – bez automatu
    box.addEventListener("pointerenter", pauza);
    box.addEventListener("pointerleave", start);
    box.addEventListener("focusin", pauza);
    box.addEventListener("touchstart", stop, { passive: true });
    if ("IntersectionObserver" in window) new IntersectionObserver(en => { widoczny = en[0].isIntersecting; widoczny ? start() : pauza(); }, { threshold: .4 }).observe(box);
  });

  /* ---------- godziny otwarcia: dzisiejszy dzień w tabeli i „otwarte teraz” w banerze ---------- */
  // pora dnia w scenie: otwarte = dzień (brama w górze), zamknięte = noc (brama w dół, świeci kogut). Podgląd: ?pora=noc / ?pora=dzien
  const ustawPore = otwarte => {
    const p = new URLSearchParams(location.search).get("pora");
    document.documentElement.dataset.pora = p === "noc" || p === "dzien" ? p : (otwarte ? "dzien" : "noc");
  };
  ustawPore(true);
  czesc("godziny", () => {
    const g = cfg.godziny || [];
    if (!g.length) return;
    const teraz = new Date();
    const dzien = teraz.getDay() || 7;                 // 1 = poniedziałek … 7 = niedziela
    const hm = `${String(teraz.getHours()).padStart(2, "0")}:${String(teraz.getMinutes()).padStart(2, "0")}`;
    document.querySelectorAll(".hours tr[data-dni]").forEach(tr => {
      if (tr.dataset.dni.split(",").map(Number).includes(dzien)) tr.classList.add("is-today");
    });
    const dzis = g.find(x => x.dni.includes(dzien));
    const dzisEl = $("[data-dzis]");
    if (dzisEl) dzisEl.textContent = dzis ? `Dziś ${dzis.od}–${dzis.do}` : "Dziś nieczynne";
    const els = document.querySelectorAll("[data-otwarte]");
    if (!els.length) return;
    let html, otwarte = false;
    if (dzis && hm >= dzis.od && hm < dzis.do) {
      html = `Warsztat <b>otwarty</b> – dziś do ${esc(dzis.do)}`;
      otwarte = true;
    } else {
      // najbliższe otwarcie (dziś później albo w kolejnych dniach)
      let tekst = "";
      for (let i = 0; i < 7 && !tekst; i++) {
        const d = ((dzien - 1 + i) % 7) + 1;
        const x = g.find(y => y.dni.includes(d));
        if (!x || (i === 0 && hm >= x.od)) continue;
        tekst = i === 0 ? `dziś od ${x.od}` : i === 1 ? `jutro od ${x.od}` : `${DNI[d % 7]} od ${x.od}`;
      }
      html = `Warsztat teraz zamknięty${tekst ? ` – zapraszamy ${esc(tekst)}` : ""}. <b>Pomoc drogowa działa całą dobę.</b>`;
    }
    els.forEach(el => { el.innerHTML = html; el.classList.toggle("is-open", otwarte); el.hidden = false; });
    ustawPore(otwarte);
  });

  /* ---------- mapa Google: dopiero po kliknięciu (bez połączeń z Google przy wejściu na stronę) ---------- */
  czesc("mapa", () => {
    const map = $("[data-map]");
    const url = map && https(map.dataset.map);
    if (!url) { if (map) map.querySelector("button")?.remove(); return; }
    map.querySelector("button").addEventListener("click", () => {
      map.innerHTML = `<iframe src="${esc(url)}" title="Mapa dojazdu do warsztatu" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
    });
  });

  /* ---------- rezerwacja: własny kalendarz (js/rezerwacje.js + rezerwacje/Kod.gs) ---------- */
  // Kalendarz uruchamia się, gdy sekcja jest blisko ekranu – zapytanie o wolne terminy (do Google) nie idzie
  // od każdego, kto tylko otworzy stronę, i nie zużywa limitów skryptu.
  czesc("rezerwacje", () => {
    const booking = $("#booking");
    const demoRez = new URLSearchParams(location.search).get("rezerwacje") === "demo";
    // „Przyjmuję rezerwacje online” odznaczone w panelu → komunikat z panelu zamiast kalendarza
    const wstrzymane = cfg.rezerwacjeWstrzymane && !demoRez;
    const start = () => {
      if (wstrzymane || !((cfg.rezerwacjeUrl || demoRez) && window.initRezerwacje && window.initRezerwacje(booking, cfg))) {
        if (window.pokazBrakRezerwacji) window.pokazBrakRezerwacji(booking, cfg, wstrzymane);
        else booking.innerHTML = `<div class="booking__placeholder"><p>Rezerwacje chwilowo niedostępne – <a href="#kontakt">zadzwoń albo napisz</a>.</p></div>`;
      }
    };
    if (!("IntersectionObserver" in window)) return start();
    // obserwacja dopiero po wczytaniu strony – wcześniej (bez zdjęć) strona jest krótka i sekcja „wydaje się” blisko
    const obserwuj = () => {
      const obs = new IntersectionObserver(en => {
        if (en.some(e => e.isIntersecting)) { obs.disconnect(); start(); }
      }, { rootMargin: "600px 0px" });
      obs.observe(booking);
    };
    if (document.readyState === "complete") obserwuj();
    else window.addEventListener("load", obserwuj, { once: true });
  });

  /* ---------- kontakt i ikony social ---------- */
  czesc("kontakt", () => {
    const c = cfg.contact || {};
    const list = $("#contact-list");
    const row = (label, html) => { if (html) list.insertAdjacentHTML("beforeend", `<li><span>${label}</span><div>${html}</div></li>`); };
    if (c.email) row("E-mail", `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`);
    if (c.address) row("Adres", esc(c.address));
    if (c.area) row("Dojazd", esc(c.area));

    const s = cfg.social || {};
    const ICONS = {
      facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H7.9v3h2.6V21h3z"/></svg>',
      instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor"/></svg>',
    };
    const NAMES = { facebook: "Facebook", instagram: "Instagram" };
    document.querySelectorAll("[data-social]").forEach(box => {
      Object.keys(ICONS).forEach(k => {
        const url = https(s[k]);
        if (!url) return;
        box.insertAdjacentHTML("beforeend",
          `<a href="${esc(url)}" target="_blank" rel="noopener" aria-label="${NAMES[k]}">${ICONS[k]}<span>${NAMES[k]}</span></a>`);
      });
    });
    $("#year").textContent = new Date().getFullYear();
  });
})();
