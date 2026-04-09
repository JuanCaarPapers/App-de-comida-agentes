DO $$
BEGIN
  PERFORM setseed(0.424242);
END $$;

BEGIN;

SET LOCAL TIME ZONE 'UTC';

/* USERS */
WITH
params AS (
  SELECT now()::timestamp AS ts_now, 800::int AS n_users
),
user_base AS (
  SELECT
    format('u_%s', lpad(gs::text, 6, '0')) AS user_id,
    ( (SELECT ts_now FROM params)
      - make_interval(days => (30 + floor(random()*1460))::int)
      - make_interval(hours => floor(random()*24)::int)
      - make_interval(mins => floor(random()*60)::int)
    )::timestamp AS created_at,
    CASE
      WHEN random() < 0.02 THEN 'BANNED'
      WHEN random() < 0.08 THEN 'SUSPENDED'
      ELSE 'ACTIVE'
    END AS account_status,
    CASE
      WHEN random() < 0.72 THEN 'normal'
      WHEN random() < 0.92 THEN 'high_value'
      WHEN random() < 0.98 THEN 'new_user'
      ELSE 'problematic'
    END AS segment
  FROM generate_series(1, (SELECT n_users FROM params)) gs
)
INSERT INTO users (user_id, created_at, account_status, lifetime_value, total_orders, total_claims, trust_score_current, fraud_flag)
SELECT
  ub.user_id,
  ub.created_at,
  ub.account_status,
  0.0::float,
  0::int,
  0::int,
  NULL::int,
  CASE
    WHEN ub.segment = 'problematic' THEN (random() < 0.55)
    WHEN ub.account_status IN ('BANNED','SUSPENDED') THEN (random() < 0.35)
    ELSE (random() < 0.03)
  END AS fraud_flag
FROM user_base ub
ON CONFLICT (user_id) DO NOTHING;

/* RESTAURANTS */
WITH
params AS (
  SELECT 220::int AS n_restaurants
),
restaurant_base AS (
  SELECT
    format('r_%s', lpad(gs::text, 5, '0')) AS restaurant_id,
    CASE
      WHEN random() < 0.70 THEN 'good'
      WHEN random() < 0.90 THEN 'average'
      WHEN random() < 0.98 THEN 'risky'
      ELSE 'meltdown'
    END AS risk_band
  FROM generate_series(1, (SELECT n_restaurants FROM params)) gs
)
INSERT INTO restaurants (restaurant_id, incident_rate_30d, avg_rating, operational_risk_index)
SELECT
  rb.restaurant_id,
  CASE rb.risk_band
    WHEN 'good' THEN round((0.005 + random()*0.025)::numeric, 4)::float
    WHEN 'average' THEN round((0.020 + random()*0.060)::numeric, 4)::float
    WHEN 'risky' THEN round((0.070 + random()*0.140)::numeric, 4)::float
    ELSE round((0.160 + random()*0.280)::numeric, 4)::float
  END AS incident_rate_30d,
  CASE rb.risk_band
    WHEN 'good' THEN round((4.10 + random()*0.80)::numeric, 2)::float
    WHEN 'average' THEN round((3.50 + random()*0.70)::numeric, 2)::float
    WHEN 'risky' THEN round((2.80 + random()*0.70)::numeric, 2)::float
    ELSE round((1.90 + random()*0.90)::numeric, 2)::float
  END AS avg_rating,
  CASE rb.risk_band
    WHEN 'good' THEN round((10 + random()*25)::numeric, 2)::float
    WHEN 'average' THEN round((25 + random()*25)::numeric, 2)::float
    WHEN 'risky' THEN round((45 + random()*30)::numeric, 2)::float
    ELSE round((70 + random()*30)::numeric, 2)::float
  END AS operational_risk_index
FROM restaurant_base rb
ON CONFLICT (restaurant_id) DO NOTHING;

/* ORDERS */
WITH
params AS (SELECT now()::timestamp AS ts_now),
user_seg AS (
  SELECT
    u.user_id,
    u.created_at,
    CASE
      WHEN u.fraud_flag THEN 'problematic'
      WHEN u.created_at > (SELECT ts_now FROM params) - interval '90 days' THEN 'new_user'
      WHEN random() < 0.20 THEN 'high_value'
      ELSE 'normal'
    END AS segment
  FROM users u
),
user_orders_plan AS (
  SELECT
    us.user_id,
    us.created_at,
    us.segment,
    greatest(
      1,
      CASE us.segment
        WHEN 'new_user' THEN (1 + floor(random()*6))::int
        WHEN 'normal' THEN (6 + floor(random()*50))::int
        WHEN 'high_value' THEN (25 + floor(random()*160))::int
        ELSE (3 + floor(random()*35))::int
      END
    ) AS n_orders
  FROM user_seg us
),
orders_gen AS (
  SELECT
    format('o_%s', lpad((row_number() OVER (ORDER BY uop.user_id, gs))::text, 9, '0')) AS order_id,
    uop.user_id,
    (SELECT restaurant_id FROM restaurants ORDER BY random() LIMIT 1) AS restaurant_id,
    format('c_%s', lpad((1 + floor(random()*2600))::int::text, 5, '0')) AS courier_id,
    CASE
      WHEN uop.segment = 'high_value' THEN round((18 + random()*65)::numeric, 2)::float
      WHEN uop.segment = 'new_user' THEN round((10 + random()*38)::numeric, 2)::float
      ELSE round((8 + random()*52)::numeric, 2)::float
    END AS order_value,
    (uop.created_at + (random() * ((SELECT ts_now FROM params) - uop.created_at)))::timestamp AS order_ts
  FROM user_orders_plan uop
  CROSS JOIN LATERAL generate_series(1, uop.n_orders) gs
),
orders_timed AS (
  SELECT
    og.order_id,
    og.user_id,
    og.restaurant_id,
    og.courier_id,
    og.order_value,
    (
      date_trunc('minute', og.order_ts)
      + make_interval(mins => (20 + floor(random()*55))::int)
      + make_interval(mins => CASE WHEN random() < 0.10 THEN (20 + floor(random()*120))::int ELSE 0 END)
    )::timestamp AS delivery_timestamp,
    GREATEST(
      0,
      (
        extract(epoch FROM (
          (
            make_interval(mins => (20 + floor(random()*55))::int)
            + make_interval(mins => CASE WHEN random() < 0.10 THEN (20 + floor(random()*120))::int ELSE 0 END)
          )
          - make_interval(mins => 35)
        )) / 60
      )::int
    ) AS delivery_delay_minutes,
    CASE
      WHEN random() < 0.965 THEN 'DELIVERED'
      WHEN random() < 0.985 THEN 'CANCELLED'
      ELSE 'FAILED'
    END AS status
  FROM orders_gen og
)
INSERT INTO orders (order_id, user_id, restaurant_id, courier_id, order_value, delivery_timestamp, delivery_delay_minutes, status)
SELECT
  ot.order_id,
  ot.user_id,
  ot.restaurant_id,
  ot.courier_id,
  ot.order_value,
  ot.delivery_timestamp,
  ot.delivery_delay_minutes,
  ot.status
FROM orders_timed ot
ON CONFLICT (order_id) DO NOTHING;

/* INCIDENTS */
WITH
params AS (SELECT now()::timestamp AS ts_now),
user_order_stats AS (
  SELECT o.user_id, count(*)::int AS total_orders, round(sum(o.order_value)::numeric, 2)::float AS lifetime_value
  FROM orders o
  GROUP BY o.user_id
),
user_traits AS (
  SELECT
    u.user_id,
    u.created_at AS user_created_at,
    u.fraud_flag,
    COALESCE(uos.total_orders, 0) AS total_orders,
    COALESCE(uos.lifetime_value, 0.0) AS lifetime_value,
    CASE
      WHEN u.fraud_flag THEN (0.18 + 0.28 * (('x'||substr(md5(u.user_id),1,8))::bit(32)::bigint % 100000)/100000.0)
      WHEN u.created_at > (SELECT ts_now FROM params) - interval '90 days' THEN (0.05 + 0.10 * (('x'||substr(md5(u.user_id),9,8))::bit(32)::bigint % 100000)/100000.0)
      WHEN COALESCE(uos.total_orders,0) >= 80 THEN (0.02 + 0.06 * (('x'||substr(md5(u.user_id),17,8))::bit(32)::bigint % 100000)/100000.0)
      ELSE (0.03 + 0.09 * (('x'||substr(md5(u.user_id),25,8))::bit(32)::bigint % 100000)/100000.0)
    END AS claim_rate
  FROM users u
  LEFT JOIN user_order_stats uos ON uos.user_id = u.user_id
),
incident_candidates AS (
  SELECT
    o.order_id,
    o.user_id,
    o.restaurant_id,
    o.order_value,
    COALESCE(o.delivery_delay_minutes,0) AS delivery_delay_minutes,
    o.status AS order_status,
    o.delivery_timestamp,
    ut.fraud_flag,
    ut.claim_rate,
    r.incident_rate_30d,
    r.operational_risk_index,
    r.avg_rating,
    (
      (
        ('x' || substr(md5(o.order_id), 1, 8))::bit(32)::bigint
        + ('x' || substr(md5(o.user_id), 1, 8))::bit(32)::bigint
      ) % 100000
    ) / 100000.0 AS claim_u
  FROM orders o
  JOIN user_traits ut ON ut.user_id = o.user_id
  JOIN restaurants r ON r.restaurant_id = o.restaurant_id
),
incidents_gen AS (
  SELECT
    format('i_%s', lpad((row_number() OVER (ORDER BY ic.delivery_timestamp, ic.order_id))::text, 10, '0')) AS incident_id,
    ic.order_id,
    ic.user_id,
    CASE
      WHEN ic.order_status IN ('FAILED','CANCELLED') AND ic.claim_u < 0.45 THEN 'ORDER_NOT_DELIVERED'
      WHEN ic.delivery_delay_minutes >= 35 AND ic.claim_u < 0.50 THEN 'LATE_DELIVERY'
      WHEN ic.claim_u < 0.70 THEN 'MISSING_ITEMS'
      WHEN ic.claim_u < 0.84 THEN 'WRONG_ITEMS'
      WHEN ic.claim_u < 0.93 THEN 'FOOD_QUALITY'
      WHEN ic.claim_u < 0.98 THEN 'DAMAGED_ITEMS'
      ELSE 'OTHER'
    END AS incident_type,
    (
      ic.delivery_timestamp
      + make_interval(hours => (1 + floor(ic.claim_u*48))::int)
      + make_interval(mins => floor(ic.claim_u*60)::int)
    )::timestamp AS created_at,
    (
      ic.claim_u < 0.018
      OR (ic.claim_u < 0.030 AND (ic.order_status IN ('FAILED','CANCELLED') OR ic.incident_rate_30d > 0.12))
    ) AS health_risk_flag,
    (
      ic.claim_u
      < LEAST(
          0.55,
          ic.claim_rate
          + CASE WHEN ic.order_status IN ('FAILED','CANCELLED') THEN 0.22 ELSE 0 END
          + CASE WHEN ic.delivery_delay_minutes >= 35 THEN 0.08 ELSE 0 END
          + (ic.incident_rate_30d * 0.55)
          + CASE WHEN ic.operational_risk_index >= 65 THEN 0.06 ELSE 0 END
      )
    ) AS will_claim,
    ic.fraud_flag,
    ic.order_value,
    ic.delivery_delay_minutes,
    ic.order_status,
    ic.incident_rate_30d,
    ic.operational_risk_index,
    ic.avg_rating,
    ic.claim_u
  FROM incident_candidates ic
),
incidents_text AS (
  SELECT
    ig.*,
    CASE
      WHEN ig.health_risk_flag THEN
        (ARRAY[
          'Encontré moho en el pan y el olor era fuerte. Posible intoxicación, necesito revisión urgente.',
          'El pollo estaba crudo por dentro y tenía mal olor. Esto es un riesgo sanitario.',
          'La ensalada llegó con mal estado y me ha sentado mal. Revisión por seguridad alimentaria.',
          'El pescado venía con olor a amoníaco y textura viscosa. Peligro sanitario, por favor escalar.',
          'La salsa tenía sabor agrio y el envase estaba hinchado. Riesgo sanitario y malestar posterior.'
        ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
      WHEN ig.fraud_flag AND ig.claim_u < 0.55 THEN
        (ARRAY[
          'Faltaba casi todo el pedido. Quiero reembolso total inmediato. No tengo foto porque ya lo tiré.',
          'No llegó nada, el repartidor se fue. Reembolso completo. Ha pasado muchas veces.',
          'Me entregaron una bolsa vacía. Exijo devolución total y compensación.',
          'Todo estaba incomible y frío. Quiero reembolso total sin más preguntas.',
          'Pedido incorrecto y faltaban productos. No tengo pruebas, pero fue un desastre.'
        ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
      ELSE
        CASE ig.incident_type
          WHEN 'MISSING_ITEMS' THEN
            (ARRAY[
              'Faltan 1-2 productos del pedido. Adjunto foto de la bolsa y el ticket.',
              'No venían las patatas y la bebida. El resto llegó bien.',
              'Faltan las salsas y un acompañamiento. Revisad por favor.',
              'Faltaba un plato principal. Necesito solución.',
              'Faltan dos postres. Lo reporto justo al recibirlo.'
            ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
          WHEN 'WRONG_ITEMS' THEN
            (ARRAY[
              'Me llegó un plato distinto al que pedí. La etiqueta no coincide.',
              'Cambiaron mi pedido con otro. Necesito reembolso parcial.',
              'Producto equivocado y alergias potenciales, por favor revisad.',
              'Pedí menú vegetariano y llegó con carne. Solicito solución.',
              'El pedido no corresponde con la comanda.'
            ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
          WHEN 'LATE_DELIVERY' THEN
            (ARRAY[
              'Llegó con mucho retraso y la comida estaba fría.',
              'El repartidor tardó demasiado. Se enfrió todo.',
              'Entrega tardía, más de lo esperado. Pido compensación.',
              'El tiempo estimado se duplicó y nadie avisó.',
              'Retraso importante y mala experiencia.'
            ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
          WHEN 'FOOD_QUALITY' THEN
            (ARRAY[
              'La comida llegó derramada y con mala presentación.',
              'Sabor extraño y textura mala, aunque no diría que estaba en mal estado.',
              'La pizza llegó quemada por un lado.',
              'La carne estaba muy seca y recalentada.',
              'El producto parecía de baja calidad.'
            ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
          WHEN 'ORDER_NOT_DELIVERED' THEN
            (ARRAY[
              'La app marcó entregado pero no recibí nada.',
              'No llegó el pedido y aparece como entregado.',
              'Pedido no entregado. Necesito solución.',
              'El repartidor no apareció y se cerró como entregado.',
              'No recibí el pedido. Por favor investigad.'
            ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
          WHEN 'DAMAGED_ITEMS' THEN
            (ARRAY[
              'El envase llegó roto y parte del contenido se perdió.',
              'Llegó aplastado y se derramó la bebida.',
              'Bolsa rota y comida mezclada. Necesito reembolso parcial.',
              'Los recipientes venían abiertos.',
              'Pedido dañado durante el transporte.'
            ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
          ELSE
            (ARRAY[
              'Problema con el pedido, solicito revisión.',
              'Incidencia general, por favor revisad el caso.',
              'Algo no fue como esperaba en el pedido.',
              'Necesito ayuda con una incidencia.',
              'Solicito compensación por la incidencia.'
            ])[LEAST(5, GREATEST(1, 1 + floor(ig.claim_u*5)::int))]
        END
    END AS description
  FROM incidents_gen ig
  WHERE ig.will_claim
)
INSERT INTO incidents (incident_id, order_id, user_id, incident_type, description, created_at, health_risk_flag, status, run_id, updated_at)
SELECT
  it.incident_id,
  it.order_id,
  it.user_id,
  it.incident_type,
  it.description,
  it.created_at,
  it.health_risk_flag,
  CASE
    WHEN it.health_risk_flag THEN 'ESCALATED_HEALTH_PRIORITY'
    WHEN random() < 0.72 THEN 'COMPLETED'
    WHEN random() < 0.90 THEN 'FAILED'
    ELSE 'CREATED'
  END AS status,
  CASE
    WHEN it.health_risk_flag THEN format('run_%s', it.incident_id)
    WHEN random() < 0.90 THEN format('run_%s', it.incident_id)
    ELSE NULL
  END AS run_id,
  (it.created_at + make_interval(mins => (5 + floor(random()*240))::int))::timestamp AS updated_at
FROM incidents_text it
ON CONFLICT (incident_id) DO NOTHING;

/* SCORES */
WITH
params AS (SELECT now()::timestamp AS ts_now),
scores_base AS (
  SELECT
    i.incident_id,
    i.user_id,
    i.order_id,
    i.incident_type,
    i.health_risk_flag,
    i.status,
    i.created_at,
    o.order_value,
    COALESCE(o.delivery_delay_minutes,0) AS delivery_delay_minutes,
    o.status AS order_status,
    u.fraud_flag,
    u.created_at AS user_created_at,
    u.account_status,
    r.incident_rate_30d,
    r.operational_risk_index,
    r.avg_rating,
    COALESCE(uos.total_orders, 0) AS user_total_orders,
    COALESCE(uos.lifetime_value, 0.0) AS lifetime_value,
    COALESCE(prev_claims.total_claims, 0) AS prev_claims
  FROM incidents i
  JOIN orders o ON o.order_id = i.order_id
  JOIN users u ON u.user_id = i.user_id
  JOIN restaurants r ON r.restaurant_id = o.restaurant_id
  LEFT JOIN (
    SELECT user_id, count(*)::int AS total_orders, round(sum(order_value)::numeric,2)::float AS lifetime_value
    FROM orders
    GROUP BY user_id
  ) uos ON uos.user_id = u.user_id
  LEFT JOIN (
    SELECT user_id, count(*)::int AS total_claims
    FROM incidents
    GROUP BY user_id
  ) prev_claims ON prev_claims.user_id = u.user_id
  WHERE i.status IN ('COMPLETED','ESCALATED_HEALTH_PRIORITY')
),
scores_calc AS (
  SELECT
    sb.*,
    LEAST(
      100,
      GREATEST(
        0,
        round(
          (
            85
            - (CASE WHEN sb.fraud_flag THEN 35 ELSE 0 END)
            - (CASE WHEN sb.account_status IN ('SUSPENDED','BANNED') THEN 20 ELSE 0 END)
            - LEAST(25, sb.prev_claims * 2.0)
            + LEAST(25, ln(1 + sb.user_total_orders)::numeric * 6.5)
            + LEAST(20, (EXTRACT(epoch FROM ((SELECT ts_now FROM params) - sb.user_created_at))/86400.0)::numeric * 0.015)
            + LEAST(15, (sb.lifetime_value/60.0)::numeric)
          )::numeric
          + ((random()-0.5) * 10.0)::numeric
        )::int
      )
    ) AS user_trust_score,
    LEAST(
      100,
      GREATEST(
        0,
        round(
          (
            62
            + (CASE WHEN sb.incident_type IN ('ORDER_NOT_DELIVERED') THEN 10 ELSE 0 END)
            + (CASE WHEN sb.incident_type IN ('MISSING_ITEMS','WRONG_ITEMS') THEN 8 ELSE 0 END)
            + (CASE WHEN sb.incident_type IN ('LATE_DELIVERY') THEN 6 ELSE 0 END)
            + (CASE WHEN sb.order_status IN ('FAILED','CANCELLED') THEN 14 ELSE 0 END)
            + LEAST(10, (sb.delivery_delay_minutes/8.0)::numeric)
            + (CASE WHEN sb.fraud_flag THEN -22 ELSE 0 END)
          )::numeric
          + ((random()-0.5) * 14.0)::numeric
        )::int
      )
    ) AS claim_confidence_score,
    LEAST(
      100,
      GREATEST(
        0,
        round(
          (
            20
            + (sb.operational_risk_index * 0.9)
            + LEAST(25, (sb.incident_rate_30d * 170)::numeric)
            + (CASE WHEN sb.avg_rating > 0 THEN ( (4.8 - sb.avg_rating) * 10 ) ELSE 0 END)
            + LEAST(25, (sb.delivery_delay_minutes/6.0)::numeric)
          )::numeric
          + ((random()-0.5) * 10.0)::numeric
        )::int
      )
    ) AS operational_risk_score
  FROM scores_base sb
),
scores_final AS (
  SELECT
    sc.*,
    LEAST(
      100,
      GREATEST(
        0,
        round(
          (0.4*sc.claim_confidence_score + 0.3*sc.user_trust_score + 0.3*sc.operational_risk_score)::numeric
          + (CASE WHEN sc.lifetime_value >= 600 THEN 4 ELSE 0 END)
          + (CASE WHEN sc.fraud_flag THEN -8 ELSE 0 END)
        )::int
      )
    ) AS final_trust_score
  FROM scores_calc sc
),
decision_calc AS (
  SELECT
    sf.*,
    CASE
      WHEN sf.health_risk_flag THEN NULL
      WHEN sf.status <> 'COMPLETED' THEN NULL
      WHEN sf.final_trust_score >= 80 THEN 'total_refund'
      WHEN sf.final_trust_score BETWEEN 60 AND 79 THEN 'partial_refund'
      WHEN sf.final_trust_score BETWEEN 40 AND 59 THEN 'escalate'
      ELSE 'manual_review'
    END AS decision_type,
    CASE
      WHEN sf.health_risk_flag THEN NULL::float
      WHEN sf.status <> 'COMPLETED' THEN NULL::float
      WHEN sf.final_trust_score >= 80 THEN round(sf.order_value::numeric, 2)::float
      WHEN sf.final_trust_score BETWEEN 60 AND 79 THEN
        round(
          (sf.order_value * (0.25 + ((sf.final_trust_score - 60) / 19.0) * 0.45))::numeric,
          2
        )::float
      WHEN sf.final_trust_score BETWEEN 40 AND 59 THEN 0.0::float
      ELSE 0.0::float
    END AS refund_amount,
    CASE
      WHEN sf.health_risk_flag THEN NULL
      WHEN sf.status <> 'COMPLETED' THEN NULL
      ELSE 'EUR'
    END AS currency,
    CASE
      WHEN sf.health_risk_flag THEN NULL
      WHEN sf.status <> 'COMPLETED' THEN NULL
      WHEN sf.final_trust_score >= 80 THEN 'Alta credibilidad, buen historial de usuario y señales operativas consistentes.'
      WHEN sf.final_trust_score BETWEEN 60 AND 79 THEN 'Caso probable con algunos factores de riesgo. Se propone reembolso parcial según política.'
      WHEN sf.final_trust_score BETWEEN 40 AND 59 THEN 'Caso ambiguo: se recomienda escalado para revisión humana.'
      ELSE 'Baja credibilidad o patrones anómalos: revisión manual/fraude.'
    END AS justification
  FROM scores_final sf
)
INSERT INTO incident_scores (
  incident_id,
  user_trust_score,
  claim_confidence_score,
  operational_risk_score,
  final_trust_score,
  model_version,
  policy_version,
  decision_type,
  refund_amount,
  currency,
  justification,
  created_at
)
SELECT
  dc.incident_id,
  dc.user_trust_score,
  dc.claim_confidence_score,
  dc.operational_risk_score,
  dc.final_trust_score,
  '2026-04-09.synthetic.v1'::text,
  'v1'::text,
  dc.decision_type,
  dc.refund_amount,
  dc.currency,
  dc.justification,
  (dc.created_at + make_interval(mins => (2 + floor(random()*120))::int))::timestamp
FROM decision_calc dc
ON CONFLICT (incident_id) DO UPDATE SET
  user_trust_score = EXCLUDED.user_trust_score,
  claim_confidence_score = EXCLUDED.claim_confidence_score,
  operational_risk_score = EXCLUDED.operational_risk_score,
  final_trust_score = EXCLUDED.final_trust_score,
  model_version = EXCLUDED.model_version,
  policy_version = EXCLUDED.policy_version,
  decision_type = EXCLUDED.decision_type,
  refund_amount = EXCLUDED.refund_amount,
  currency = EXCLUDED.currency,
  justification = EXCLUDED.justification,
  created_at = EXCLUDED.created_at;

/* AUDIT LOGS */
WITH
audit_rows AS (
  SELECT
    i.incident_id,
    i.user_id,
    i.order_id,
    i.health_risk_flag,
    i.incident_type,
    o.order_value,
    COALESCE(o.delivery_delay_minutes,0) AS delivery_delay_minutes,
    o.status AS order_status,
    s.user_trust_score,
    s.claim_confidence_score,
    s.operational_risk_score,
    s.final_trust_score,
    s.decision_type,
    s.refund_amount,
    s.currency,
    s.justification,
    i.created_at
  FROM incidents i
  JOIN orders o ON o.order_id = i.order_id
  LEFT JOIN incident_scores s ON s.incident_id = i.incident_id
  WHERE i.status IN ('COMPLETED','ESCALATED_HEALTH_PRIORITY')
),
audit_expanded AS (
  SELECT
    ar.incident_id,
    x.agent_name,
    x.input_payload,
    x.output_payload,
    x.ts
  FROM audit_rows ar
  CROSS JOIN LATERAL (
    VALUES
      (
        'claim_analysis'::text,
        json_build_object(
          'incident_id', ar.incident_id,
          'order_id', ar.order_id,
          'user_id', ar.user_id,
          'incident_type', ar.incident_type,
          'order_value', ar.order_value,
          'delivery_delay_minutes', ar.delivery_delay_minutes,
          'order_status', ar.order_status
        )::text,
        json_build_object(
          'health_risk_flag', ar.health_risk_flag,
          'claim_confidence_score', ar.claim_confidence_score
        )::text,
        (ar.created_at + interval '1 minute')
      ),
      (
        'user_trust'::text,
        json_build_object(
          'user_id', ar.user_id,
          'incident_id', ar.incident_id
        )::text,
        json_build_object(
          'user_trust_score', ar.user_trust_score
        )::text,
        (ar.created_at + interval '2 minutes')
      ),
      (
        'context_risk'::text,
        json_build_object(
          'incident_id', ar.incident_id,
          'order_id', ar.order_id
        )::text,
        json_build_object(
          'operational_risk_score', ar.operational_risk_score
        )::text,
        (ar.created_at + interval '3 minutes')
      ),
      (
        'resolution'::text,
        json_build_object(
          'incident_id', ar.incident_id,
          'policy_version', 'v1',
          'model_version', '2026-04-09.synthetic.v1'
        )::text,
        json_build_object(
          'final_trust_score', ar.final_trust_score,
          'decision_type', ar.decision_type,
          'refund_amount', ar.refund_amount,
          'currency', ar.currency,
          'justification', ar.justification
        )::text,
        (ar.created_at + interval '4 minutes')
      )
  ) AS x(agent_name, input_payload, output_payload, ts)
  WHERE NOT (ar.health_risk_flag AND x.agent_name = 'resolution')
)
INSERT INTO audit_logs (incident_id, agent_name, input_payload, output_payload, timestamp)
SELECT
  ae.incident_id,
  ae.agent_name,
  ae.input_payload,
  ae.output_payload,
  ae.ts
FROM audit_expanded ae;

/* UPDATE USER AGGREGATES */
WITH
user_order_stats AS (
  SELECT
    o.user_id,
    count(*)::int AS total_orders,
    round(sum(o.order_value)::numeric, 2)::float AS lifetime_value
  FROM orders o
  GROUP BY o.user_id
),
user_claim_stats AS (
  SELECT user_id, count(*)::int AS total_claims
  FROM incidents
  GROUP BY user_id
)
UPDATE users u
SET
  total_orders = s.total_orders,
  lifetime_value = s.lifetime_value,
  total_claims = COALESCE(c.total_claims, 0),
  trust_score_current = LEAST(
    100,
    GREATEST(
      0,
      round(
        (
          84
          - (CASE WHEN u.fraud_flag THEN 30 ELSE 0 END)
          - (CASE WHEN u.account_status IN ('SUSPENDED','BANNED') THEN 18 ELSE 0 END)
          - LEAST(30, COALESCE(c.total_claims,0) * 2.0)
          + LEAST(25, ln(1 + s.total_orders)::numeric * 7.0)
          + LEAST(18, (s.lifetime_value/55.0)::numeric)
        )::numeric
        + ((random()-0.5) * 8.0)::numeric
      )::int
    )
  )
FROM user_order_stats s
LEFT JOIN user_claim_stats c ON c.user_id = s.user_id
WHERE u.user_id = s.user_id;

COMMIT;

ANALYZE users;
ANALYZE restaurants;
ANALYZE orders;
ANALYZE incidents;
ANALYZE incident_scores;
ANALYZE audit_logs;
