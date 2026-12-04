**Polski** | [English](README.md)

# Klon Too Good To Go

Klon platformy „Too Good To Go”: lokale (piekarnie, kawiarnie, supermarkety) sprzedają ze zniżką paczki z jedzeniem, które zostało na koniec dnia. Użytkownik rezerwuje paczkę, dostaje kod odbioru i odbiera ją w lokalu w wyznaczonym oknie czasowym.

To projekt na kurs Bazy danych (Politechnika Wrocławska). **Najważniejsza jest baza danych.** API i aplikacja mobilna służą do testowania bazy i pokazania przykładów jej użycia.

- [Schemat bazy danych](#schemat-bazy-danych)
- [W czym napisane są schematy](#w-czym-napisane-są-schematy)
- [Bezpieczeństwo](#bezpieczeństwo)
- [Szybki start](#szybki-start)
- [Testy](#testy)
- [Endpointy API](#endpointy-api)
- [Struktura projektu](#struktura-projektu)

---

## Schemat bazy danych

PostgreSQL 16, 6 tabel, 5 typów enum. Źródłem prawdy jest `packages/database/prisma/schema.prisma` oraz dwie migracje SQL.

### a. Diagram ER

`float8` to alias PostgreSQL dla `double precision`. Dla kolumn enum jako typ podano nazwę enuma.

```mermaid
erDiagram
    User ||--o{ Store : "jest wlascicielem"
    Store ||--o{ SurpriseBag : "oferuje"
    SurpriseBag ||--o{ Order : "jest zamawiana w"
    User ||--o{ Order : "sklada"
    Order ||--o| Payment : "jest oplacane przez"
    User ||--o{ Favorite : "oznacza"
    Store ||--o{ Favorite : "jest oznaczony w"

    User {
        text id PK
        text email UK
        text passwordHash "nullable, scrypt"
        text name
        text phone "nullable"
        UserRole role "default CUSTOMER"
        float8 latitude "nullable"
        float8 longitude "nullable"
        timestamp createdAt
        timestamp updatedAt
    }

    Store {
        text id PK
        text name
        text description "nullable"
        text logoUrl "nullable"
        text coverUrl "nullable"
        text address
        float8 latitude
        float8 longitude
        float8 rating "default 5.0"
        StoreCategory category
        text ownerId FK "User.id, ON DELETE CASCADE"
        timestamp createdAt
        timestamp updatedAt
    }

    SurpriseBag {
        text id PK
        text storeId FK "Store.id, ON DELETE CASCADE"
        text title
        text description "nullable"
        numeric originalPrice "numeric(10,2)"
        numeric discountedPrice "numeric(10,2)"
        int quantityAvailable "default 0"
        timestamp pickupStartTime
        timestamp pickupEndTime
        boolean isActive "default true"
        timestamp createdAt
        timestamp updatedAt
    }

    Order {
        text id PK
        text userId FK "User.id, ON DELETE CASCADE"
        text bagId FK "SurpriseBag.id, ON DELETE RESTRICT"
        int quantity "default 1"
        numeric totalPrice "numeric(10,2)"
        OrderStatus status "default RESERVED"
        text pickupCode UK "np. TGTG-7KQ2XM"
        timestamp createdAt
        timestamp updatedAt
    }

    Payment {
        text id PK
        text orderId FK "Order.id, UK, ON DELETE RESTRICT"
        numeric amount "numeric(10,2)"
        PaymentMethod method
        PaymentStatus status "default SUCCEEDED"
        timestamp paidAt
        timestamp refundedAt "nullable"
    }

    Favorite {
        text id PK
        text userId FK "User.id, ON DELETE CASCADE"
        text storeId FK "Store.id, ON DELETE CASCADE"
        timestamp createdAt
    }
```

Uwagi:
- `Favorite` to tabela łącząca relacji wiele-do-wielu User - Store. `UNIQUE (userId, storeId)` zapobiega duplikatom.
- `Payment.orderId` jest `UNIQUE`, dlatego relacja Order - Payment to jeden do zera-lub-jednego (dopóki zamówienie jest tylko zarezerwowane, nie ma płatności).
- `Order.bagId` i `Payment.orderId` mają `ON DELETE RESTRICT`: zamówienia i zapisy finansowe nie znikną przypadkiem po usunięciu paczki lub zamówienia.
- Poza kluczami głównymi i ograniczeniami unikalności są indeksy na kluczach obcych oraz `User(role)`, `Store(category)`, `Store(latitude, longitude)`, `SurpriseBag(isActive, pickupEndTime)` i `Order(status)`.

**Ograniczenia CHECK** (migracja `20261204000100_check_constraints`, dopisana ręcznie):

| Ograniczenie | Reguła | Po co |
|---|---|---|
| `SurpriseBag_quantityAvailable_check` | `quantityAvailable >= 0` | Stan nigdy nie spada poniżej zera: druga linia obrony przed sprzedażą ponad stan |
| `SurpriseBag_price_check` | `discountedPrice > 0 AND discountedPrice < originalPrice` | Zniżka musi być prawdziwą zniżką |
| `SurpriseBag_pickupWindow_check` | `pickupEndTime > pickupStartTime` | Okno odbioru musi mieć sens |
| `Order_quantity_check` | `quantity > 0` | Zamówienie zawiera co najmniej jedną paczkę |
| `Order_totalPrice_check` | `totalPrice >= 0` | Brak ujemnych kwot |
| `Payment_amount_check` | `amount > 0` | Płatność zawsze na dodatnią kwotę |
| `Store_rating_check` | `rating BETWEEN 0 AND 5` | Skala ocen od 0 do 5 |
| `Store_coordinates_check` | szerokość w [-90, 90], długość w [-180, 180] | Poprawne współrzędne |
| `User_coordinates_check` | te same zakresy, dozwolony `NULL` | Lokalizacja użytkownika opcjonalna, ale poprawna, gdy podana |

**Typy enum:**

| Enum | Wartości |
|---|---|
| `UserRole` | `CUSTOMER`, `STORE_OWNER`, `ADMIN` |
| `StoreCategory` | `BAKERY`, `RESTAURANT`, `SUPERMARKET`, `CAFE` |
| `OrderStatus` | `RESERVED`, `PAID`, `COLLECTED`, `CANCELLED` |
| `PaymentMethod` | `CARD`, `APPLE_PAY`, `GOOGLE_PAY` |
| `PaymentStatus` | `SUCCEEDED`, `REFUNDED` |

Płatność jest symulowana: nie przechowujemy danych kart, tylko fakt i metodę płatności.

### b. Cykl życia zamówienia

```mermaid
stateDiagram-v2
    [*] --> RESERVED : reserve
    RESERVED --> PAID : pay
    PAID --> COLLECTED : collect
    RESERVED --> CANCELLED : cancel
    PAID --> CANCELLED : cancel
    COLLECTED --> [*]
    CANCELLED --> [*]
```

- `pay`: tworzy rekord `Payment` (`SUCCEEDED`); tylko przed końcem okna odbioru.
- `collect`: tylko w oknie odbioru.
- `cancel`: paczki wracają do `quantityAvailable`; jeśli była płatność, dostaje status `REFUNDED`.

Każde przejście to jedno atomowe `UPDATE "Order" SET status = ... WHERE id = ... AND status IN (...)`. Jeśli inne żądanie zmieniło status wcześniej, zaktualizowanych zostanie 0 wierszy i API zwróci 409.

### c. Transakcja rezerwacji

```mermaid
sequenceDiagram
    participant App as Aplikacja mobilna
    participant API as Next.js API
    participant DB as PostgreSQL

    App->>API: POST /api/orders (bagId, quantity)
    API->>DB: BEGIN
    API->>DB: UPDATE SurpriseBag SET quantityAvailable = quantityAvailable - n WHERE id AND isActive AND pickupEndTime > now AND quantityAvailable >= n
    DB-->>API: liczba zmienionych wierszy
    alt zmieniono 1 wiersz
        API->>DB: INSERT Order (RESERVED, unikalny pickupCode)
        API->>DB: COMMIT
        API-->>App: 201 Created (zamowienie z kodem odbioru)
    else zmieniono 0 wierszy
        API->>DB: ROLLBACK
        API-->>App: 409 SOLD_OUT (lub BAG_EXPIRED, BAG_INACTIVE)
    end
```

Nie ma ciągu „odczytaj, sprawdź, zapisz”. Warunek jest w samym `UPDATE`, więc PostgreSQL blokuje wiersz, a równoległe żądanie sprawdza warunek ponownie na nowych danych. Dwie osoby nie mogą zabrać ostatniej paczki. Jeśli `pickupCode` się powtórzy (naruszenie unikalności), cała transakcja jest wycofywana i ponawiana z nowym kodem.

### d. Architektura

```mermaid
flowchart LR
    App["Aplikacja Expo<br/>React Native"] -->|"HTTP JSON<br/>token Bearer"| API["Next.js API<br/>Route Handlers, zod, JWT"]
    API --> Prisma["Prisma Client"]
    Prisma -->|"rola tgtg_app<br/>tylko DML"| PG[("PostgreSQL 16<br/>Docker")]
    Mig["Migracje SQL<br/>prisma migrate"] -->|"rola wlasciciela<br/>DDL"| PG
    Roles["roles.sql"] -->|"tworzy role"| PG
    Tests["Testy SQL<br/>run.sh"] -->|"baza testowa<br/>tgtg_test"| PG
```

---

## W czym napisane są schematy

| Plik | Język | Rola |
|---|---|---|
| `packages/database/prisma/schema.prisma` | Prisma Schema Language (PSL) | Deklaratywny język opisujący modele, relacje, enumy i indeksy. Z niego generowane są typy TypeScript dla Prisma Client oraz migracje SQL |
| `packages/database/prisma/migrations/20261204000000_init/migration.sql` | SQL (dialekt PostgreSQL) | Tworzy enumy, tabele, indeksy i klucze obce. Wygenerowana przez Prisma ze `schema.prisma` |
| `packages/database/prisma/migrations/20261204000100_check_constraints/migration.sql` | SQL (dialekt PostgreSQL) | Ograniczenia `CHECK`, dopisane ręcznie, bo PSL nie potrafi opisać `CHECK` |
| `packages/database/sql/roles.sql` | SQL + polecenia `psql` | Tworzy rolę `tgtg_app` z minimalnymi uprawnieniami |
| `packages/database/sql/tests/*.sql` | SQL | Testy ograniczeń, przykłady zapytań, testy ról |
| `packages/database/sql/tests/run.sh`, `02_race.sh`, `scripts/mac-check.sh` | Bash | Skrypty uruchamiające testy i pełną kontrolę |
| `packages/database/prisma/seed.ts`, `apps/web-api/**` | TypeScript | Dane demo, REST API i logika zamówień |
| `apps/mobile/**` | TypeScript (React Native) | Aplikacja mobilna |
| Diagramy w tym README | Mermaid | Tekstowy język diagramów, renderowany przez GitHub i VS Code |

---

## Bezpieczeństwo

- **Hashowanie haseł:** `scrypt` z `node:crypto` z losową solą (`packages/database/src/password.ts`). Jest celowo wolny i pamięciożerny, w przeciwieństwie do zwykłego SHA-256. Hasła nigdy nie są przechowywane jawnie.
- **Tokeny:** JWT z HS256 (HMAC-SHA256 podpisany `JWT_SECRET`), `Authorization: Bearer <token>`. Użytkownika określa wyłącznie token.
- **Minimalne uprawnienia:** API może łączyć się jako rola `tgtg_app`, która ma tylko `SELECT/INSERT/UPDATE/DELETE` na tabelach i nie ma DDL (`roles.sql`). Nawet po włamaniu przez API nie da się usunąć ani zmienić tabel.
- **SQL injection:** wszystkie zapytania idą przez Prisma i są parametryzowane; dane wejściowe waliduje zod.
- **Integralność:** `CHECK`, `UNIQUE`, klucze obce i enumy odrzucają niemożliwe dane nawet przy błędzie w kodzie aplikacji lub zmianie danych bezpośrednio w SQL.
- **Własność zasobów:** cudze zamówienie zwraca 404, więc nie ujawniamy jego istnienia.

---

## Szybki start

Wymagania: Node.js, npm, Docker.

### 1. Zmienne środowiskowe

```bash
cp .env.example .env
```

Ustaw `DATABASE_URL`, jeśli używasz własnego PostgreSQL. API wymaga `JWT_SECRET`.

### 2. Zależności

```bash
npm install
```

### 3. Baza danych: uruchomienie, migracje, seed

```bash
docker compose up -d      # PostgreSQL 16 w Dockerze
npm run db:generate       # generowanie Prisma Client
npm run db:migrate        # migracje (schemat + ograniczenia CHECK)
npm run db:seed           # dane demo (okna odbioru liczone od momentu uruchomienia seeda)
```

`npm run db:migrate` (`prisma migrate dev`) stosuje migracje z `packages/database/prisma/migrations/` i tworzy nowe po zmianach schematu. W czystym środowisku bez developmentu (CI, serwer) użyj `npm run db:deploy` (`prisma migrate deploy`). `npm run db:push` służy tylko do szybkich eksperymentów: omija migracje i nie tworzy ograniczeń `CHECK`.

**Konta demo** (hasło obu: `demo1234`). Dane demo dotyczą Wrocławia.

| Email | Rola |
|---|---|
| `customer@tgtg.local` | klient (ma opłacone zamówienie gotowe do odbioru i jedno odebrane w historii) |
| `owner@tgtg.local` | właściciel lokali |

**Opcjonalnie: rola bazy z minimalnymi uprawnieniami.** Aby API łączyło się jako `tgtg_app`, a nie jako właściciel schematu, wykonaj po migracjach:

```bash
docker exec -i tgtg_postgres psql -U postgres -d tgtg_db \
  -v app_password='dlugie-haslo' < packages/database/sql/roles.sql
```

i dodaj do `.env`:

```bash
APP_DATABASE_URL="postgresql://tgtg_app:dlugie-haslo@localhost:5432/tgtg_db?schema=public"
```

Migracje i seed nadal używają `DATABASE_URL`. Bez `APP_DATABASE_URL` API również używa `DATABASE_URL`.

### 4. Uruchomienie

```bash
npm run dev:web      # API pod http://localhost:3000 (pokazuje też dokumentację tras)
npm run dev:mobile   # Expo; wciśnij w, aby otworzyć w przeglądarce
```

W terminalu Expo możesz też wcisnąć `i` (iOS Simulator) lub `a` (emulator Androida) albo zeskanować kod QR w Expo Go. Na fizycznym telefonie ustaw IP komputera w `EXPO_PUBLIC_API_URL` zamiast `localhost`.

### 5. Podgląd bazy

```bash
npm run db:studio    # Prisma Studio: przeglądanie i edycja tabel w przeglądarce
```

### Pełna kontrola jedną komendą

```bash
bash scripts/mac-check.sh
```

Uruchamia: PostgreSQL w Dockerze, migracje, seed, testy SQL, testy API. Wynik zapisuje do `logs/mac-check.log`.

---

## Testy

```bash
npm run db:test    # testy SQL na prawdziwym PostgreSQL 16
npm run test:api   # testy integracyjne API (wymaga działającego dev:web i zasianej bazy)
```

`npm run db:test` (`packages/database/sql/tests/run.sh`) działa na osobnej bazie `tgtg_test` i nie dotyka głównej. Sprawdza:

1. **Ograniczenia** (`01_constraints.sql`): każde `CHECK`, `UNIQUE`, klucz obcy i enum odrzuca złe dane z oczekiwanym kodem błędu i właściwym ograniczeniem.
2. **Wyścig (race condition)** (`02_race.sh`): 10 jednoczesnych sesji walczy o 4 paczki. Porównuje naiwne podejście „odczytaj, potem zapisz” (sprzedaż ponad stan), to samo podejście z `CHECK` oraz atomowy warunkowy `UPDATE` używany przez API.
3. **Przykłady zapytań** (`03_examples.sql`): typowe zapytania na danych testowych.
4. **Role** (`04_roles.sql`): `tgtg_app` może wykonywać DML, a DDL jest mu odmówione.

`npm run test:api` sprawdza endpointy REST (rejestracja, logowanie, rezerwacja, płatność, anulowanie, odbiór, ulubione).

---

## Endpointy API

Sukces: `{ "success": true, "data": ... }`. Błąd: `{ "success": false, "code": "...", "error": "..." }`. Chronione trasy wymagają nagłówka `Authorization: Bearer <token>` (wydawany przez `login` / `register`), inaczej 401.

| Metoda i ścieżka | Token | Opis |
|---|---|---|
| `POST /api/auth/register` | nie | `{ email, password (min. 8 znaków), name }` -> 201 `{ token, user }`. Rola zawsze `CUSTOMER`. Email zajęty: 409 |
| `POST /api/auth/login` | nie | `{ email, password }` -> `{ token, user }`. Błędne dane: 401 z tym samym komunikatem |
| `GET /api/auth/me` | tak | Bieżący użytkownik (bez `passwordHash`) |
| `GET /api/stores` | nie | Lokale z aktywnymi paczkami. Parametry: `lat`, `lng`, `radius` (km), `category`, `availableOnly`. `distanceKm` wg wzoru Haversine'a. Z tokenem każdy lokal ma `isFavorite` |
| `POST /api/orders` | tak | `{ bagId, quantity }` -> 201. Atomowa rezerwacja w `$transaction`. Błędy: 409 `SOLD_OUT`, `BAG_EXPIRED`, `BAG_INACTIVE`; 404 `BAG_NOT_FOUND`; 400 `INVALID_QUANTITY` |
| `GET /api/orders` | tak | Historia zamówień (wszystkie statusy, najnowsze pierwsze) z `savedAmount` |
| `GET /api/orders/active` | tak | Aktywne zamówienia (`RESERVED`, `PAID`) z kodem i oknem odbioru |
| `POST /api/orders/{id}/pay` | tak | `{ method }` (`CARD` domyślnie, `APPLE_PAY`, `GOOGLE_PAY`): `RESERVED` -> `PAID` + rekord `Payment` |
| `POST /api/orders/{id}/cancel` | tak | `RESERVED` / `PAID` -> `CANCELLED`, stan wraca, płatność `REFUNDED` |
| `POST /api/orders/{id}/collect` | tak | `PAID` -> `COLLECTED`, tylko w oknie odbioru |
| `GET /api/favorites` | tak | `[{ storeId, createdAt }]` |
| `POST /api/favorites` | tak | `{ storeId }` -> 201 (powtórzenie nie jest błędem; nieistniejący lokal: 404) |
| `DELETE /api/favorites/{storeId}` | tak | 200, nawet jeśli lokalu nie było w ulubionych |

---

## Struktura projektu

```text
.
├── apps/
│   ├── mobile/                    # Expo (React Native), Expo Router, NativeWind
│   │   ├── app/                   # ekrany: (tabs)/, store/[id], order/[id], login
│   │   └── src/                   # components, context, services (klient HTTP), types, utils
│   └── web-api/                   # API Next.js 14 (Route Handlers)
│       ├── app/api/               # auth/, stores/, orders/, favorites/
│       ├── app/page.tsx           # strona z dokumentacją tras
│       ├── lib/                   # orders.ts (transakcje), auth.ts, token.ts, validation.ts, errors.ts, geo.ts
│       └── scripts/api-test.mjs   # testy integracyjne API
├── packages/
│   └── database/
│       ├── prisma/
│       │   ├── schema.prisma
│       │   ├── seed.ts
│       │   └── migrations/
│       │       ├── 20261204000000_init/
│       │       └── 20261204000100_check_constraints/
│       ├── sql/
│       │   ├── roles.sql          # rola tgtg_app
│       │   └── tests/             # run.sh, 01_constraints.sql, 02_race.sh, 03_examples.sql, 04_roles.sql
│       └── src/                   # index.ts (PrismaClient), password.ts (scrypt)
├── scripts/mac-check.sh           # pełna kontrola: Docker, migracje, seed, testy
├── docker-compose.yml             # PostgreSQL 16
├── .env.example
├── package.json                   # npm workspaces i skrypty
└── tsconfig.base.json
```
