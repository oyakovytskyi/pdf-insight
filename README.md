# PDF Insight

Wersja produkcyjna: scalony PR #1 (commit 847459d). [Backend](https://github.com/oyakovytskyi/pdf-insight/actions/runs/49888158949) i [GitHub Pages](https://github.com/oyakovytskyi/pdf-insight/actions/runs/49888158860) wdrożono pomyślnie. W publicznej przeglądarce przetestowano fakturę (18,1 s) i 12-stronicową umowę ze skanowanym aneksem (93,4 s), w obu przypadkach z pobraniem JSON. Umowa przekroczyła cel 30 s; wynik AI należy zweryfikować z dokumentem przed decyzją prawną lub finansową.

Narzędzie do odczytu PDF, podsumowania i eksportu danych JSON. React 19, TypeScript strict, Vite, PDF.js, selektywny Tesseract OCR, Zod, Cloudflare Workers AI i Durable Objects.

Demo: https://oyakovytskyi.github.io/pdf-insight/ (status wdrożenia w docs/project-memory/progress.md).
API: https://pdf-insight-api.oyakovytskyi-pdf-insight.workers.dev/health

## Uruchomienie

Node 24. `npm ci`, skopiuj `.env.example` do `.env`, ustaw publiczny VITE_API_URL. `npm run dev`. Backend: `npx wrangler login`, `npm run api:dev -- --env local`. Produkcja: `npm run api:deploy`. Klucze API nie są wymagane: binding AI korzysta z uprawnień konta Cloudflare. Nie umieszczaj tokenu Cloudflare we frontendzie.

`npm run check` sprawdza format, lint, typy, testy Vitest i build. `npm run test:e2e` uruchamia testy przeglądarki po instalacji Chromium (`npx playwright install chromium`).

## Architektura

```mermaid
flowchart LR
  PDF --> Browser[PDF.js / opcjonalny OCR]
  Browser -->|tekst i numery stron| API[Worker: walidacja / limity]
  API --> Budget[Durable Object: budżet dzienny]
  API --> AI[Cloudflare Workers AI]
  AI --> Zod[Walidacja + jedna ponowna próba]
  Zod --> UI[React: wynik / JSON / eksport]
```

PDF pozostaje w przeglądarce. Wyodrębniony tekst trafia do Cloudflare Workers AI. Historia zawiera wyłącznie wyniki, jest dobrowolna i usuwalna. Model nie ma narzędzi ani dostępu do sekretów. Treść dokumentu jest niezaufanymi danymi w osobnej roli wiadomości. JSON schema i Zod ograniczają format; nie gwarantują prawdziwości ani pełnej odporności na prompt injection.

## Decyzje i ograniczenia

Osobny Worker jest konieczny, ponieważ GitHub Pages hostuje pliki statyczne. Wspólna Zod schema eliminuje rozbieżności kontraktu. Durable Object serializuje globalny budżet i limity klientów; CORS nie jest uwierzytelnianiem. Model GPT-OSS 120B udostępnia tryb JSON i jest dostępny przez binding Cloudflare bez osobnego klucza. Wersja publikowana ogranicza tekst do 28 000 znaków, aby używać jednego przebiegu AI; podział i scalanie dłuższych dokumentów pozostają odroczone.

Maksymalnie 10 MB, 100 stron, OCR do 5 stron (polski/angielski), 90 s limit odczytu oraz limit analizy 65 s, lub 180 s dla dokumentu z OCR. OCR i skomplikowane dokumenty mogą przekroczyć cel 30 s. Nieodczytane strony wymagają świadomej decyzji o niepełnej analizie. Odczyt tabel i kolumn jest heurystyczny; tekst z fragmentów PDF może wymagać weryfikacji. Rozpoznawanie skanów może mylić kwoty i daty. Strony mieszane z wystarczającą warstwą tekstową nie otrzymują dodatkowego OCR.

Darmowa pula Cloudflare AI ma limit dzienny; wyczerpanie powoduje błąd usługi. Limit aplikacji wynosi 30 analiz dziennie i 3 na minutę na skrót adresu klienta. Anulowanie zatrzymuje oczekiwanie aplikacji; uruchomiona inferencja platformy może nadal się zakończyć. 14-dniowej dostępności nie można udowodnić w dniu publikacji.

## CI/CD

GitHub Actions wykonuje komplet kontroli i publikuje Pages dopiero po ich sukcesie. Backend wdraża osobny workflow z ograniczonym tokenem w sekretach GitHub i włączoną zmienną BACKEND_AUTODEPLOY. Wdrożenie i kontrola publicznego endpointu zostały potwierdzone. Osobny workflow sprawdza dostępność co sześć godzin; 14 dni obserwacji nadal wymaga upływu czasu. Vite base `/pdf-insight/`, PDF worker jest zasobem bundlera. Brak routera, brak problemu z bezpośrednimi ścieżkami.

Inspiracja wizualna: ciemny redakcyjny układ briefu, limonkowy akcent, techniczne etykiety, cztery etapy. Dokumenty rekrutacyjne nie są publikowane.

Szczegóły wymagań: docs/project-memory/requirements.md. Wyniki weryfikacji: docs/project-memory/progress.md. Zasady pracy: CLAUDE.md (AGENTS.md odsyła do tego samego źródła). AI_LOG.md zawiera rzeczywiste działania i błędy. Konfiguracje Claude są materiałem do przyszłej pracy; nie oznaczają wykonania sesji Claude Code.

## Rozmowa techniczna

Odczyt PDF odbywa się w przeglądarce, co ogranicza transfer binarnych dokumentów. PDF.js korzysta z osobnego workera. Numer strony i źródło (tekst/OCR/brak odczytu) pozostają przy tekście. Worker API waliduje żądanie, rezerwuje trwały budżet i wysyła dane do modelu w roli user. System prompt opisuje wyłącznie zadanie ekstrakcji. Model nie ma narzędzi. Odpowiedź jest sprawdzana, a błędny format otrzymuje jedną ponowną próbę. Metadane pliku nadpisuje aplikacja. React bezpiecznie wyświetla tekst. Eksport zawiera pełny kontrakt briefu.

Najważniejszy kompromis: limit tekstu i jawny błąd zamiast niezweryfikowanego map/reduce. Selektywny OCR jest kosztowny i niedoskonały. Wspólny schema i testy granic są ważniejsze od pozornej gwarancji AI. CORS ogranicza przeglądarki, ale trwały budżet ogranicza koszty również przy klientach spoza przeglądarki. Publiczny demo bez logowania zawsze ma ryzyko wyczerpania limitów.

![Rzeczywista aplikacja](docs/screenshots/desktop.png)

## Język interfejsu

Domyślnie polski. Przełącznik PL / EN w nagłówku zmienia interfejs i zapamiętuje świadomy wybór na urządzeniu. Treść analizy pozostaje w języku dokumentu, a klucze JSON po angielsku. Zmiana języka interfejsu nie zmienia eksportowanych danych.
