# INFORME DE PROYECTO
## Sistema Multi-Agente para Evaluación Inteligente de Incidencias
**Contexto:** App de gestión de pedidos de comida a domicilio — Editorial Appetition  
**Arquitectura basada en agentes con persistencia en SQL**

> **Nota:** Este documento es el informe de diseño original. El sistema está **completamente implementado**.  
> Para la documentación actualizada de desarrollo, ver `README.md`. Para la guía de agentes y convenciones, ver `AGENTS.md`.

---

## 1. Resumen Ejecutivo

Se propone el diseño e implementación de un sistema multi-agente especializado para analizar incidencias en pedidos de comida a domicilio, asignar un nivel de confianza (0–100) a cada reclamación y proponer una resolución equilibrada entre cliente y negocio.

El sistema estará basado en:

- Arquitectura modular de 4 agentes especialistas.
- Persistencia y consulta de información en SQL como fuente única de verdad.
- Uso explícito de tools (herramientas programáticas) por cada agente para consultar, calcular y persistir datos.
- Trazabilidad completa y auditabilidad.
- Escalado obligatorio a humano en caso de incidencia sanitaria.

---

## 2. Principios Técnicos Clave

1. SQL como sistema central de almacenamiento.
2. Arquitectura desacoplada basada en agentes.
3. Cada agente opera mediante tools controladas.
4. Toda variable relevante queda persistida.
5. Las decisiones son reproducibles y auditables.
6. Las incidencias sanitarias se escalan directamente.

---

## 3. Arquitectura General del Sistema

### Componentes Principales

- API de Incidencias
- Base de Datos SQL (PostgreSQL recomendado)
- Agente 1 – User Trust Agent
- Agente 2 – Claim Analysis Agent
- Agente 3 – Context & Risk Aggregator Agent
- Agente 4 – Resolution Agent
- Orquestador
- Sistema de auditoría y logging

---

## 4. Arquitectura de Datos (SQL)

### 4.1 Base de Datos Principal

**Motor:** PostgreSQL (o equivalente relacional).

### Tablas Principales

#### users

- user_id (PK)
- created_at
- account_status
- lifetime_value
- total_orders
- total_claims
- trust_score_current
- fraud_flag
- email (unique, nullable)
- hashed_password (nullable)
- role — CLIENT / COURIER / RESTAURANT (default: CLIENT)

#### orders

- order_id (PK)
- user_id (FK)
- restaurant_id
- courier_id
- order_value
- delivery_timestamp
- delivery_delay_minutes
- status

#### incidents

- incident_id (PK)
- order_id (String — sin FK a orders; permite IDs externos/demo)
- user_id (FK → users)
- incident_type
- description
- created_at
- health_risk_flag
- status
- run_id
- updated_at

#### incident_scores

- incident_id (FK → incidents, PK)
- user_trust_score
- claim_confidence_score
- operational_risk_score
- final_trust_score
- model_version
- policy_version
- decision_type — total_refund / partial_refund / escalate / manual_review
- refund_amount
- currency
- justification
- created_at

#### restaurants

- restaurant_id
- incident_rate_30d
- avg_rating
- operational_risk_index

#### audit_logs

- incident_id
- agent_name
- input_payload
- output_payload
- timestamp

---

## 5. Definición de Agentes y Uso de Tools

Cada agente funciona como módulo inteligente que opera exclusivamente mediante tools controladas, evitando acceso directo libre a datos.

---

## 6. Agente 1: User Trust Agent

### 6.1 Responsabilidad

Calcular el UserTrustScore exclusivamente a partir de datos estructurados almacenados en SQL.

### 6.2 Tools

```sql
SELECT total_orders, total_claims, lifetime_value, created_at, fraud_flag
FROM users
WHERE user_id = :user_id;
```

```sql
SELECT COUNT(*) as total_claims,
SUM(CASE WHEN status='CONFIRMED_VALID' THEN 1 ELSE 0 END) as valid_claims
FROM incidents
WHERE user_id = :user_id;
```

```text
score = 100
- (claims_ratio * 40)
- (fraud_flag * 30)
+ (account_age_weight)
+ (lifetime_value_weight)
```

```sql
UPDATE users
SET trust_score_current = :score
WHERE user_id = :user_id;
```

---

## 7. Agente 2: Claim Analysis Agent

### Tools

```text
health_risk_flag = true/false
```

```sql
SELECT order_value, delivery_timestamp
FROM orders
WHERE order_id = :order_id;
```

---

## 8. Agente 3: Context & Risk Aggregator Agent

```sql
SELECT r.incident_rate_30d, r.operational_risk_index
FROM restaurants r
JOIN orders o ON o.restaurant_id = r.restaurant_id
WHERE o.order_id = :order_id;
```

```text
risk =
(restaurant_incident_rate * 40)
+ (delivery_delay_factor * 30)
+ (courier_incident_rate * 30)
```

---

## 9. Agente 4: Resolution Agent

```text
final_score =
(0.4 * claim_confidence_score) +
(0.3 * user_trust_score) +
(0.3 * operational_risk_score)
```

```sql
UPDATE incident_scores
SET final_trust_score = :score
WHERE incident_id = :incident_id;
```

---

## 10. Gestión de Incidencias Sanitarias

```text
health_risk_flag = true
```

- Se detiene flujo automático.
- Estado → ESCALATED_HEALTH_PRIORITY.
- Se asigna a humano.

---

## 11. Flujo

1. Incidencia creada.
2. Análisis.
3. Cálculo de scores.
4. Decisión final.
5. Persistencia.
6. Auditoría.

---

## 12. Beneficios

- Centralización.
- Modularidad.
- Escalabilidad.
- Auditabilidad.

---

## 13. Conclusión

Sistema multi-agente con SQL, tools y control total de decisiones.

---

## 14. Estado de implementación (actualizado abril 2026)

| Componente | Estado |
|---|---|
| Backend multi-agente (4 agentes + orquestador) | ✅ Implementado |
| API REST FastAPI (incidents, users, auth) | ✅ Implementado |
| Gateway BFF (FastAPI httpx + SSE) | ✅ Implementado |
| Autenticación JWT + bcrypt + roles | ✅ Implementado |
| Frontend React (9 rutas, design system) | ✅ Implementado |
| Suite de tests (135 tests) | ✅ Implementado |
| Infraestructura Docker Compose | ✅ Implementado |
| Redis + workers en producción | ⏳ Pendiente |
| Panel de administración | ⏳ Pendiente |
| Endpoint pedidos (`POST /orders`) | ⏳ Pendiente |
