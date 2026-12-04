// Документація REST API. Формат відповідей:
//   успіх:   { success: true, data }
//   помилка: { success: false, code, error }

type Endpoint = {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  auth: boolean;
  description: string;
  body?: string;
};

const ENDPOINTS: Endpoint[] = [
  {
    method: 'POST',
    path: '/api/auth/register',
    auth: false,
    description: 'Rejestracja klienta (rola zawsze CUSTOMER). Zwraca token i użytkownika. Email zajęty: 409.',
    body: '{ "email": "me@example.com", "password": "minimum 8 znaków", "name": "Jan" }',
  },
  {
    method: 'POST',
    path: '/api/auth/login',
    auth: false,
    description: 'Logowanie. Zwraca { token, user }. Błędne dane: 401 z identycznym komunikatem dla błędnego emaila i błędnego hasła.',
    body: '{ "email": "customer@tgtg.local", "password": "demo1234" }',
  },
  {
    method: 'GET',
    path: '/api/auth/me',
    auth: true,
    description: 'Bieżący użytkownik na podstawie tokenu (id, email, name, role; bez passwordHash).',
  },
  {
    method: 'GET',
    path: '/api/stores',
    auth: false,
    description:
      'Lokale i ich aktywne paczki niespodzianki z odległością (Haversine). Parametry: lat, lng, radius, category, availableOnly. Jeśli przekazano token, każdy lokal ma isFavorite, w przeciwnym razie false.',
  },
  {
    method: 'POST',
    path: '/api/orders',
    auth: true,
    description:
      'Rezerwacja paczki: atomowe zmniejszenie stanu w transakcji, unikalny pickupCode. Status RESERVED. Błędy: 409 SOLD_OUT, BAG_EXPIRED, BAG_INACTIVE.',
    body: '{ "bagId": "bag_bakery_mix", "quantity": 1 }',
  },
  {
    method: 'GET',
    path: '/api/orders',
    auth: true,
    description: 'Historia zamówień użytkownika (wszystkie statusy, najnowsze pierwsze) z polem savedAmount = (originalPrice − discountedPrice) × quantity.',
  },
  {
    method: 'GET',
    path: '/api/orders/active',
    auth: true,
    description: 'Aktywne zamówienia (RESERVED lub PAID) z kodem odbioru, oknem odbioru i pickupState.',
  },
  {
    method: 'POST',
    path: '/api/orders/{id}/pay',
    auth: true,
    description: 'Symulacja płatności: RESERVED → PAID i wpis w Payment. method: CARD (domyślnie), APPLE_PAY, GOOGLE_PAY.',
    body: '{ "method": "CARD" }',
  },
  {
    method: 'POST',
    path: '/api/orders/{id}/cancel',
    auth: true,
    description: 'Anulowanie (RESERVED lub PAID): paczki wracają do stanu, płatność oznaczana jako REFUNDED.',
  },
  {
    method: 'POST',
    path: '/api/orders/{id}/collect',
    auth: true,
    description: 'Odbiór: PAID → COLLECTED, tylko w oknie odbioru.',
  },
  {
    method: 'GET',
    path: '/api/favorites',
    auth: true,
    description: 'Ulubione lokale użytkownika: [{ storeId, createdAt }].',
  },
  {
    method: 'POST',
    path: '/api/favorites',
    auth: true,
    description: 'Dodaj lokal do ulubionych (201). Ponowne dodanie nie jest błędem. Nieistniejący lokal: 404.',
    body: '{ "storeId": "str_bakery_1" }',
  },
  {
    method: 'DELETE',
    path: '/api/favorites/{storeId}',
    auth: true,
    description: 'Usuń lokal z ulubionych (200, nawet jeśli go tam nie było).',
  },
];

const METHOD_COLORS: Record<Endpoint['method'], string> = {
  GET: '#10B981',
  POST: '#3B82F6',
  DELETE: '#EF4444',
};

export default function HomePage() {
  return (
    <main style={{ maxWidth: 860, margin: '40px auto', padding: '0 20px' }}>
      <header style={{ borderBottom: '2px solid #00664F', paddingBottom: 16, marginBottom: 24 }}>
        <h1 style={{ margin: 0, color: '#00664F', fontSize: 26, fontWeight: 700 }}>
          Too Good To Go API & Backend
        </h1>
        <p style={{ margin: '4px 0 0 0', color: '#6B7280', fontSize: 14 }}>
          Next.js App Router • Prisma ORM • PostgreSQL • Expo Mobile Backend
        </p>
      </header>

      <section style={{ backgroundColor: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', marginBottom: 24 }}>
        <h2 style={{ marginTop: 0, fontSize: 18, color: '#111827' }}>Autoryzacja</h2>
        <p style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.5, margin: 0 }}>
          Pobierz token przez <code>POST /api/auth/login</code> i przekazuj go w każdym
          chronionym żądaniu: <code>Authorization: Bearer &lt;token&gt;</code>. Użytkownika określa
          wyłącznie token, <code>userId</code> w żądaniach nie jest przyjmowany. Bez tokenu chronione trasy
          zwracają 401. Konta demo: <code>customer@tgtg.local</code> oraz{' '}
          <code>owner@tgtg.local</code>, hasło <code>demo1234</code>.
        </p>
      </section>

      <section style={{ backgroundColor: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', marginBottom: 24 }}>
        <h2 style={{ marginTop: 0, fontSize: 18, color: '#111827' }}>Dostępne endpointy REST API</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {ENDPOINTS.map((e) => (
            <div key={`${e.method} ${e.path}`} style={{ padding: 14, border: '1px solid #E5E7EB', borderRadius: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <span style={{ backgroundColor: METHOD_COLORS[e.method], color: '#fff', padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 'bold' }}>
                  {e.method}
                </span>
                <span style={{ color: '#1F2937', fontWeight: 600, fontFamily: 'monospace' }}>{e.path}</span>
                <span style={{ fontSize: 12, color: e.auth ? '#B45309' : '#6B7280' }}>
                  {e.auth ? 'wymagany token' : 'bez tokenu'}
                </span>
              </div>
              <p style={{ margin: e.body ? '0 0 8px 0' : 0, fontSize: 13, color: '#4B5563' }}>{e.description}</p>
              {e.body && (
                <pre style={{ margin: 0, padding: 8, backgroundColor: '#F3F4F6', borderRadius: 6, fontSize: 12, overflowX: 'auto' }}>
                  {e.body}
                </pre>
              )}
            </div>
          ))}
        </div>
      </section>

      <section style={{ backgroundColor: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
        <h2 style={{ marginTop: 0, fontSize: 18, color: '#111827' }}>Pakiet bazy danych</h2>
        <p style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.5 }}>
          Modele bazy danych zdefiniowano w <code>packages/database/prisma/schema.prisma</code>:
          <br />
          <code>User</code> • <code>Store</code> • <code>SurpriseBag</code> • <code>Order</code> •{' '}
          <code>Payment</code> • <code>Favorite</code>
        </p>
      </section>
    </main>
  );
}
