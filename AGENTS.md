# AGENTS.md — Backend multi‑agente (incidencias pedidos comida) + guía frontend
> Documento de referencia para humanos y agentes (LLM) para implementar el backend de evaluación inteligente de incidencias en una app de comida a domicilio, **pensando desde el inicio en la integración con frontend**.

## Importante Todo lo relacionado con el código está en `/code` (incluyendo `src/`, `tests/`). El gateway BFF está en `/gateway/`. El frontend React está en `/frontend/`.

## 0) Estado actual de implementación

**Iteración 1 (MVP) — ✅ COMPLETADA**
1. ✅ DB Postgres + migraciones Alembic + modelos SQL.
2. ✅ API Incidencias (crear, run, status, result, audit-logs).
3. ✅ Orquestador pipeline (Agente 2 → Agente 1 → Agente 3 → Agente 4).
4. ✅ Auditoría por agente + versionado.
5. ✅ Contratos API estables + Gateway BFF.

**Iteración 2 — ✅ COMPLETADA**
- ✅ Auth real (JWT Bearer + bcrypt, roles CLIENT/COURIER/RESTAURANT).
- ✅ SSE streaming en tiempo real (`/gw/v1/incidents/{id}/stream`).
- ✅ Frontend completo (Vite + React 18 + Tailwind, design system "Editorial Appetition").
- ✅ Gateway BFF (FastAPI httpx proxy, CORS, JWT local validation).

**Pendiente (Iteración 3)**
- Redis + workers (reemplazar ThreadPoolExecutor).
- Panel admin con métricas y revisión humana.
- Mejoras LLM para clasificación y detección de fraude.
- Endpoint `POST /api/v1/orders` + flujo carrito → pedido real.

---

## 1) Contexto y alcance
**Proyecto:** Sistema Multi‑Agente para Evaluación Inteligente de Incidencias.  
**Dominio:** pedidos de comida a domicilio (tipo UberEats/Glovo/Deliveroo).  
**Objetivo:** analizar incidencias/reclamaciones, asignar scores (0–100) y proponer una resolución equilibrada.

### Componentes principales
- API de Incidencias (FastAPI)
- DB SQL (PostgreSQL recomendado) como “single source of truth”
- 4 agentes especialistas:
  1) User Trust Agent  
  2) Claim Analysis Agent  
  3) Context & Risk Aggregator Agent  
  4) Resolution Agent
- Orquestador (pipeline + branching sanitario)
- Sistema de auditoría + logging

---

## 2) Principios técnicos (no negociables)
1. **SQL como sistema central de almacenamiento** (toda variable relevante persiste).
2. **Arquitectura desacoplada**: agentes como módulos, no como endpoints.
3. **Cada agente opera mediante tools controladas** (funciones/repositories/servicios).
4. **Decisiones reproducibles y auditables**: guardar inputs, outputs, versiones.
5. **Incidencias sanitarias**: escalado obligatorio a humano y detener automatización.

---

## 3) Arquitectura general (backend)
### 3.1 Flujo funcional (pipeline)
1. Se crea la incidencia (incidents).
2. Agente 2 analiza texto/adjuntos y detecta riesgo sanitario.
   - Si `health_risk_flag = true` → estado `ESCALATED_HEALTH_PRIORITY` y fin del flujo automático.
3. Agente 1 calcula `user_trust_score` con datos históricos del usuario (SQL).
4. Agente 3 calcula `operational_risk_score` (restaurante/repartidor/contexto).
5. Agente 4 consolida scores y decide resolución (refund total/parcial, escalado, etc.).
6. Persistir scores/decisión + auditoría.

### 3.2 Asincronía (pensando en frontend)
El análisis debe ejecutarse **asíncrono** para UX:
- frontend crea incidencia → llama “run” → muestra “Analizando…” → **polling** a `/status` → cuando `COMPLETED` muestra resultado.
- alternativamente: SSE/WebSocket (iteración posterior).

---

## 4) Requisitos funcionales (MVP)
### 4.1 Incidencias
- Crear incidencia con:
  - `order_id`, `user_id`, `incident_type`, `description`, `attachments` (opcional)
- Ejecutar análisis multi‑agente (job)
- Consultar:
  - estado del job/análisis
  - resultado final (decisión + explicación)
  - historial/listado por usuario
  - (opcional) auditoría por incidente

### 4.2 Reglas clave
- **Riesgo sanitario**: escalado inmediato, no ejecutar Agente 4.
- **Persistencia obligatoria**: scores y estado deben quedar en SQL.
- **Audit logs** por agente: input/output, timestamp, agent_name.

---

## 5) Requisitos no funcionales
### 5.1 Seguridad
- Autenticación (mínimo: Bearer/JWT) y autorización por `user_id`.
- Validación estricta de payloads (Pydantic).
- Subida de archivos: tipo/tamaño, escaneo básico, rutas seguras.

### 5.2 Observabilidad / trazabilidad
- Logging estructurado (request_id, incident_id, run_id).
- Auditoría en DB (`audit_logs`) por paso del pipeline.
- `model_version` y `policy_version` persistidos.

### 5.3 Rendimiento / escalabilidad
- MVP: background en proceso (executor) o cola simple.
- Producción: Redis + worker (RQ/Celery/Arq) + idempotencia.

### 5.4 Testing — estado actual
- ✅ 65 tests backend (pytest, SQLite en memoria): tools, agentes, orquestador, repos, API end-to-end.
- ✅ 39 tests gateway (pytest): JWT unit, auth proxy, incidents proxy, SSE streaming.
- ✅ 31 tests frontend (Vitest + @testing-library/react): api.js, AuthContext, Navbar.
- Total: **135 tests, todos pasando**.

---

## 6) Contratos API (frontend‑first)
> Prefijo recomendado: `/api/v1`.  
> (Actualmente existe `/api/agent` para demo; se mantendrá o se migrará, pero **no debe contaminar el dominio**.)

### 6.1 Modelo de estados (para UI)
Estados sugeridos (string enum):
- `CREATED`
- `QUEUED`
- `PROCESSING_AGENT_2`
- `ESCALATED_HEALTH_PRIORITY` (terminal)
- `PROCESSING_AGENT_1`
- `PROCESSING_AGENT_3`
- `PROCESSING_AGENT_4`
- `COMPLETED` (terminal)
- `FAILED` (terminal)

Reglas UX:
- `QUEUED/PROCESSING_*`: pantalla “Analizando…”
- `ESCALATED_HEALTH_PRIORITY`: “Revisión prioritaria por seguridad”
- `FAILED`: mostrar error genérico + permitir reintento/soporte

### 6.2 Endpoints mínimos
#### Crear incidencia
`POST /api/v1/incidents`
```json
{
  "user_id": "u_123",
  "order_id": "o_456",
  "incident_type": "MISSING_ITEMS",
  "description": "Faltan 2 productos",
  "attachments": [
    {"type": "image", "url": "s3://..."} 
  ]
}
```
Respuesta (201):
```json
{
  "incident_id": "i_789",
  "status": "CREATED",
  "health_risk_flag": false,
  "created_at": "2026-04-09T09:00:00Z"
}
```

#### Arrancar análisis
`POST /api/v1/incidents/{incident_id}/run`
Respuesta (202):
```json
{
  "incident_id": "i_789",
  "run_id": "run_i_789",
  "status": "QUEUED"
}
```

#### Consultar estado
`GET /api/v1/incidents/{incident_id}/status`
Respuesta (200):
```json
{
  "incident_id": "i_789",
  "run_id": "run_i_789",
  "status": "PROCESSING_AGENT_3",
  "progress": "Evaluando riesgo operativo",
  "updated_at": "2026-04-09T09:00:10Z"
}
```

#### Resultado
`GET /api/v1/incidents/{incident_id}/result`
- Si está procesando: `202 Accepted`
- Si completó: `200 OK`
```json
{
  "incident_id": "i_789",
  "status": "COMPLETED",
  "scores": {
    "user_trust_score": 74,
    "claim_confidence_score": 82,
    "operational_risk_score": 65,
    "final_trust_score": 77,
    "model_version": "2026-04-09.openai.gpt-4.1-mini",
    "policy_version": "v1"
  },
  "decision": {
    "type": "partial_refund",
    "refund_amount": 15.0,
    "currency": "EUR",
    "justification": "Alta credibilidad y contexto operativo consistente."
  },
  "explanations": [
    {"agent": "claim_analysis", "text": "Reporte inmediato con evidencia válida."},
    {"agent": "user_trust", "text": "Ratio bajo de incidencias, alta antigüedad."},
    {"agent": "context_risk", "text": "Alta tasa de incidencias en restaurante en última semana."}
  ]
}
```

#### Listado por usuario (pantalla “Mis incidencias”)
`GET /api/v1/users/{user_id}/incidents?limit=20&cursor=...`

### 6.3 Errores (contrato estable)
Formato recomendado:
```json
{
  "error": {
    "code": "INCIDENT_NOT_FOUND",
    "message": "Incident i_789 not found",
    "details": {}
  }
}
```

---

## 7) Esquema SQL (mínimo alineado al informe)
**Motor:** PostgreSQL.

Tablas:
- `users`
  - `user_id (PK)`, `created_at`, `account_status`, `lifetime_value`,
    `total_orders`, `total_claims`, `trust_score_current`, `fraud_flag`,
    `email (unique)`, `hashed_password`, `role` (CLIENT/COURIER/RESTAURANT)
- `orders`
  - `order_id (PK)`, `user_id (FK)`, `restaurant_id`, `courier_id`,
    `order_value`, `delivery_timestamp`, `delivery_delay_minutes`, `status`
- `incidents`
  - `incident_id (PK)`, `order_id (String — sin FK)`, `user_id (FK → users)`, `incident_type`,
    `description`, `created_at`, `health_risk_flag`, `status`, `run_id`, `updated_at`
  - Nota: `order_id` es un String libre sin FK a `orders`. Esto permite crear incidencias
    con IDs de pedido externos o de demo sin requerir que el pedido exista en la DB.
- `incident_scores`
  - `incident_id (FK, unique)`, `user_trust_score`, `claim_confidence_score`,
    `operational_risk_score`, `final_trust_score`, `model_version`, `policy_version`,
    `decision_type`, `refund_amount`, `currency`, `justification`, `created_at`
- `restaurants`
  - `restaurant_id (PK)`, `incident_rate_30d`, `avg_rating`, `operational_risk_index`
- `audit_logs`
  - `id (PK)`, `incident_id (FK)`, `agent_name`, `input_payload (jsonb)`,
    `output_payload (jsonb)`, `timestamp`

Índices mínimos:
- `incidents(user_id, created_at desc)`
- `incidents(order_id)`
- `audit_logs(incident_id, timestamp)`

---

## 8) Definición de agentes y tools (implementación)
> Importante: el “agente” es un **módulo** que llama a tools.  
> Las tools son funciones “puras” (o repos) que interactúan con SQL/servicios, con entradas/salidas tipadas.

### 8.1 Agente 1 — User Trust Agent
**Responsabilidad:** calcular `user_trust_score` solo con SQL.

Tools:
1) `fetch_user_data(user_id)`:
```sql
SELECT total_orders, total_claims, lifetime_value, created_at, fraud_flag
FROM users
WHERE user_id = :user_id;
```
2) `fetch_user_claim_ratio(user_id)`:
```sql
SELECT COUNT(*) as total_claims,
       SUM(CASE WHEN status='CONFIRMED_VALID' THEN 1 ELSE 0 END) as valid_claims
FROM incidents
WHERE user_id = :user_id;
```
3) `calculate_user_trust_score(features)` (determinística)
4) `persist_user_trust_score(user_id, score)`:
```sql
UPDATE users SET trust_score_current = :score WHERE user_id = :user_id;
```

### 8.2 Agente 2 — Claim Analysis Agent
**Responsabilidad:** analizar incidencia actual (texto + adjuntos), detectar sanitario y score.

Tools:
1) `detect_health_risk(description)` → bool
2) `fetch_order_data(order_id)`:
```sql
SELECT order_value, delivery_timestamp
FROM orders
WHERE order_id = :order_id;
```
3) `calculate_claim_confidence(inputs)` → 0–100
4) `persist_claim_analysis(incident_id, score)` → `incident_scores`

### 8.3 Agente 3 — Context & Risk Aggregator Agent
Tools:
1) `fetch_restaurant_data(order_id)`:
```sql
SELECT r.incident_rate_30d, r.operational_risk_index
FROM restaurants r
JOIN orders o ON o.restaurant_id = r.restaurant_id
WHERE o.order_id = :order_id;
```
2) `fetch_courier_performance(order_id)` (definir tabla/consulta en iteración 2)
3) `calculate_operational_risk(features)` (determinística)
4) `persist_operational_score(incident_id, score)`

### 8.4 Agente 4 — Resolution Agent
Tools:
1) `calculate_final_score()`:
```
final_score = 0.4*claim_confidence + 0.3*user_trust + 0.3*operational_risk
```
2) `apply_policy_adjustments()` (lifetime value, límites, promos)
3) `determine_resolution(final_score, order_value)`:
- 80–100 → reembolso total
- 60–79 → reembolso parcial
- 40–59 → escalado
- <40 → revisión manual
4) `persist_final_decision()` (update scores + update incidents.status)

---

## 9) Estructura de carpetas (propuesta en este repo)
El repo ya contiene un FastAPI demo en `code/src/api` y grafos en `code/src/graphs`.

Añadir (propuesta):
```
code/src/
  api/
    app.py
    routers/
      incidents.py          # nuevo (dominio)
      users.py              # nuevo
      orders.py             # nuevo
      agent_graph.py        # legacy/demo (imagen)
  db/
    session.py              # engine + session maker
    models.py               # ORM
    migrations/             # alembic
    repositories/
      users_repo.py
      orders_repo.py
      incidents_repo.py
      audit_repo.py
  domain/
    enums.py
    schemas.py              # Pydantic (API contracts)
  services/
    orchestrator.py         # pipeline agents + branching
    jobs.py                 # background abstraction (mem/redis)
  agents/
    user_trust_agent.py
    claim_analysis_agent.py
    context_risk_agent.py
    resolution_agent.py
  tools/
    user_tools.py
    claim_tools.py
    risk_tools.py
    resolution_tools.py
    audit_tools.py
```

Notas:
- Mantener `src/providers/openai_provider.py` como proveedor LLM.
- Evitar acoplar routers a lógica de agentes: routers → services/orchestrator → agents/tools.

---

## 10) Implementación incremental (iteraciones)
### Iteración 1 (MVP real) — ✅ HECHA
- DB + modelos + migraciones (Alembic)
- Router `incidents` + `users` + `auth`
- Orquestador + 4 agentes deterministas
- Auditoría completa
- Polling status/result

### Iteración 2 — ✅ HECHA
- Auth real (JWT Bearer + bcrypt, roles CLIENT/COURIER/RESTAURANT)
- SSE para updates en tiempo real (`/gw/v1/incidents/{id}/stream`)
- Gateway BFF (FastAPI httpx, CORS, validación JWT local)
- Frontend React completo (Vite + Tailwind, 9 rutas, design system "Editorial Appetition")
- Suite de tests completa (135 tests)

### Iteración 3 — Pendiente
- Redis + workers (reemplazar ThreadPoolExecutor)
- Courier performance table + cálculo de riesgo más fino
- Mejoras LLM: clasificación de tipos, extracción de entidades, detección de fraude
- Panel admin (auditoría, métricas, revisión humana)
- `POST /api/v1/orders` + flujo carrito → pedido real

---

## 11) Convenciones de desarrollo
- **Versionado**
  - `model_version`: modelo LLM + fecha
  - `policy_version`: reglas de resolución
- **Idempotencia**
  - `/run` no debe duplicar ejecución si ya está en `PROCESSING` o `COMPLETED` (definir regla).
- **Serialización auditoría**
  - `input_payload` y `output_payload` en JSONB (sin datos sensibles si no es necesario).
- **Estilo**
  - Pydantic v2 (si aplica) y tipos explícitos.
- **Compatibilidad**
  - no romper endpoints existentes `/api/agent/*` (demo), pero separar claramente del dominio.

---

## 12) Comandos típicos (desarrollo)
> Ajustar al entorno del repo (pyproject/requirements).

- Ejecutar API:
  - `uvicorn src.api.app:app --reload --port 8000`
- Migraciones:
  - `alembic revision --autogenerate -m "init"`
  - `alembic upgrade head`

---

## 13) Definition of Done (para cada feature)
- Endpoints documentados en OpenAPI
- Persistencia en SQL verificada
- Auditoría registrada por agente
- Tests mínimos (unit + 1 integración)
- Contratos API estables y pensados para UI (status/result/errors)
