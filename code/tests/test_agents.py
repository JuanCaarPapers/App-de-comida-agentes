from __future__ import annotations

from datetime import datetime

from src.agents.claim_analysis_agent import ClaimAnalysisAgent
from src.agents.context_risk_agent import ContextRiskAgent
from src.agents.resolution_agent import ResolutionAgent
from src.agents.user_trust_agent import UserTrustAgent


class DummyUser:
    def __init__(
        self,
        *,
        total_orders: int | None = None,
        total_claims: int | None = None,
        lifetime_value: float | None = None,
        created_at: datetime | None = None,
        fraud_flag: bool | None = None,
    ) -> None:
        self.total_orders = total_orders
        self.total_claims = total_claims
        self.lifetime_value = lifetime_value
        self.created_at = created_at
        self.fraud_flag = fraud_flag
        self.trust_score_current = None


class DummyOrder:
    def __init__(self, *, restaurant_id: str | None = None) -> None:
        self.restaurant_id = restaurant_id


class DummyRestaurant:
    def __init__(self, *, incident_rate_30d: float = 0.0, operational_risk_index: float = 0.0) -> None:
        self.incident_rate_30d = incident_rate_30d
        self.operational_risk_index = operational_risk_index


class DummyDB:
    """DB stub with a minimal .get(model, pk) API.

    We don't rely on SQLAlchemy internals in unit tests.
    """

    def __init__(self, mapping: dict[tuple[object, str], object]) -> None:
        self._mapping = mapping

    def get(self, model: object, pk: str):  # noqa: ANN001 - mimic SQLAlchemy
        return self._mapping.get((model, pk))


def test_claim_analysis_agent_runs_and_returns_scores() -> None:
    agent = ClaimAnalysisAgent()
    res = agent.run(db=DummyDB({}), description="Hay moho y vomité")
    assert res.health_risk_flag is True
    assert 0 <= res.claim_confidence_score <= 100


def test_user_trust_agent_unknown_user_fallback_is_neutral() -> None:
    agent = UserTrustAgent()
    res = agent.run(db=DummyDB({}), user_id="u_missing")
    assert res.user_trust_score == 50


def test_user_trust_agent_persists_score_on_user() -> None:
    agent = UserTrustAgent()
    user = DummyUser(total_orders=10, total_claims=0, lifetime_value=100.0, created_at=datetime.utcnow(), fraud_flag=False)

    # Importing model classes only to be used as stable keys in DummyDB mapping
    from src.db.models import User

    db = DummyDB({(User, "u1"): user})
    res = agent.run(db=db, user_id="u1")
    assert 0 <= res.user_trust_score <= 100
    assert user.trust_score_current == res.user_trust_score


def test_context_risk_agent_handles_missing_order() -> None:
    agent = ContextRiskAgent()

    from src.db.models import Order

    db = DummyDB({})  # no order
    res = agent.run(db=db, order_id="o_missing")
    assert 0 <= res.operational_risk_score <= 100


def test_context_risk_agent_handles_missing_restaurant() -> None:
    agent = ContextRiskAgent()

    from src.db.models import Order

    order = DummyOrder(restaurant_id="r_missing")
    db = DummyDB({(Order, "o1"): order})  # restaurant not present
    res = agent.run(db=db, order_id="o1")
    assert 0 <= res.operational_risk_score <= 100


def test_context_risk_agent_uses_restaurant_features() -> None:
    agent = ContextRiskAgent()

    from src.db.models import Order, Restaurant

    order = DummyOrder(restaurant_id="r1")
    restaurant = DummyRestaurant(incident_rate_30d=0.2, operational_risk_index=10.0)
    db = DummyDB({(Order, "o1"): order, (Restaurant, "r1"): restaurant})
    res = agent.run(db=db, order_id="o1")
    assert 0 <= res.operational_risk_score <= 100
    assert res.operational_risk_score != 50  # should move given non-zero features


def test_resolution_agent_returns_decision_and_final_score() -> None:
    agent = ResolutionAgent()
    res = agent.run(
        db=DummyDB({}),
        claim_confidence_score=90,
        user_trust_score=80,
        operational_risk_score=70,
        order_value=25.0,
        currency="EUR",
    )
    assert 0 <= res.final_trust_score <= 100
    assert res.decision.type in {"total_refund", "partial_refund", "escalate", "manual_review"}
