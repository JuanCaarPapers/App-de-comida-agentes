from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from src.tools.claim_tools import calculate_claim_confidence, detect_health_risk
from src.tools.resolution_tools import calculate_final_score, determine_resolution
from src.tools.risk_tools import calculate_operational_risk
from src.tools.user_tools import calculate_user_trust_score


@pytest.mark.parametrize(
    "description,expected",
    [
        ("Hay moho en la comida", True),
        ("Cristal en la bebida", True),
        ("Intoxicación por salmonela", True),
        ("El pedido llegó frío y tarde", False),
        ("Faltan 2 productos", False),
    ],
)
def test_detect_health_risk_keywords(description: str, expected: bool) -> None:
    assert detect_health_risk(description) is expected


def test_detect_health_risk_is_case_insensitive() -> None:
    assert detect_health_risk("HOSPITAL por alergia") is True


@pytest.mark.parametrize(
    "description",
    [
        "",
        "ok",
        "Faltan 2 items",
        "Creo que faltaba algo",
        "x" * 1000,
    ],
)
def test_calculate_claim_confidence_is_bounded(description: str) -> None:
    score = calculate_claim_confidence(description)
    assert 0 <= score <= 100


def test_calculate_claim_confidence_digits_increase_score() -> None:
    base = calculate_claim_confidence("Faltan items")
    with_digits = calculate_claim_confidence("Faltan 2 items")
    assert with_digits >= base


def test_calculate_claim_confidence_uncertainty_decreases_score() -> None:
    base = calculate_claim_confidence("Faltan 2 items")
    uncertain = calculate_claim_confidence("Creo que faltan 2 items, no estoy seguro")
    assert uncertain <= base


def test_calculate_user_trust_score_fraud_is_zero() -> None:
    score = calculate_user_trust_score(
        total_orders=10,
        total_claims=0,
        lifetime_value=0,
        account_created_at=datetime.utcnow() - timedelta(days=365),
        fraud_flag=True,
    )
    assert score == 0


@pytest.mark.parametrize(
    "total_orders,total_claims,lifetime_value,age_days",
    [
        (0, 0, 0.0, 0),
        (10, 1, 25.0, 30),
        (200, 0, 9999.0, 3650),
        (5, 999, 0.0, 10),  # extreme claims shouldn't break bounds
    ],
)
def test_calculate_user_trust_score_is_bounded(
    total_orders: int, total_claims: int, lifetime_value: float, age_days: int
) -> None:
    score = calculate_user_trust_score(
        total_orders=total_orders,
        total_claims=total_claims,
        lifetime_value=lifetime_value,
        account_created_at=datetime.utcnow() - timedelta(days=age_days),
        fraud_flag=False,
    )
    assert 0 <= score <= 100


@pytest.mark.parametrize(
    "incident_rate_30d,operational_risk_index",
    [
        (0.0, 0.0),
        (0.1, 10.0),
        (1.0, 50.0),
        (-1.0, -50.0),  # defensive bounds
        (999.0, 999.0),  # defensive bounds
    ],
)
def test_calculate_operational_risk_is_bounded(incident_rate_30d: float, operational_risk_index: float) -> None:
    score = calculate_operational_risk(
        incident_rate_30d=incident_rate_30d,
        operational_risk_index=operational_risk_index,
    )
    assert 0 <= score <= 100


def test_calculate_final_score_is_bounded_and_rounded() -> None:
    score = calculate_final_score(claim_confidence=99, user_trust=1, operational_risk=1)
    assert 0 <= score <= 100
    assert isinstance(score, int)


@pytest.mark.parametrize(
    "final_score,expected_type,refund_expected",
    [
        (80, "total_refund", True),
        (79, "partial_refund", True),
        (60, "partial_refund", True),
        (59, "escalate", False),
        (40, "escalate", False),
        (39, "manual_review", False),
    ],
)
def test_determine_resolution_thresholds(
    final_score: int, expected_type: str, refund_expected: bool
) -> None:
    decision = determine_resolution(final_score=final_score, order_value=20.0, currency="EUR")
    assert decision.type == expected_type
    if refund_expected:
        assert decision.refund_amount is not None
        assert decision.currency == "EUR"
    else:
        assert decision.refund_amount is None
        assert decision.currency is None
