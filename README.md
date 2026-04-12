# Editorial Appetition — Plataforma de Delivery Premium con Resolución de Reclamaciones por IA

Aplicación fullstack de comida a domicilio con **backend multi-agente** y **frontend editorial premium**. El sistema analiza cada reclamación a través de un pipeline de **4 agentes especializados** que emiten una decisión de reembolso objetiva, auditable y reproducible en segundos.

---

## Índice

1. [Visión general](#visión-general)
2. [Arquitectura](#arquitectura)
3. [Frontend — Editorial Appetition](#frontend--editorial-appetition)
4. [Pipeline de agentes](#pipeline-de-agentes)
5. [API — Endpoints](#api--endpoints)
6. [Autenticación y roles](#autenticación-y-roles)
7. [Primera puesta en marcha](#primera-puesta-en-marcha)
8. [Despliegue (Docker)](#despliegue-docker)
9. [Tests — cómo ejecutarlos y cómo funcionan](#tests--cómo-ejecutarlos-y-cómo-funcionan)
10. [Estructura del proyecto](#estructura-del-proyecto)
11. [Variables de entorno](#variables-de-entorno)

---

## Visión general

| Capa | Tecnología |
|---|---|
| **Frontend** | Vite + React 18 + React Router v6 + Tailwind CSS — puerto 3000 |
| **Gateway BFF** | FastAPI + httpx — único puerto público (9000) |
| **Agent API** | FastAPI + Uvicorn — interno, puerto 8000 |
| **Base de datos** | PostgreSQL 16 (SQLAlchemy 2.0 ORM + Alembic) |
| **Autenticación** | JWT Bearer (PyJWT + bcrypt) — compartido entre Gateway y API |
| **Agentes** | 4 agentes deterministas (MVP) — extensibles a LLM |
| **Jobs asíncronos** | `ThreadPoolExecutor` en proceso (MVP) |
| **Tests** | pytest + Vitest, SQLite en memoria, 135 tests (65 backend · 39 gateway · 31 frontend) |
| **Infraestructura** | Docker Compose (Postgres + Agent API + Gateway BFF) |

---

## Arquitectura

```
Editorial Appetition — React + Vite Frontend  :3000
         │
         ▼  /gw/* proxy → :9000 (único puerto público)
┌────────────────────────────────────────────────┐
│              Gateway BFF  :9000                 │
│                                                │
│  /gw/v1/auth/*          → proxy auth          │
│  /gw/v1/incidents/*     → proxy incidents     │
│  /gw/v1/incidents/submit → create + run (1 paso)│
│  /gw/v1/incidents/{id}/stream → SSE real-time │
│                                                │
│  ✓ CORS para localhost:3000                    │
│  ✓ Valida JWT localmente (sin round-trip)      │
└───────────────┬────────────────────────────────┘
                │ HTTP interno (http://api:8000)
                ▼
┌───────────────────────────────────────────────────────┐
│                Agent API  :8000 (interno)              │
│                                                       │
│  /api/v1/auth/*      →  Auth Router                  │
│  /api/v1/incidents/* →  Incidents Router             │
│  /api/v1/users/*     →  Users Router                 │
│  /api/agent/*        →  Legacy Demo (LangGraph)      │
└──────────────────┬────────────────────────────────────┘
                   │ Depends
                   ▼
    ┌──────────────────────────┐
    │       Orchestrator       │  ← Services layer
    │  run_pipeline(incident)  │
    └──────┬───────────────────┘
           │ run secuencialmente
           ▼
      [Agent 2] ClaimAnalysisAgent
      [Agent 1] UserTrustAgent
      [Agent 3] ContextRiskAgent
      [Agent 4] ResolutionAgent
           │
           ▼
    ┌──────────────────────────┐
    │      PostgreSQL  :5432   │
    │  users, orders,          │
    │  incidents,              │
    │  incident_scores,        │
    │  audit_logs,             │
    │  restaurants             │
    └──────────────────────────┘
```

### Flujo de una petición

```
POST /incidents          → crea registro en DB (status: CREATED)
POST /incidents/{id}/run → encola job async   (status: QUEUED)
                               │
                     ThreadPoolExecutor
                               │
                     Orchestrator.run_pipeline()
                               │
              ┌────────────────▼────────────────────┐
              │  Agent 2: detecta riesgo sanitario  │
              │  Si health_risk_flag = true ─────────────→ ESCALATED_HEALTH_PRIORITY (fin)
              │                                     │
              │  Agent 1: user_trust_score          │
              │  Agent 3: operational_risk_score    │
              │  Agent 4: final_trust_score + decisión│
              └────────────────┬────────────────────┘
                               │ escribe en incident_scores + audit_logs
                               ▼
                          status: COMPLETED

GET /incidents/{id}/status  → polling de estado
GET /incidents/{id}/result  → decisión + scores + explicaciones
GET /incidents/{id}/audit-logs → trazabilidad completa
```

---

## Frontend — Editorial Appetition

Interfaz premium de delivery construida sobre el Design System **"Editorial Appetition"** — estética de galería culinaria de alta gama. Sin librerías de componentes externas; todo implementado con Tailwind CSS puro.

### Pantallas

| Ruta | Descripción | Datos |
|---|---|---|
| `/` | Inicio — hero, Dish Spotlight, categorías, restaurantes | Mock |
| `/buscar` | Búsqueda con sidebar de filtros (cocina, rating, fee) | Mock |
| `/restaurante/:id` | Menú del restaurante con sidebar de categorías y carrito | Mock |
| `/carrito` | Resumen del pedido y checkout | Estado local |
| `/login` y `/registro` | Autenticación conectada al backend real | Backend |
| `/reclamaciones/nueva` | Formulario de reclamación (wizard 3 pasos) | Backend |
| `/reclamaciones/:id/estado` | Pipeline en tiempo real con polling cada 2 s | Backend |
| `/reclamaciones/:id/resolucion` | Resolución final con score bars y justificación | Backend |

### Design System — tokens principales

| Token | Hex | Uso |
|---|---|---|
| `primary` | `#a83100` | CTAs, texto activo, gradiente inicio |
| `primary-container` | `#ff784d` | Gradiente fin, hover states |
| `background` / `surface` | `#fff4f3` | Canvas de página (crema cálida) |
| `on-surface` | `#4e2120` | Todo el texto (nunca `#000`) |
| `secondary` | `#176a21` | Estados "aprobado", tags saludables |
| `secondary-container` | `#9df197` | Chips de selección |

### Arrancar el frontend

```bash
cd frontend
npm install
npm run dev      # → http://localhost:3000
```

> El servidor de desarrollo proxea automáticamente `/gw/*` → `http://localhost:9000`.  
> Requiere que el backend esté levantado (`docker compose up -d`).

---

## Pipeline de agentes

### Estados del pipeline

```
CREATED → QUEUED → PROCESSING_AGENT_2 → ESCALATED_HEALTH_PRIORITY (terminal)
                              ↓
                   PROCESSING_AGENT_1
                              ↓
                   PROCESSING_AGENT_3
                              ↓
                   PROCESSING_AGENT_4 → COMPLETED (terminal)
                                      → FAILED     (terminal)
```

### Agente 2 — ClaimAnalysisAgent

Analiza el texto de la descripción y detecta riesgo sanitario.

- **Tool `detect_health_risk(description)`** — busca palabras clave: intoxicación, moho, salmonela, gusanos, cristal, alergia, vomitar, urgencias, etc.
- **Tool `calculate_claim_confidence(description)`** — score 0–100 basado en longitud, presencia de cifras y expresiones de incertidumbre.
- Si `health_risk_flag = true` → el pipeline se detiene y escala a revisión humana.

### Agente 1 — UserTrustAgent

Calcula la confianza histórica del usuario consultando la base de datos.

| Factor | Impacto |
|---|---|
| Total de pedidos | +20 pts máx (÷ 10 por cada 10 pedidos) |
| Total de reclamaciones | −25 pts máx (−5 por reclamación) |
| Valor de vida del cliente | +15 pts máx |
| Antigüedad de la cuenta | +15 pts máx |
| Flag de fraude | Score = 0 inmediato |

### Agente 3 — ContextRiskAgent

Evalúa el riesgo operativo del restaurante asociado al pedido.

- Consulta `incident_rate_30d` y `operational_risk_index` del restaurante.
- Produce un `operational_risk_score` 0–100.

### Agente 4 — ResolutionAgent

Consolida los tres scores y emite la decisión de resolución.

```
final_score = 0.4 × claim_confidence + 0.3 × user_trust + 0.3 × operational_risk

final_score ≥ 80  →  Reembolso total
final_score ≥ 60  →  Reembolso parcial (50 % del pedido)
final_score ≥ 40  →  Escalado a soporte
final_score < 40  →  Revisión manual
```

Todos los inputs, outputs y versiones (`model_version`, `policy_version`) quedan registrados en `audit_logs`.

---

## API — Endpoints

### Gateway BFF (frontend → puerto 9000)

Todos los endpoints del frontend apuntan al Gateway en `http://localhost:9000`.  
Swagger UI del Gateway: `http://localhost:9000/docs`

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/gw/v1/auth/register` | No | Registrar usuario |
| `POST` | `/gw/v1/auth/token` | No | Login — devuelve JWT Bearer |
| `POST` | `/gw/v1/incidents` | Sí | Crear incidencia |
| `POST` | `/gw/v1/incidents/submit` | Sí | Crear + lanzar en una sola llamada; devuelve `stream_url` |
| `POST` | `/gw/v1/incidents/{id}/run` | Sí | Lanzar análisis |
| `GET` | `/gw/v1/incidents/{id}/status` | Sí | Estado actual |
| `GET` | `/gw/v1/incidents/{id}/result` | Sí | Decisión + scores + explicaciones |
| `GET` | `/gw/v1/incidents/{id}/audit-logs` | Sí | Trazabilidad completa |
| `GET` | `/gw/v1/incidents/{id}/stream` | Sí | **SSE** — streaming en tiempo real hasta estado terminal |
| `GET` | `/gw/v1/users/{id}/incidents` | Sí | Listado de incidencias del usuario |

### Agent API (interna — puerto 8000, no expuesto al host)

Base URL (solo para desarrollo local sin Docker): `http://localhost:8000`  
Documentación interactiva: `http://localhost:8000/docs`

### Auth (Agent API directa)

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Registrar usuario (CLIENT / COURIER / RESTAURANT) |
| `POST` | `/api/v1/auth/token` | Login — devuelve JWT Bearer |

#### Registrar usuario
```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "usuario@ejemplo.com",
  "password": "contraseña_segura",
  "role": "CLIENT"
}
```
Respuesta `201`:
```json
{ "user_id": "u_a3f...", "email": "usuario@ejemplo.com", "role": "CLIENT" }
```

#### Login
```http
POST /api/v1/auth/token
Content-Type: application/x-www-form-urlencoded

username=usuario@ejemplo.com&password=contraseña_segura
```
Respuesta `200`:
```json
{ "access_token": "eyJ...", "token_type": "bearer" }
```

---

### Incidencias *(requieren Bearer token)*

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/v1/incidents` | Crear incidencia |
| `POST` | `/api/v1/incidents/{id}/run` | Arrancar análisis multi-agente |
| `GET` | `/api/v1/incidents/{id}/status` | Consultar estado del análisis |
| `GET` | `/api/v1/incidents/{id}/result` | Obtener resultado y decisión |
| `GET` | `/api/v1/incidents/{id}/audit-logs` | Historial de auditoría |

#### Crear incidencia
```http
POST /api/v1/incidents
Authorization: Bearer <token>
Content-Type: application/json

{
  "order_id": "o_abc123",
  "incident_type": "MISSING_ITEMS",
  "description": "Faltan 2 productos del pedido: la pizza y el refresco",
  "attachments": []
}
```
Respuesta `201`:
```json
{
  "incident_id": "i_d4e...",
  "status": "CREATED",
  "health_risk_flag": false,
  "created_at": "2026-04-10T10:00:00Z"
}
```

#### Arrancar análisis
```http
POST /api/v1/incidents/i_d4e.../run
Authorization: Bearer <token>
```
Respuesta `202`:
```json
{ "incident_id": "i_d4e...", "run_id": "run_i_d4e...", "status": "QUEUED" }
```

#### Consultar estado (polling)
```http
GET /api/v1/incidents/i_d4e.../status
Authorization: Bearer <token>
```
Respuesta `200`:
```json
{
  "incident_id": "i_d4e...",
  "run_id": "run_i_d4e...",
  "status": "PROCESSING_AGENT_3",
  "progress": "Evaluando riesgo operativo del restaurante",
  "updated_at": "2026-04-10T10:00:05Z"
}
```

#### Resultado
```http
GET /api/v1/incidents/i_d4e.../result
Authorization: Bearer <token>
```
- `202 Accepted` — si el análisis aún está en curso.
- `200 OK` — cuando está `COMPLETED` o `ESCALATED_HEALTH_PRIORITY`.

```json
{
  "incident_id": "i_d4e...",
  "status": "COMPLETED",
  "scores": {
    "claim_confidence_score": 72,
    "user_trust_score": 65,
    "operational_risk_score": 58,
    "final_trust_score": 66,
    "model_version": "deterministic-mvp",
    "policy_version": "v1"
  },
  "decision": {
    "type": "partial_refund",
    "refund_amount": 12.5,
    "currency": "EUR",
    "justification": "Score medio-alto: se concede reembolso parcial."
  },
  "explanations": [
    { "agent": "claim_analysis", "text": "Alta confianza en la reclamación (score 72/100)." },
    { "agent": "user_trust",     "text": "Usuario con historial normal (score 65/100)." },
    { "agent": "context_risk",   "text": "Riesgo operativo moderado en el restaurante (score 58/100)." }
  ]
}
```

---

### Usuarios *(requieren Bearer token)*

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/v1/users/{user_id}` | Perfil propio (solo el propio usuario) |
| `GET` | `/api/v1/users/{user_id}/incidents` | Listado de incidencias del usuario |

---

## Autenticación y roles

El sistema usa **JWT Bearer** con 24 h de validez. El token se incluye en todas las peticiones protegidas:

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Roles

| Rol | Descripción |
|---|---|
| `CLIENT` | Cliente que realiza pedidos y puede abrir incidencias |
| `COURIER` | Repartidor (acceso de consulta a incidencias relacionadas con sus entregas) |
| `RESTAURANT` | Restaurante (acceso de consulta a incidencias relacionadas con sus pedidos) |

> Las incidencias se crean siempre en nombre del usuario autenticado (`user_id` extraído del token).

---

## Primera puesta en marcha

> Requisitos: **Docker Desktop** y **Git** instalados.

### 1. Clonar el repositorio

```bash
git clone <url-del-repo>
cd App-de-comida-agentes
```

### 2. Configurar variables de entorno

```bash
# El .env ya existe con valores por defecto para desarrollo local.
# Edítalo si necesitas cambiar la BBDD o el secreto JWT:
nano .env
```

Variables mínimas a revisar:

```env
DATABASE_URL=postgresql+psycopg2://postgres:postgres@localhost:5432/ntt_uber
JWT_SECRET_KEY=dev-secret-CHANGE-IN-PRODUCTION   # ← cambia en producción
```

### 3. Levantar todos los servicios

```bash
docker compose up -d
```

Esto hace automáticamente:
- Levanta **PostgreSQL 16** con el volumen persistente `ntt_uber_pgdata`.
- Construye la imagen del **Agent API** (instala dependencias Python).
- Aplica todas las **migraciones Alembic** (esquema + campos auth).
- Arranca el **Agent API** con hot-reload (interno, puerto 8000 no expuesto al host).
- Construye y arranca el **Gateway BFF** con hot-reload en el puerto **9000**.

### 4. Arrancar el frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

> El proxy Vite redirige `/gw/*` al Gateway en `localhost:9000` automáticamente.

### 5. Verificar que todo funciona

```bash
# Gateway (único punto de entrada externo)
curl http://localhost:9000/health
# → {"status":"ok"}
```

Abre el Swagger UI del Gateway: **http://localhost:9000/docs**

> El puerto 8000 (Agent API) **no** es accesible desde el host en Docker.  
> Para desarrollo local sin Docker, el Agent API sí está en `http://localhost:8000`.

### 6. (Opcional) Cargar datos de prueba sintéticos

```bash
# Desde la raíz del repo, con la BBDD levantada:
cat code/db_seed_synthetic.sql | docker exec -i app-de-comida-agentes-postgres-1 \
  psql -U postgres -d ntt_uber
```

### 7. Crear tu primer usuario y probar el Gateway

```bash
# Registrar usuario CLIENT
curl -X POST http://localhost:9000/gw/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@ejemplo.com","password":"demo1234","role":"CLIENT"}'

# Login y obtener token
TOKEN=$(curl -s -X POST http://localhost:9000/gw/v1/auth/token \
  -d "username=demo@ejemplo.com&password=demo1234" | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

# Crear incidencia + lanzar en una sola llamada
curl -X POST http://localhost:9000/gw/v1/incidents/submit \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"order_id":"<un_order_id>","incident_type":"MISSING_ITEMS","description":"Falta 1 producto"}'
# → {"incident_id":"i_...","status":"QUEUED","stream_url":"/gw/v1/incidents/i_.../stream"}

# Seguir el progreso por SSE (se desconecta automáticamente al terminar)
curl -N http://localhost:9000/gw/v1/incidents/<incident_id>/stream \
  -H "Authorization: Bearer $TOKEN"
```

---

## Despliegue (Docker)

### Ciclo normal de desarrollo

```bash
# Levantar todo en background
docker compose up -d

# Ver logs en tiempo real
docker compose logs -f api       # Agent API
docker compose logs -f gateway   # Gateway BFF

# Parar (conserva los datos de la BBDD)
docker compose down

# Parar y borrar volúmenes (resetea la BBDD)
docker compose down -v
```

### Rebuild de las imágenes (tras cambios en requirements.txt o Dockerfiles)

```bash
docker compose up --build -d
```

> Los cambios en `code/src/` y `gateway/src/` no requieren rebuild:  
> los volúmenes montados + `--reload` los recogen automáticamente.

### Añadir una migración de base de datos

```bash
# 1. Modifica code/src/db/models.py

# 2. Genera la migración (con el venv local activo)
source .venv/bin/activate
python -m alembic revision --autogenerate -m "describe_change"

# 3. Aplica la migración
python -m alembic upgrade head

# O desde Docker (sin venv):
docker compose exec api python -m alembic upgrade head
```

### Variables de entorno en producción

Para producción, sustituye las variables sensibles:

```env
JWT_SECRET_KEY=<secreto-largo-aleatorio-minimo-32-caracteres>
DATABASE_URL=postgresql+psycopg2://<user>:<pass>@<host>:<port>/<db>
```

Genera un secreto seguro:
```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

---

## Tests — cómo ejecutarlos y cómo funcionan

### Backend y Gateway (pytest)

```bash
# Con el venv activo (NO requiere Docker ni Postgres):
source .venv/bin/activate

# Agent API — 65 tests
python -m pytest -q code/

# Gateway BFF — 39 tests
python -m pytest -q gateway/

# Ambos a la vez
python -m pytest -q code/ gateway/
```

Resultado esperado:

```
65 passed, N warnings in ~9s     # code/
39 passed, N warnings in ~0.2s   # gateway/
```

### Ejecutar un fichero concreto (backend)

```bash
python -m pytest -q code/tests/test_api_incidents.py
python -m pytest -q code/tests/test_orchestrator.py
python -m pytest -v code/tests/test_tools.py   # -v para ver nombres de tests
```

### Frontend (Vitest)

```bash
cd frontend

# Modo watch (desarrollo)
npm test

# Una sola pasada (CI)
npm run test:run
```

Resultado esperado:

```
✓ src/services/api.test.js         (11 tests)
✓ src/context/AuthContext.test.jsx  (9 tests)
✓ src/components/Navbar.test.jsx   (11 tests)

Test Files  3 passed (3)
     Tests  31 passed (31)
```

---

### Qué se testea y cómo — Frontend

#### `src/services/api.test.js` — Tests del servicio HTTP

Mockea `fetch` globalmente con `vi.stubGlobal`. Verifica:
- `auth.register()` — cuerpo JSON correcto, header `Content-Type`, token Bearer de localStorage.
- `auth.login()` — envía `URLSearchParams` con `username/password/grant_type`.
- `incidents.submit()` — cuerpo JSON con `incident_type`, header `Authorization: Bearer`.
- `incidents.status/result()` — método GET a la URL correcta.
- Manejo de errores — extrae el mensaje de `detail`, de arrays Pydantic y del código HTTP.

#### `src/context/AuthContext.test.jsx` — Tests del contexto de autenticación

Mockea `../services/api` con `vi.mock`. Verifica con `renderHook`:
- Estado inicial vacío (sin usuario, sin error).
- Rehidratación desde `localStorage` al montar.
- `login()` exitoso — actualiza `user` y `localStorage`.
- `login()` fallido — establece `error`, `user` permanece `null`.
- `register()` — llama al API de registro, luego auto-login, persiste `user_id`.
- `logout()` — vacía estado y todas las claves de `localStorage`.
- `clearError()` — resetea el error a `null`.
- Guard: `useAuth()` fuera de `AuthProvider` lanza error.

#### `src/components/Navbar.test.jsx` — Tests del componente Navbar

Mockea ambos contextos con `vi.mock`. Verifica:
- Estado desconectado — muestra enlace "Entrar".
- Estado conectado — muestra `full_name` del usuario y botón "Salir".
- Fallback a prefijo del email cuando no hay `full_name`.
- Click en "Salir" llama a `logout()`.
- Badge del carrito: sin badge si `count = 0`, muestra número, `9+` para >9 ítems.
- Header nunca tiene `bg-transparent` — siempre legible.
- Header tiene clase `bg-surface` en estado inicial (sin scroll).

---

### Qué se testea y cómo — Backend

#### `test_tools.py` — Tests unitarios de scoring

Funciones puras sin dependencia de DB ni red. Verifican:
- `detect_health_risk()` — detección de palabras clave sanitarias.
- `calculate_claim_confidence()` — cálculo determinista del score de reclamación.
- `calculate_user_trust_score()` — lógica de confianza de usuario (fraud flag, órdenes, reclamaciones, antigüedad).
- `calculate_operational_risk()` — riesgo operativo de restaurante.
- `calculate_final_score()` — fórmula ponderada (0.4 + 0.3 + 0.3).
- `determine_resolution()` — reglas de decisión por umbral de score.

#### `test_health_risk.py` — Tests de detección sanitaria

Casos específicos de palabras clave que deben (o no deben) disparar el escalado sanitario.

#### `test_agents.py` — Tests unitarios de agentes

Cada agente se testea con un mock de la sesión DB:
- `ClaimAnalysisAgent` — devuelve `health_risk_flag` y `claim_confidence_score` correctamente.
- `UserTrustAgent` — fallback a score 50 si el usuario no existe; persiste el score en `trust_score_current`.
- `ContextRiskAgent` — calcula el score cuando hay restaurante asociado y cuando no.
- `ResolutionAgent` — calcula `final_trust_score` y `decision` con los inputs correctos.

#### `test_orchestrator.py` — Tests de integración del pipeline

Testean el flujo completo del `Orchestrator` con repositorios falsos (`FakeIncidentsRepo`, `FakeAuditRepo`):
- Incidencia no encontrada → retorno silencioso.
- Riesgo sanitario → pipeline para en `ESCALATED_HEALTH_PRIORITY`.
- Flujo normal → status `COMPLETED`, 4 entradas en audit log, upsert con `decision_type`.
- Excepción en un agente → status `FAILED`, log del error en audit.

#### `test_repositories.py` — Tests unitarios de repositorios

Verifican los repositorios con una `DummyDB` que implementa la misma interfaz que `Session`:
- `IncidentsRepo.get_incident()` — delega en `db.get()`.
- `IncidentsRepo.upsert_scores()` — crea `IncidentScore` si no existe; actualiza si existe.
- `IncidentsRepo.set_status()` — ejecuta el `UPDATE` correcto.
- `IncidentsRepo.list_user_incidents()` — devuelve los scalars del resultado.
- `AuditRepo.add_log()` — serializa JSON con soporte UTF-8.
- `AuditRepo.list_logs()` — devuelve los registros ordenados.

#### `test_api_incidents.py` — Tests de integración de la API

Tests end-to-end usando `TestClient` de FastAPI con **SQLite en memoria** (sin Postgres real):

**Fixture `client`:**
- Crea un engine SQLite con `StaticPool` (todas las conexiones comparten la misma BBDD en memoria).
- Sobreescribe la dependencia `get_db` de FastAPI para usar la sesión de test.
- Parchea también `src.db.session.db_session` para que el job del orquestador use el mismo engine.
- Sustituye `InProcessJobRunner` por un `_SyncRunner` que ejecuta los jobs **síncronamente** — así el test puede comprobar el resultado inmediatamente después del `POST /run`.

**Fixture `seed_data`:** inserta un restaurante (`r_test`) y un pedido (`o_test`) en la BBDD de test.

**Tests incluidos:**

| Test | Qué verifica |
|---|---|
| `test_register_creates_user` | Registro devuelve 201 con user_id y role |
| `test_register_duplicate_email_returns_409` | Segundo registro con mismo email → 409 |
| `test_login_wrong_password_returns_401` | Credenciales incorrectas → 401 |
| `test_protected_route_without_token_returns_401` | Sin token → 401 |
| `test_get_own_profile` | Usuario puede ver su propio perfil |
| `test_get_other_profile_returns_403` | No puede ver el perfil de otro → 403 |
| `test_create_incident_requires_auth` | Crear sin token → 401 |
| `test_create_incident_returns_201` | Flujo correcto de creación |
| `test_run_incident_not_found_returns_404` | Incidencia inexistente → 404 |
| `test_full_pipeline_create_run_result` | Flujo completo: create → run → status COMPLETED → result con scores, decisión, explicaciones y audit logs |
| `test_health_risk_escalates_pipeline` | Descripción sanitaria → status ESCALATED_HEALTH_PRIORITY |
| `test_run_idempotent_when_completed` | Segundo `/run` sobre incidencia COMPLETED → mismo run_id |
| `test_create_incident_with_arbitrary_order_id` | `order_id` libre (sin FK) → creación correcta (regresión del fix de FK) |
| `test_list_user_incidents` | Lista las incidencias propias del usuario |

---

## Estructura del proyecto

```
.
├── docker-compose.yml          # Postgres + Agent API + Gateway BFF
├── Dockerfile                  # Imagen del Agent API
├── docker-entrypoint.sh        # Migraciones + arranque Uvicorn
├── alembic.ini                 # Configuración de Alembic
├── .env                        # Variables de entorno (no commitear en prod)
├── .venv/                      # Entorno virtual Python (local)
├── stitch-report-*.md          # Informe de diseño del frontend (Stitch)
│
├── frontend/                   # React + Vite — puerto 3000
│   ├── package.json
│   ├── tailwind.config.js      # Tokens del Design System "Editorial Appetition"
│   ├── vite.config.js          # Proxy /gw/* → localhost:9000
│   ├── vitest.config.js        # Vitest + jsdom + @testing-library/react
│   └── src/
│       ├── test/
│       │   └── setup.js        # @testing-library/jest-dom matchers
│       ├── context/
│       │   ├── AuthContext.jsx # React Context: user, login, register, logout (+ tests)
│       │   └── CartContext.jsx
│       ├── hooks/              # usePolling
│       ├── services/
│       │   ├── api.js          # Fetch wrapper con JWT Bearer (+ tests)
│       │   └── api.test.js
│       ├── data/mockData.js    # Restaurantes, platos y categorías de demo
│       ├── components/
│       │   ├── Navbar.jsx      # Siempre visible (bg-surface/80), refleja auth state (+ tests)
│       │   ├── Navbar.test.jsx
│       │   ├── RestaurantCard.jsx
│       │   ├── DishSpotlight.jsx
│       │   └── PipelineTracker.jsx
│       └── pages/              # Home, Buscar, Restaurante, Carrito, Login, Registro,
│                               # ReclamacionNueva, ReclamacionEstado, ReclamacionResolucion
│
├── gateway/                    # BFF Gateway (puerto 9000)
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── src/
│   │   ├── main.py             # FastAPI app + CORS + routers
│   │   ├── config.py           # Settings (AGENT_API_URL, JWT_SECRET_KEY, CORS_ORIGINS)
│   │   ├── auth.py             # Validación JWT local → UserClaims
│   │   ├── clients/
│   │   │   └── agent_client.py # AsyncClient httpx → Agent API interna
│   │   └── routers/
│   │       ├── auth_proxy.py   # POST /gw/v1/auth/register|token
│   │       ├── incidents_proxy.py # CRUD + /submit combinado
│   │       └── stream.py       # GET /gw/v1/incidents/{id}/stream (SSE)
│   └── tests/
│       ├── conftest.py         # mock httpx.AsyncClient, make_token, gw_client fixture
│       ├── test_auth.py        # JWT unit tests + auth proxy integration (39 tests total)
│       ├── test_incidents.py   # Guards 401, proxy routes, /submit flow, token forwarding
│       └── test_stream.py      # SSE: terminal/multi-evento/errores/headers
│
└── code/
    ├── requirements.txt
    ├── pytest.ini
    │
    ├── src/
    │   ├── api/
    │   │   ├── app.py                  # FastAPI app + routers
    │   │   ├── deps.py                 # get_db, get_current_user, create_access_token
    │   │   └── routers/
    │   │       ├── auth.py             # POST /auth/register, POST /auth/token
    │   │       ├── incidents.py        # Endpoints de incidencias + audit-logs
    │   │       ├── users.py            # GET /users/{id}
    │   │       └── agent_graph.py      # Legacy demo (LangGraph)
    │   │
    │   ├── agents/
    │   │   ├── claim_analysis_agent.py # Agente 2 — riesgo sanitario + confianza
    │   │   ├── user_trust_agent.py     # Agente 1 — confianza del usuario
    │   │   ├── context_risk_agent.py   # Agente 3 — riesgo operativo restaurante
    │   │   └── resolution_agent.py     # Agente 4 — decisión final
    │   │
    │   ├── tools/
    │   │   ├── claim_tools.py          # detect_health_risk, calculate_claim_confidence
    │   │   ├── user_tools.py           # fetch_user, calculate_user_trust_score
    │   │   ├── risk_tools.py           # fetch_restaurant_features, calculate_operational_risk
    │   │   └── resolution_tools.py     # calculate_final_score, determine_resolution
    │   │
    │   ├── services/
    │   │   ├── orchestrator.py         # Pipeline secuencial de 4 agentes
    │   │   └── jobs.py                 # InProcessJobRunner (ThreadPoolExecutor)
    │   │
    │   ├── db/
    │   │   ├── models.py               # ORM: User, Order, Incident, IncidentScore, AuditLog, Restaurant
    │   │   ├── session.py              # Engine + SessionLocal + db_session context manager
    │   │   ├── repositories/
    │   │   │   ├── incidents_repo.py   # CRUD de incidencias y scores
    │   │   │   ├── audit_repo.py       # Escritura y lectura de audit_logs
    │   │   │   └── users_repo.py       # Consulta de usuarios
    │   │   └── migrations/
    │   │       └── versions/
    │   │           ├── 1c43ce78a28c_init_schema.py
    │   │           ├── a2f3c9e1b847_add_auth_fields_to_users.py  # email + hashed_password + role
    │   │           └── 18f40b05b025_drop_fk_incidents_order_id.py # order_id libre (sin FK a orders)
    │   │
    │   └── domain/
    │       ├── enums.py                # IncidentStatus, UserRole
    │       └── schemas.py              # Pydantic v2: request/response models
    │
    └── tests/
        ├── test_tools.py               # Unit — funciones de scoring
        ├── test_health_risk.py         # Unit — detección sanitaria
        ├── test_agents.py              # Unit — agentes con mock DB
        ├── test_orchestrator.py        # Integration — pipeline completo con repos falsos
        ├── test_repositories.py        # Unit — repositorios con DummyDB
        └── test_api_incidents.py       # Integration — API end-to-end con SQLite (incl. regresión FK)
```

---

## Variables de entorno

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `DATABASE_URL` | URL de conexión a PostgreSQL | `postgresql+psycopg2://postgres:postgres@localhost:5432/ntt_uber` |
| `JWT_SECRET_KEY` | Secreto para firmar tokens JWT (compartido entre API y Gateway) | `dev-secret-CHANGE-IN-PRODUCTION` |
| `AGENT_API_URL` | URL interna del Agent API (usada por el Gateway) | `http://localhost:8000` |
| `CORS_ORIGINS` | Orígenes permitidos por el Gateway (JSON array) | `["http://localhost:3000"]` |
| `OPENAI_LLM_MODEL` | Modelo LLM (no usado en MVP determinista) | `gpt-4.1-mini` |
| `OPENAI_EMBEDDING_MODEL` | Modelo de embeddings | `text-embedding-3-small` |
| `PROJECT_ID` | ID de proyecto LLM provider | — |
| `BASE_OUTPUT_DIR` | Directorio de salida para artefactos | `output` |

> En Docker, `DATABASE_URL` se sobreescribe con el hostname del servicio `postgres`  
> y `AGENT_API_URL` con `http://api:8000`. Ambos valores los inyecta `docker-compose.yml`.
