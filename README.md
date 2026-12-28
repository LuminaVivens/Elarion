# Elarion — Przebudzenie Rdzenia i Rezonans Pustki

Izometryczny city-builder online osadzony w uniwersum **Lumina Vivens**. Gracz rozbudowuje monumentalną płytę główną wokół Rdzenia Procesora, prowadzi magistrale zasilania, dokłada warstwy modułów i odblokowuje kolejne sektory.

Docelowy adres projektu: `elarion.luminavivens.eu`.

## Obecny fundament

- konta Strażników i sesje w bezpiecznym ciasteczku HTTP-only;
- serwerowy zapis świata w SQLite, współdzielony między urządzeniami;
- serwerowa walidacja kosztów, kolizji, rozszerzeń, ulepszeń i nagród;
- produkcja zależna od zasilania oraz naliczanie czasu nieobecności do 24 godzin;
- wersjonowanie świata i wykrywanie konfliktów między kartami lub urządzeniami;
- izometryczna plansza 3 × 3 sektory, 8 × 8 gniazd na sektor;
- zadania Rdzenia, widok przybliżenia, przesuwanie planszy i ambient;
- darmowe przenoszenie modułów z zachowaniem UID i warstw;
- zwrot 50% ceny budowy oraz ulepszeń przy usuwaniu modułu;
- katalog budowy z miniaturami, kategoriami i wyszukiwarką;
- Akt II „Rezonans Pustki”: dwuminutowe wyprawy Strażników, Archiwum Pustki i zadania VII–IX;
- Kompas Pustki jako unikalny artefakt z serwerowym UID i premią do Rezonansu;
- automatyczna migracja dotychczasowych zapisów bez utraty zasobów, budynków ani zadań;
- trwały identyfikator każdego egzemplarza, przygotowany pod późniejszy mint na życzenie.

**NFT i płatności nie są jeszcze aktywne.** Interfejs nie tworzy pozornych tokenów. Kolejny etap to kontrakt na testnecie, mint na życzenie i portfel kolekcjonerski.

## Uruchomienie lokalne

Wymagany Node.js 20 lub nowszy.

```bash
npm ci
npm run dev
```

Gra działa na `http://localhost:3000`. Baza powstaje w `data/elarion.db`.

## Samodzielny pakiet produkcyjny

```bash
npm run build
node dist/boot.js
```

Katalog `dist` zawiera serwer, wymagane zależności i zasoby statyczne. Nie zawiera lokalnej bazy ani kont testowych.

## Kontrola jakości

```bash
npm test
npm run lint
npm run build
```

Testy obejmują ekonomię, kolizje budowli, zasilanie, produkcję, nagrody, rozszerzenia, limity warstw, nowy cykl oraz pełną ścieżkę Aktu II i migrację starszych zapisów.

## Produkcyjny zapis danych

Stan świata znajduje się w pliku SQLite, dlatego środowisko publiczne musi mieć **trwały wolumen**. Bez wolumenu restart lub ponowne wdrożenie kontenera może usunąć konta i światy.

```bash
docker build -t elarion .
docker run -p 3000:3000 -v elarion-data:/data elarion
```

W kontenerze `ELARION_DATA_DIR=/data`. Przed otwarciem publicznej wersji należy też skonfigurować HTTPS, limit prób logowania na poziomie infrastruktury oraz kopię zapasową wolumenu. Subdomena `elarion.luminavivens.eu` powinna wskazywać na serwer z takim trwałym dyskiem.

## Architektura

- `src/lib/worldEngine.ts` — współdzielone, deterministyczne reguły świata;
- `src/server/` — konta, sesje, baza i transakcje akcji;
- `src/app/api/` — wejścia API Next.js;
- `src/components/board/` — izometryczna płyta i moduły;
- `src/config/` — definicje budynków i zadań;
- `tests/` — testy silnika gry.

Przeglądarka nie przesyła pełnego stanu zasobów ani planszy. Wysyła wyłącznie polecenie i numer znanej wersji; serwer wykonuje operację i zwraca nowy autorytatywny stan.
