# Kalendarz Kibica

Kalendarz meczów ulubionych klubów i reprezentacji, rozgrywek i Formuły 1 (sezon 2026/27), z tabelami i przyciskiem dodawania do Kalendarza Google. Wynikiem budowania jest **jeden plik HTML**.

## Jak używać

Wymagany Node.js 24.

```bash
npm install        # tylko za pierwszym razem
npm run build      # tworzy dist/index.html i dist/Kalendarz_Kibica.html
```

`dist/Kalendarz_Kibica.html` można otworzyć dwuklikiem albo wysłać znajomym. Plik zawiera dane startowe, a po otwarciu sam dociąga nowsze (nie częściej niż raz na godzinę). Ikony wymagają internetu.

| Polecenie | Działanie |
|---|---|
| `npm run update` | uzupełnia `data/data.json` (od ostatniej aktualizacji minus 14 dni do końca sezonu) |
| `npm run update -- --full` | pobiera cały sezon od nowa |
| `npm test` | testy |

Po `npm run update` trzeba jeszcze raz uruchomić `npm run build`.

## Publikacja na GitHub Pages

1. Utwórz repozytorium na GitHubie i wypchnij do niego gałąź `main`.
2. W **Settings → Pages → Source** wybierz **GitHub Actions**.
3. W zakładce **Actions** uruchom „Aktualizacja danych i publikacja” przyciskiem **Run workflow**.

Potem workflow działa sam w każdy poniedziałek i po każdym pushu do `main` (po pushu tylko buduje i publikuje, bez pobierania danych). Dane zapisuje commitem, więc przed własnym pushem zrób `git pull`.

## Budowa

```
src/core/     konfiguracja, pobieranie, okna dat, scalanie (wspólne dla przeglądarki i skryptów)
src/ui/       widoki, filtr, tabele
scripts/      aktualizacja danych i budowanie
data/         data.json – dane startowe
tests/        testy (node --test)
```

- **Nowa ulubiona drużyna:** wpis w `FAVORITES` w `src/core/config.js` (identyfikator drużyny z ESPN).
- **Polskie nazwy drużyn:** `TEAM_NAMES_PL` w tym samym pliku.
- **Nowy sezon:** `SEASON_MONTHS` w `config.js`, `F1_YEARS` w `src/core/update.js`, lista lat `YEARS` w `src/ui/main.js`.

## Ograniczenia

- Dane piłkarskie pochodzą z publicznego, ale **nieoficjalnego** API ESPN. Może się zmienić lub przestać działać bez ostrzeżenia. Warunki korzystania nie zostały zweryfikowane. F1: [Jolpica](https://github.com/jolpica/jolpica-f1).
- Gdy pobranie się nie uda, strona pokazuje starsze dane i informuje o tym.
- ESPN odrzuca przeglądarki bezgłowe (testowe), więc automatyczne testy w przeglądarce nie pobiorą prawdziwych danych.
- Brak źródła dla Pucharu Ligi i Superpucharu Portugalii. Nie ma też meczów towarzyskich klubów ani sprintów F1.
- W ligach mecze są pogrupowane w serie (weekend albo środek tygodnia), bez numerów kolejek.
- Ustawienia i własne kluby są zapisane w `localStorage`, osobno na każdym urządzeniu.
