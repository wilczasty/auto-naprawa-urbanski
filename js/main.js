(() => {
  const cfg = window.SITE_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const { esc, https, MIES_D, MIES_KR, DNI } = window.EK;   // js/wspolne.js
  // każda część strony osobno – błąd w jednej (np. w wydarzeniach) nie wyłącza pozostałych
  const czesc = (nazwa, fn) => {
    try { fn(); } catch (e) {
      console.error(`[${nazwa}]`, e);
      if (nazwa === "widoki") document.documentElement.classList.replace("js", "no-js");   // ekrany jeden pod drugim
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

  /* ---------- ekrany (wersja B): każdy section[data-view] to osobny ekran, adres #id wybiera ekran ----------
     Działa „wstecz” w przeglądarce i linki do elementów w środku ekranu (np. #opinie → ekran Warsztat).
     Przejście: View Transitions API (gdy jest), kierunek animacji wg kolejności ekranów. */
  czesc("widoki", () => {
    const views = [...document.querySelectorAll("[data-view]")];
    if (!views.length) return;
    const ids = views.map(v => v.id);
    const linki = [...document.querySelectorAll("[data-nav]")];
    const bezRuchu = matchMedia("(prefers-reduced-motion: reduce)");
    if (!document.startViewTransition) document.documentElement.classList.add("bez-vt");
    let obecny = null;
    const cel = hash => {
      let id = String(hash || "").replace(/^#/, "");
      try { id = decodeURIComponent(id); } catch {}
      if (!id) return { v: views[0] };
      const el = document.getElementById(id);
      if (!el) return { v: views[0] };
      const v = el.closest("[data-view]");
      return v ? { v, el: el === v ? null : el } : null;    // np. #tresc (link „przejdź do treści”) – bez zmiany ekranu
    };
    const pokaz = ({ v, el }, { anim = true, fokus = true } = {}) => {
      if (v === obecny) { if (el) el.scrollIntoView({ behavior: bezRuchu.matches ? "auto" : "smooth" }); return; }
      const poprz = obecny;
      obecny = v;
      document.documentElement.dataset.kierunek = poprz && ids.indexOf(v.id) < ids.indexOf(poprz.id) ? "wstecz" : "dalej";
      const zmien = () => {
        views.forEach(x => x.classList.toggle("is-active", x === v));
        linki.forEach(a => (a.dataset.nav === v.id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
        if (el) el.scrollIntoView(); else window.scrollTo(0, 0);
        if (fokus) {   // czytnik ekranu i klawiatura zaczynają od nagłówka nowego ekranu
          const h = (el || v).querySelector("h1, h2");
          if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
        }
        window.dispatchEvent(new Event("resize"));            // np. kropki slidera liczą się od nowa
        document.dispatchEvent(new CustomEvent("widok", { detail: v.id }));
      };
      if (anim && poprz && document.startViewTransition && !bezRuchu.matches) document.startViewTransition(zmien);
      else zmien();
    };
    window.addEventListener("hashchange", () => { const c = cel(location.hash); if (c) pokaz(c); });
    pokaz(cel(location.hash) || { v: views[0] }, { anim: false, fokus: false });
    // kliknięcie aktywnej pozycji menu – powrót na górę ekranu
    linki.forEach(a => a.addEventListener("click", e => {
      if (obecny && a.dataset.nav === obecny.id && location.hash === "#" + obecny.id) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    }));
  });

  /* ---------- usługi: filtry grup i okienka „na czym to polega” (<dialog>) ---------- */
  czesc("uslugi", () => {
    const tiles = [...document.querySelectorAll("[data-tiles] .tile")];
    const chips = $("[data-chips]");
    const numeruj = () => tiles.filter(t => !t.hidden).forEach((t, i) => {
      t.style.setProperty("--i", Math.min(i, 12));
      t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";   // animacja od nowa
    });
    chips?.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      chips.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
      tiles.forEach(t => (t.hidden = b.dataset.kat !== "all" && t.dataset.kat !== b.dataset.kat));
      numeruj();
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

  /* ---------- wersja E: kokpit – hologram auta na komputerze pokładowym + klikalne elementy ----------
     Model to zbiór odcinków 3D (x = długość auta, przód w +x; y = wysokość; z = szerokość), w grupach.
     Co klatkę obracamy go wokół osi pionowej, rzutujemy z perspektywą i wpisujemy jako „d” ścieżek w <g data-holo>.
     Grupa podświetla się w CSS wg data-akt (klucz / klima / 4x4 / laweta = ikona grupy usług w content/oferta.json). */
  czesc("kokpit", () => {
    const kokpit = $("[data-kokpit]");
    if (!kokpit) return;
    const holo = $("[data-holo]", kokpit);
    const G = {};
    const odc = (g, a, b) => (G[g] ||= []).push([a, b]);
    const petla = (g, pkt, zamknij = true) => pkt.forEach((p, i) => (i < pkt.length - 1 || zamknij) && odc(g, p, pkt[(i + 1) % pkt.length]));
    const okrag = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));

    // nadwozie: profil boczny (z nadkolami) „wyciągnięty” na szerokość; dach węższy niż dół
    const KOLO_X = 1.45, KOLO_Y = 0.42, KOLO_R = 0.42;
    const luk = (cx, od, doo) => Array.from({ length: 9 }, (_, i) => { const t = od + (doo - od) * i / 8; return [cx + 0.53 * Math.cos(t), KOLO_Y + 0.53 * Math.sin(t)]; });
    const profil = [[2.26, .48], [2.3, .95], [2.14, 1.1], [1.0, 1.16], [.52, 1.78], [-1.94, 1.8], [-2.18, 1.72], [-2.22, .48],
      ...luk(-KOLO_X, Math.PI, 0), ...luk(KOLO_X, Math.PI, 0)];
    const szer = y => (y > 1.4 ? .8 : .97);
    [1, -1].forEach(s => petla("nadwozie", profil.map(([x, y]) => [x, y, s * szer(y)])));
    profil.slice(0, 8).forEach(([x, y]) => odc("nadwozie", [x, y, szer(y)], [x, y, -szer(y)]));
    // okna, słupki, drzwi
    [1, -1].forEach(s => {
      const z = s * .93;
      petla("okna", [[.94, 1.2, z], [.54, 1.7, z * .88], [-1.9, 1.72, z * .88], [-2.1, 1.62, z * .9], [-2.12, 1.2, z]]);
      odc("okna", [-.42, 1.2, z], [-.42, 1.71, z * .88]); odc("okna", [-1.32, 1.2, z], [-1.32, 1.72, z * .88]);
      odc("nadwozie", [.9, .56, s * .97], [.9, 1.16, s * .97]); odc("nadwozie", [-.46, .56, s * .97], [-.46, 1.16, s * .97]);
      odc("nadwozie", [.6, 1.02, s * .99], [.36, 1.02, s * .99]); odc("nadwozie", [-.76, 1.02, s * .99], [-1, 1.02, s * .99]);
      // reflektory
      petla("nadwozie", okrag(10, t => [2.31, .84 + .09 * Math.sin(t), s * .66 + .09 * Math.cos(t)]));
    });
    [.62, .72, .82].forEach(y => odc("nadwozie", [2.3, y, .5], [2.3, y, -.5]));   // atrapa
    // koło zapasowe na tylnych drzwiach
    petla("teren", okrag(14, t => [-2.3, 1.02 + .36 * Math.sin(t), .36 * Math.cos(t)]));
    petla("teren", okrag(10, t => [-2.32, 1.02 + .18 * Math.sin(t), .18 * Math.cos(t)]));
    // bagażnik dachowy, belka LED, snorkel, wyciągarka
    [.7, -.7].forEach(z => { odc("teren", [.3, 1.96, z], [-1.8, 1.96, z]); odc("teren", [.2, 1.79, z], [.2, 1.96, z]); odc("teren", [-1.7, 1.8, z], [-1.7, 1.96, z]); });
    [.25, -.5, -1.25, -1.78].forEach(x => odc("teren", [x, 1.96, .7], [x, 1.96, -.7]));
    petla("teren", [[.42, 1.93, .62], [.42, 2.03, .62], [.42, 2.03, -.62], [.42, 1.93, -.62]]);
    petla("teren", [[1.55, 1.1, .99], [.95, 1.2, .99], [.62, 1.86, .9], [.86, 1.9, .9]], false);
    petla("teren", [[2.3, .5, .34], [2.44, .5, .34], [2.44, .72, .34], [2.44, .72, -.34], [2.44, .5, -.34], [2.3, .5, -.34]], false);
    odc("teren", [2.44, .6, 0], [2.56, .52, 0]);
    // silnik pod maską
    const sil = [[1.18, .62], [2.02, .62], [2.02, 1.04], [1.18, 1.04]];
    [.5, -.5].forEach(z => petla("silnik", sil.map(([x, y]) => [x, y, z])));
    sil.forEach(([x, y]) => odc("silnik", [x, y, .5], [x, y, -.5]));
    [1.35, 1.55, 1.75].forEach(x => petla("silnik", okrag(8, t => [x + .07 * Math.cos(t), 1.04, .07 * Math.sin(t) + .2])));
    petla("silnik", okrag(12, t => [2.04, .8 + .14 * Math.sin(t), -.25 + .14 * Math.cos(t)]));     // koło pasowe
    // koła (opona: dwa okręgi + łączenia, felga, szprychy) i amortyzatory
    [[KOLO_X, 1], [KOLO_X, -1], [-KOLO_X, 1], [-KOLO_X, -1]].forEach(([cx, s]) => {
      const zew = okrag(16, t => [cx + KOLO_R * Math.cos(t), KOLO_Y + KOLO_R * Math.sin(t), s * 1.02]);
      const wew = okrag(16, t => [cx + KOLO_R * Math.cos(t), KOLO_Y + KOLO_R * Math.sin(t), s * .74]);
      petla("kola", zew); petla("kola", wew);
      zew.forEach((p, i) => i % 2 === 0 && odc("kola", p, wew[i]));
      petla("kola", okrag(10, t => [cx + .22 * Math.cos(t), KOLO_Y + .22 * Math.sin(t), s * 1.04]));
      for (let i = 0; i < 5; i++) { const t = i / 5 * Math.PI * 2; odc("kola", [cx, KOLO_Y, s * 1.04], [cx + .22 * Math.cos(t), KOLO_Y + .22 * Math.sin(t), s * 1.04]); }
      const spr = Array.from({ length: 9 }, (_, i) => [cx + (i % 2 ? .07 : -.07), KOLO_Y + .05 + i * .075, s * .66]);
      petla("zaw", spr, false);
    });
    // klimatyzacja: wentylator w desce + strumienie powietrza w kabinie (falują w czasie)
    const wiatrak = okrag(10, t => [.86, 1.1 + .16 * Math.sin(t), .16 * Math.cos(t)]);
    petla("klima", wiatrak);
    const strumienie = [-.45, 0, .45].map(z => ({ z, y: 1.38 }));
    // podłoże: okręgi i podziałka
    const grunt = [];
    [2.9, 3.2].forEach(r => grunt.push(...okrag(40, t => [r * Math.cos(t), 0, r * Math.sin(t)]).map((p, i, a) => [p, a[(i + 1) % a.length]])));
    for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2; grunt.push([[3.2 * Math.cos(t), 0, 3.2 * Math.sin(t)], [3.45 * Math.cos(t), 0, 3.45 * Math.sin(t)]]); }

    const sciezki = {};
    holo.querySelectorAll("path[data-g]").forEach(p => (sciezki[p.dataset.g] = p));
    const CX = 800, CY = 742, S = 64, D = 9, POCH = -0.32;
    const cp = Math.cos(POCH), sp = Math.sin(POCH);
    const klatka = (kat, czas) => {
      const ca = Math.cos(kat), sa = Math.sin(kat);
      const rzut = ([x, y, z]) => {
        const X = x * ca + z * sa, Z = -x * sa + z * ca, Y = y - .9;
        const Y2 = Y * cp - Z * sp, Z2 = Y * sp + Z * cp;
        const f = D / (D - Z2);
        return (CX + X * S * f).toFixed(1) + " " + (CY - Y2 * S * f).toFixed(1);
      };
      const d = lista => lista.map(([a, b]) => "M" + rzut(a) + "L" + rzut(b)).join("");
      // strumienie powietrza
      G.klima = G.klima.filter(o => !o.wiatr);
      strumienie.forEach(({ z, y }) => {
        let poprz = null;
        for (let i = 0; i <= 10; i++) {
          const x = .8 - i * .26, p = [x, y + .06 * Math.sin(i * .9 - czas * 4 + z * 3), z];
          if (poprz && i % 2) { const o = [poprz, p]; o.wiatr = true; G.klima.push(o); }
          poprz = p;
        }
      });
      for (const g in sciezki) sciezki[g].setAttribute("d", d(g === "grunt" ? grunt : (G[g] || [])));
    };

    // animacja tylko, gdy kokpit widać (ekran Start, karta przeglądarki na wierzchu)
    const bezRuchu = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let kat = .7, widac = true, ost = 0, rid = 0;
    const tik = t => {
      rid = 0;
      if (!widac || document.hidden) return;
      const dt = ost ? Math.min(t - ost, 60) / 1000 : 0;
      ost = t; kat += dt * .45;
      klatka(kat, t / 1000);
      rid = requestAnimationFrame(tik);
    };
    const start = () => { if (!bezRuchu && !rid) { ost = 0; rid = requestAnimationFrame(tik); } };
    klatka(kat, 0);
    if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { widac = e.isIntersecting; if (widac) start(); }).observe(kokpit);
    document.addEventListener("visibilitychange", () => !document.hidden && start());
    start();

    // zegar na ekranie komputera
    const zegar = $("[data-zegar]", kokpit);
    const ustawZegar = () => { if (zegar) zegar.textContent = new Date().toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" }); };
    ustawZegar(); setInterval(ustawZegar, 20000);

    // panel HUD: listy usług z kafelków ekranu Usługi
    const hud = $("[data-hud]", kokpit);
    const karty = [...hud.querySelectorAll("[data-hud-kat]")];
    karty.forEach(k => {
      const lista = $("[data-hud-lista]", k);
      document.querySelectorAll(`[data-tiles] .tile[data-kat="${CSS.escape(k.dataset.hudKat)}"]`).forEach(t => {
        const btn = $("[data-pop]", t), tytul = $(".tile__title", t)?.textContent || "";
        const li = document.createElement("li");
        li.innerHTML = `<button type="button" data-otworz="${esc(btn.dataset.pop)}">${$(".tile__icon", t)?.outerHTML.replace("tile__icon", "") || ""}<span>${esc(tytul)}</span></button>`;
        lista.append(li);
      });
    });
    const tekstEkranu = $("[data-ekran-tekst]", kokpit);
    const spoty = [...kokpit.querySelectorAll(".spot[data-kat]")];
    const skroty = [...document.querySelectorAll(".skroty [data-kat]")];
    const telefon = matchMedia("(max-width: 960px)");
    const wybierz = (kat, { przewin = false } = {}) => {
      holo.dataset.akt = kat || "";
      kokpit.classList.toggle("is-wybrany", !!kat);
      spoty.forEach(s => s.classList.toggle("is-active", !!kat && s.dataset.kat === kat));
      skroty.forEach(b => b.setAttribute("aria-pressed", b.dataset.kat === kat));
      let karta = null;
      karty.forEach(k => { const ta = k.dataset.hudKat === kat; k.hidden = !ta; if (ta) karta = k; });
      $("[data-hud-pusty]", hud).hidden = !!karta;
      if (tekstEkranu) tekstEkranu.textContent = karta ? "SKAN: " + $(".hud__tytul", karta).textContent.toUpperCase() + " · " + $("[data-hud-lista]", karta).children.length + " USŁ." : "SKAN POJAZDU · WYBIERZ ELEMENT KOKPITU";
      if (karta && przewin && telefon.matches) hud.scrollIntoView({ behavior: bezRuchu ? "auto" : "smooth", block: "start" });
    };
    // filtr na ekranie Usługi (przyciski grup)
    const filtruj = kat => {
      const b = document.querySelector(`[data-chips] button[data-kat="${CSS.escape(kat || "all")}"]`);
      if (b && b.getAttribute("aria-pressed") !== "true") b.click();
    };
    kokpit.addEventListener("click", e => {
      const spot = e.target.closest(".spot[data-kat]");
      if (spot) {
        if (!spot.dataset.kat) { filtruj(""); return; }              // ekran komputera → wszystkie usługi
        e.preventDefault();
        wybierz(holo.dataset.akt === spot.dataset.kat ? "" : spot.dataset.kat, { przewin: true });
        return;
      }
      if (e.target.closest("[data-hud-zamknij]")) { wybierz(""); return; }
      const f = e.target.closest("[data-filtr]");
      if (f) { filtruj(f.dataset.filtr); return; }
      const o = e.target.closest("[data-otworz]");
      if (o) {   // usługa z listy → ekran Usługi z filtrem grupy i od razu okienko „na czym polega”
        filtruj(holo.dataset.akt);
        const otworz = () => { const d = document.getElementById(o.dataset.otworz); if (d?.showModal && !d.open) d.showModal(); };
        document.addEventListener("widok", () => setTimeout(otworz, 60), { once: true });
        location.hash = "#uslugi";
      }
    });
    skroty.forEach(b => b.addEventListener("click", () => wybierz(holo.dataset.akt === b.dataset.kat ? "" : b.dataset.kat, { przewin: true })));
    // podgląd: ?skan=klucz|klima|4x4|laweta – od razu wybrana grupa
    const skan = new URLSearchParams(location.search).get("skan");
    if (skan && karty.some(k => k.dataset.hudKat === skan)) wybierz(skan);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && holo.dataset.akt && !document.querySelector("dialog[open]")) wybierz(""); });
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
