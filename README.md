# Too Good To Go clone

A clone of the "Too Good To Go" marketplace: shops (bakeries, cafes, supermarkets) sell end-of-day food as discounted surprise bags. A user reserves a bag, gets a pickup code and collects it in the shop during a pickup window.

This is a university project for the Databases course (Politechnika Wroclawska). **The database is the main point.** The API and the mobile app exist to test the database and to show how it is used.

- [Database schema](#database-schema)
- [What the schemas are written in](#what-the-schemas-are-written-in)
- [Security](#security)
- [Quick start](#quick-start)
- [Tests](#tests)
- [API endpoints](#api-endpoints)
- [Project structure](#project-structure)

---

## Database schema

PostgreSQL 16, 6 tables, 5 enums. The source of truth is `packages/database/prisma/schema.prisma` plus two SQL migrations.

### a. ER diagram

`float8` is the PostgreSQL alias of `double precision`. Enum columns show the enum name as their type.

```mermaid
erDiagram
    User ||--o{ Store : "owns"
    Store ||--o{ SurpriseBag : "offers"
    SurpriseBag ||--o{ Order : "is ordered in"
    User ||--o{ Order : "places"
    Order ||--o| Payment : "is paid by"
    User ||--o{ Favorite : "marks"
    Store ||--o{ Favorite : "is marked in"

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
        text pickupCode UK "e.g. TGTG-7KQ2XM"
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

Notes:
- `Favorite` is the junction table of the many-to-many relation User - Store. `UNIQUE (userId, storeId)` prevents duplicates.
- `Payment.orderId` is `UNIQUE`, which makes the relation Order - Payment one-to-zero-or-one (no payment while an order is only reserved).
- `Order.bagId` and `Payment.orderId` use `ON DELETE RESTRICT`: orders and financial records cannot disappear by accident when a bag or an order is deleted.
- Besides the primary keys and unique constraints, there are indexes on the foreign keys, `User(role)`, `Store(category)`, `Store(latitude, longitude)`, `SurpriseBag(isActive, pickupEndTime)` and `Order(status)`.

**CHECK constraints** (migration `20261204000100_check_constraints`, written by hand):

| Constraint | Rule | Why |
|---|---|---|
| `SurpriseBag_quantityAvailable_check` | `quantityAvailable >= 0` | Stock never goes negative: second line of defence against overselling |
| `SurpriseBag_price_check` | `discountedPrice > 0 AND discountedPrice < originalPrice` | A discount must be a real discount |
| `SurpriseBag_pickupWindow_check` | `pickupEndTime > pickupStartTime` | The pickup window must make sense |
| `Order_quantity_check` | `quantity > 0` | An order has at least one bag |
| `Order_totalPrice_check` | `totalPrice >= 0` | No negative totals |
| `Payment_amount_check` | `amount > 0` | A payment is always for a positive amount |
| `Store_rating_check` | `rating BETWEEN 0 AND 5` | Rating scale 0 to 5 |
| `Store_coordinates_check` | latitude in [-90, 90], longitude in [-180, 180] | Valid coordinates |
| `User_coordinates_check` | same ranges, `NULL` allowed | Optional user location, but valid when given |

**Enums:**

| Enum | Values |
|---|---|
| `UserRole` | `CUSTOMER`, `STORE_OWNER`, `ADMIN` |
| `StoreCategory` | `BAKERY`, `RESTAURANT`, `SUPERMARKET`, `CAFE` |
| `OrderStatus` | `RESERVED`, `PAID`, `COLLECTED`, `CANCELLED` |
| `PaymentMethod` | `CARD`, `APPLE_PAY`, `GOOGLE_PAY` |
| `PaymentStatus` | `SUCCEEDED`, `REFUNDED` |

Payment is a simulation: no card data is stored, only the fact and the method of payment.

### b. Order lifecycle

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

- `pay`: creates a `Payment` row (`SUCCEEDED`); only before the pickup window ends.
- `collect`: only inside the pickup window.
- `cancel`: the bags go back to `quantityAvailable`; if there was a payment, it becomes `REFUNDED`.

Every transition is one atomic `UPDATE "Order" SET status = ... WHERE id = ... AND status IN (...)`. If another request changed the status first, 0 rows are updated and the API answers 409.

### c. Reservation transaction

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant API as Next.js API
    participant DB as PostgreSQL

    App->>API: POST /api/orders (bagId, quantity)
    API->>DB: BEGIN
    API->>DB: UPDATE SurpriseBag SET quantityAvailable = quantityAvailable - n WHERE id AND isActive AND pickupEndTime > now AND quantityAvailable >= n
    DB-->>API: number of updated rows
    alt 1 row updated
        API->>DB: INSERT Order (RESERVED, unique pickupCode)
        API->>DB: COMMIT
        API-->>App: 201 Created (order with pickup code)
    else 0 rows updated
        API->>DB: ROLLBACK
        API-->>App: 409 SOLD_OUT (or BAG_EXPIRED, BAG_INACTIVE)
    end
```

There is no "read, check, write" sequence. The condition is inside the `UPDATE`, so PostgreSQL locks the row and a concurrent request re-checks the condition on the new data. Two people cannot take the last bag. If a `pickupCode` collides (unique violation), the whole transaction rolls back and is retried with a new code.

### d. Architecture

```mermaid
flowchart LR
    App["Expo app<br/>React Native"] -->|"HTTP JSON<br/>Bearer token"| API["Next.js API<br/>Route Handlers, zod, JWT"]
    API --> Prisma["Prisma Client"]
    Prisma -->|"role tgtg_app<br/>DML only"| PG[("PostgreSQL 16<br/>Docker")]
    Mig["SQL migrations<br/>prisma migrate"] -->|"owner role<br/>DDL"| PG
    Roles["roles.sql"] -->|"creates role"| PG
    Tests["SQL tests<br/>run.sh"] -->|"test database<br/>tgtg_test"| PG
```

---

## What the schemas are written in

| File | Language | Role |
|---|---|---|
| `packages/database/prisma/schema.prisma` | Prisma Schema Language (PSL) | Declarative DSL describing models, relations, enums and indexes. TypeScript types for Prisma Client and SQL migrations are generated from it |
| `packages/database/prisma/migrations/20261204000000_init/migration.sql` | SQL (PostgreSQL dialect) | Creates enums, tables, indexes and foreign keys. Generated by Prisma from `schema.prisma` |
| `packages/database/prisma/migrations/20261204000100_check_constraints/migration.sql` | SQL (PostgreSQL dialect) | `CHECK` constraints, written by hand because PSL cannot express `CHECK` |
| `packages/database/sql/roles.sql` | SQL + `psql` commands | Creates the low-privilege role `tgtg_app` |
| `packages/database/sql/tests/*.sql` | SQL | Constraint tests, query examples, role tests |
| `packages/database/sql/tests/run.sh`, `02_race.sh`, `scripts/mac-check.sh` | Bash | Test runners and the full check script |
| `packages/database/prisma/seed.ts`, `apps/web-api/**` | TypeScript | Demo data, REST API and order logic |
| `apps/mobile/**` | TypeScript (React Native) | Mobile app |
| Diagrams in this README | Mermaid | Text-based diagram language, rendered by GitHub and VS Code |

---

## Security

- **Password hashing:** `scrypt` from `node:crypto` with a random salt (`packages/database/src/password.ts`). It is deliberately slow and memory-hungry, unlike a plain SHA-256. Passwords are never stored in clear text.
- **Tokens:** JWT with HS256 (HMAC-SHA256 signed with `JWT_SECRET`), `Authorization: Bearer <token>`. The user is identified only by the token.
- **Least privilege:** the API can connect as the role `tgtg_app`, which has only `SELECT/INSERT/UPDATE/DELETE` on tables and no DDL (`roles.sql`). Even if the API is compromised, tables cannot be dropped or altered.
- **SQL injection:** all queries go through Prisma and are parameterised; input is validated with zod.
- **Integrity:** `CHECK`, `UNIQUE`, foreign keys and enums reject impossible data even when the application code has a bug or data is changed directly in SQL.
- **Ownership:** another user's order returns 404, so its existence is not revealed.

---

## Quick start

Requirements: Node.js, npm, Docker.

### In short

**First time** (Docker must be running):

```bash
npm install
cp .env.example .env
sed -i '' "s/^JWT_SECRET=.*/JWT_SECRET=\"$(openssl rand -hex 32)\"/" .env
ln -s ../../.env apps/web-api/.env
docker compose up -d
npm run db:generate
npm run db:deploy
npm run db:seed
```

The `sed` line writes a random `JWT_SECRET` (at least 32 characters are required; this is the macOS syntax, on Linux use `sed -i` without `''`). The `ln -s` line lets the API read the same `.env`; without it login returns error 500. Never commit `.env`.

**Every time** (`dev:web` and `dev:mobile` in two separate terminals):

```bash
docker compose up -d
npm run dev:web
npm run dev:mobile
```

Press `w` in the Expo terminal to open the app in the browser. Log in with `customer@tgtg.local` / `demo1234`.

**On a phone** (Expo Go): instead of `npm run dev:mobile`, start Expo with an address of your computer that the phone can reach. This is the local network IP or, with Tailscale on both devices, the Tailscale IP (`tailscale ip -4`):

```bash
cd apps/mobile
IP=192.168.1.100
REACT_NATIVE_PACKAGER_HOSTNAME=$IP EXPO_PUBLIC_API_URL=http://$IP:3000 npx expo start --go
```

**After changing `seed.ts`** run `npm run db:seed` and log in again. It deletes all data and creates the demo data from scratch. **After changing `.env`** restart `npm run dev:web`.

The steps in detail:

### 1. Environment variables

```bash
cp .env.example .env
```

Set `DATABASE_URL` if you use your own PostgreSQL. `JWT_SECRET` is required by the API: at least 32 characters. Link the file for the API: `ln -s ../../.env apps/web-api/.env`.

### 2. Dependencies

```bash
npm install
```

### 3. Database: start, migrate, seed

```bash
docker compose up -d      # PostgreSQL 16 in Docker
npm run db:generate       # generate Prisma Client
npm run db:migrate        # apply migrations (schema + CHECK constraints)
npm run db:seed           # demo data (pickup windows are counted from the moment of seeding)
```

`npm run db:migrate` (`prisma migrate dev`) applies the migrations from `packages/database/prisma/migrations/` and creates new ones after schema changes. On a clean environment without development (CI, server) use `npm run db:deploy` (`prisma migrate deploy`). `npm run db:push` is only for quick experiments: it bypasses migrations and does not create the `CHECK` constraints.

**Demo accounts** (password for both: `demo1234`). The demo data is set in Wroclaw.

| Email | Role |
|---|---|
| `customer@tgtg.local` | customer (has a paid order ready for pickup and one collected order in history) |
| `owner@tgtg.local` | shop owner |

**Optional: low-privilege database role.** To make the API connect as `tgtg_app` instead of the schema owner, run after the migrations:

```bash
docker exec -i tgtg_postgres psql -U postgres -d tgtg_db \
  -v app_password='long-password' < packages/database/sql/roles.sql
```

and add to `.env`:

```bash
APP_DATABASE_URL="postgresql://tgtg_app:long-password@localhost:5432/tgtg_db?schema=public"
```

Migrations and seed still use `DATABASE_URL`. Without `APP_DATABASE_URL` the API also uses `DATABASE_URL`.

### 4. Run

```bash
npm run dev:web      # API at http://localhost:3000 (also shows the route documentation)
npm run dev:mobile   # Expo; press w to open in the browser
```

In the Expo terminal you can also press `i` (iOS Simulator) or `a` (Android Emulator), or scan the QR code with Expo Go. On a physical phone set your computer's IP in `EXPO_PUBLIC_API_URL` instead of `localhost`.

### 5. Inspect the database

```bash
npm run db:studio    # Prisma Studio: browse and edit tables in the browser
```

### Full check in one command

```bash
bash scripts/mac-check.sh
```

Runs: PostgreSQL in Docker, migrations, seed, SQL tests, API tests. The output is written to `logs/mac-check.log`.

---

## Tests

```bash
npm run db:test    # SQL tests on real PostgreSQL 16
npm run test:api   # API integration tests (needs dev:web running and a seeded database)
```

`npm run db:test` (`packages/database/sql/tests/run.sh`) works in a separate database `tgtg_test` and does not touch the main one. It checks:

1. **Constraints** (`01_constraints.sql`): every `CHECK`, `UNIQUE`, foreign key and enum rejects bad data with the expected error code and the expected constraint.
2. **Race condition** (`02_race.sh`): 10 simultaneous sessions fight for 4 bags. It compares the naive "read then write" approach (overselling), the same approach with `CHECK`, and the atomic conditional `UPDATE` used by the API.
3. **Query examples** (`03_examples.sql`): typical queries on fixture data.
4. **Roles** (`04_roles.sql`): `tgtg_app` can run DML and is refused DDL.

`npm run test:api` exercises the REST endpoints (registration, login, reservation, payment, cancellation, collection, favourites).

---

## API endpoints

Success: `{ "success": true, "data": ... }`. Error: `{ "success": false, "code": "...", "error": "..." }`. Protected routes need `Authorization: Bearer <token>` (issued by `login` / `register`), otherwise 401.

| Method and path | Auth | Description |
|---|---|---|
| `POST /api/auth/register` | no | `{ email, password (min 8 chars), name }` -> 201 `{ token, user }`. Role is always `CUSTOMER`. Email taken: 409 |
| `POST /api/auth/login` | no | `{ email, password }` -> `{ token, user }`. Wrong credentials: 401 with the same message |
| `GET /api/auth/me` | yes | Current user (without `passwordHash`) |
| `GET /api/stores` | no | Shops with active bags. Params: `lat`, `lng`, `radius` (km), `category`, `availableOnly`. `distanceKm` by the Haversine formula. With a token each shop gets `isFavorite` |
| `POST /api/orders` | yes | `{ bagId, quantity }` -> 201. Atomic reservation in `$transaction`. Errors: 409 `SOLD_OUT`, `BAG_EXPIRED`, `BAG_INACTIVE`; 404 `BAG_NOT_FOUND`; 400 `INVALID_QUANTITY` |
| `GET /api/orders` | yes | Order history (all statuses, newest first) with `savedAmount` |
| `GET /api/orders/active` | yes | Active orders (`RESERVED`, `PAID`) with pickup code and window |
| `POST /api/orders/{id}/pay` | yes | `{ method }` (`CARD` default, `APPLE_PAY`, `GOOGLE_PAY`): `RESERVED` -> `PAID` + `Payment` row |
| `POST /api/orders/{id}/cancel` | yes | `RESERVED` / `PAID` -> `CANCELLED`, stock returned, payment `REFUNDED` |
| `POST /api/orders/{id}/collect` | yes | `PAID` -> `COLLECTED`, inside the pickup window only |
| `GET /api/favorites` | yes | `[{ storeId, createdAt }]` |
| `POST /api/favorites` | yes | `{ storeId }` -> 201 (repeat is not an error; unknown shop: 404) |
| `DELETE /api/favorites/{storeId}` | yes | 200, even if the shop was not a favourite |

---

## Project structure

```text
.
├── apps/
│   ├── mobile/                    # Expo (React Native), Expo Router, NativeWind
│   │   ├── app/                   # screens: (tabs)/, store/[id], order/[id], login
│   │   └── src/                   # components, context, services (HTTP client), types, utils
│   └── web-api/                   # Next.js 14 API (Route Handlers)
│       ├── app/api/               # auth/, stores/, orders/, favorites/
│       ├── app/page.tsx           # route documentation page
│       ├── lib/                   # orders.ts (transactions), auth.ts, token.ts, validation.ts, errors.ts, geo.ts
│       └── scripts/api-test.mjs   # API integration tests
├── packages/
│   └── database/
│       ├── prisma/
│       │   ├── schema.prisma
│       │   ├── seed.ts
│       │   └── migrations/
│       │       ├── 20261204000000_init/
│       │       └── 20261204000100_check_constraints/
│       ├── sql/
│       │   ├── roles.sql          # role tgtg_app
│       │   └── tests/             # run.sh, 01_constraints.sql, 02_race.sh, 03_examples.sql, 04_roles.sql
│       └── src/                   # index.ts (PrismaClient), password.ts (scrypt)
├── scripts/mac-check.sh           # full check: Docker, migrations, seed, tests
├── docker-compose.yml             # PostgreSQL 16
├── .env.example
├── package.json                   # npm workspaces and scripts
└── tsconfig.base.json
```
