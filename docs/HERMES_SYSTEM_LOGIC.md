# Logică de Integrare: Hermes & Admin Panel

Sursă unică de adevăr: `/var/www/g4trade.online/data/g4_plan.json` (în dev local: `./data/g4_plan.json`).

## Roluri
- **Observator (Sergiu)**: acces read-only în Dashboard și comanda `/plan status`.
- **Admin (Ionuț / Legal)**: autoritate finală pentru modificarea deciziilor din Admin Panel (`PATCH /api/g4-plan/decisions/:id`) și comenzile Telegram autorizate (`/plan approve <id>`, `/plan reject <id>`, `/plan pending <id>`).

## Comenzi Hermes

### Existente
- `/signals` — Semnalele de tranzacționare active
- `/balance` — Balanța curentă a contului
- `/payout` — Statusul sau inițierea unui payout
- `/support` — Tichete de suport
- `/review` — Flux de solicitare/monitorizare review-uri neutre

### Noi (administrare Plan G4)
- `/plan status` — Listează statusul curent al tuturor deciziilor din `g4_plan.json`
- `/plan approve <id>` — Marchează decizia `<id>` ca `approved` (doar admin)
- `/plan reject <id>` — Marchează decizia `<id>` ca `rejected` (doar admin)
- `/plan pending <id>` — Readuce decizia `<id>` la `pending` (doar admin)

Implementare Node.js pregătită pentru VPS: `scripts/hermesPlanCommands.js`.

## Reguli de sistem

### SR-01 — Soft Flag în Faza 1 (Anti-Martingale / Anti-Moonshot)
Când un utilizator face un trade care încalcă **Anti-Martingale** sau **Anti-Moonshot** în Faza 1:
1. Hermes **nu blochează** imediat trade-ul sau contul.
2. Înregistrează un `Warning` în baza de date asociat contului și tranzacției.
3. Trimite o alertă pe Telegram către admin.
4. Marchează contul în Dashboard cu un **badge galben** (`Warning`).

### SR-02 — Sincronizare instant Admin Panel ↔ Hermes
1. Adminul schimbă statusul deciziei din `pending` în `approved` (sau `rejected`) în Admin Panel.
2. Frontend-ul trimite `PATCH /api/g4-plan/decisions/:id` cu `Authorization: Bearer <jwt>` (`role: "admin"`).
3. Backend-ul validează JWT-ul și scrie atomic fișierul `data/g4_plan.json`.
4. `GET /api/g4-plan` folosește `Cache-Control: no-cache`, iar Hermes citește același fișier `g4_plan.json` — modificarea este vizibilă instant.

## Contracte API

| Metodă | Endpoint | Auth | Stare | Rol |
| --- | --- | --- | --- | --- |
| `GET` | `/api/g4-plan` | none | Implementat | JSON complet al planului (`Cache-Control: no-cache`) |
| `PATCH` | `/api/g4-plan/decisions/:id` | Bearer JWT (`admin`) | Implementat | Actualizează atomic statusul (`pending` / `approved` / `rejected`) |
| `GET` | `/api/admin/auth/status` | none | Implementat | Verifică dacă parola admin este configurată |
| `POST` | `/api/admin/auth/setup` | setup inițial | Implementat | Setează parola admin dacă `G4_ADMIN_PASSCODE` lipsește |
| `POST` | `/api/admin/auth/login` | parolă | Implementat | Emite JWT HS256 pentru rolul `admin` |
| `POST` | `/api/risk/warnings` | token intern Hermes | Planificat VPS | Salvează un `Warning` fără blocare (Faza 1) și trimite alertă Telegram |
| `GET` | `/api/risk/accounts/:accountId/flags` | Bearer JWT | Planificat VPS | Returnează warning-urile active pentru badge-ul galben din Dashboard |
