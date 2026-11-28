/* =========================================================
   USTAWIENIA TECHNICZNE (dla Adriana) – rezerwacje i formularz kontaktowy.
   Treści strony (teksty, ceny, kontakt, zdjęcia) edytuje się w panelu Pages CMS.
   ========================================================= */
window.SITE_CONFIG = {
  // ⭐ WŁASNE REZERWACJE (Google Apps Script + Kalendarz Google) – patrz rezerwacje/INSTRUKCJA.md.
  // Wklej adres wdrożenia skryptu (kończy się na /exec). Ten sam skrypt obsługuje formularz kontaktowy.
  // Gdy puste – zamiast kalendarza jest prośba o kontakt mailowy, a formularz kontaktowy nie działa.
  // Podgląd bez skryptu (przykładowe terminy): dopisz do adresu strony ?rezerwacje=demo
  rezerwacjeUrl: "",
  // Usługi do rezerwacji (czas i opis), kontakt i social media pochodzą z panelu (content/*.json)
  // i są dopisywane do tych ustawień w js/dane.js przy budowaniu strony.
  // Skrypt Google bierze nazwy i czas pakietów z tego samego cennika (opublikowany rezerwacje.json).

  // STATUS NAPRAWY (ekran „Kierowca”, js/kierowca.js): adres arkusza Google opublikowanego jako CSV
  // (Plik → Udostępnij → Opublikuj w internecie → CSV). Kolumny: numer, etap (1–5), uwagi, data.
  // Etapy: 1 przyjęte, 2 diagnoza, 3 czekamy na części, 4 w naprawie, 5 gotowe do odbioru.
  // W arkuszu TYLKO numer zlecenia – bez nazwisk i numerów rejestracyjnych (arkusz jest publiczny).
  // Puste = tryb pokazowy (przykładowe numery 1001–1005).
  statusNaprawyUrl: "",

  // PRZED / PO (ekran „Warsztat”): pary zdjęć, np. { przed: "media/przedpo/progi-przed.jpg", po: "media/przedpo/progi-po.jpg", opis: "Progi – usunięta korozja" }
  // Pusta lista = przykład z rysunkiem tarczy hamulcowej (oznaczony „przykład”).
  przedPo: [],

};
