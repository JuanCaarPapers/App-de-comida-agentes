from __future__ import annotations

from dataclasses import dataclass
from types import SimpleNamespace

import pytest

from src.domain.enums import IncidentStatus
from src.services.orchestrator import Orchestrator


class FakeIncidentsRepo:
    def __init__(self, db):  # noqa: ANN001
        self.db = db
        self.status_calls: list[dict] = []
        self.score_calls: list[dict] = []
        self._incident = None

    def get_incident(self, incident_id: str):  # noqa: ANN001
        return self._incident

    def set_status(self, *, incident_id: str, status: str, health_risk_flag=None):  # noqa: ANN001
        self.status_calls.append(
            {"incident_id": incident_id, "status": status, "health_risk_flag": health_risk_flag}
        )

    def upsert_scores(self, *, incident_id: str, **kwargs):  # noqa: ANN001
        data = {"incident_id": incident_id}
        data.update(kwargs)
        self.score_calls.append(data)


class FakeAuditRepo:
    def __init__(self, db):  # noqa: ANN001
        self.db = db
        self.logs: list[dict] = []

    def add_log(self, *, incident_id: str, agent_name: str, input_payload: dict, output_payload: dict) -> None:
        self.logs.append(
            {
                "incident_id": incident_id,
                "agent_name": agent_name,
                "input_payload": input_payload,
                "output_payload": output_payload,
            }
        )


class FakeDB:
    def __init__(self, order_value: float = 0.0) -> None:
        self.order_value = order_value

    def get(self, model, pk):  # noqa: ANN001
        # Only Order is used by orchestrator via db.get(Order, incident.order_id)
        return SimpleNamespace(order_value=self.order_value)


def _make_incident(*, incident_id: str = "i1", user_id: str = "u1", order_id: str = "o1", description: str = "desc"):
    return SimpleNamespace(incident_id=incident_id, user_id=user_id, order_id=order_id, description=description)


def test_orchestrator_returns_if_incident_not_found(monkeypatch: pytest.MonkeyPatch) -> None:
    orch = Orchestrator()
    fake_incidents = FakeIncidentsRepo(db=None)
    fake_audit = FakeAuditRepo(db=None)

    monkeypatch.setattr("src.services.orchestrator.IncidentsRepo", lambda db: fake_incidents)
    monkeypatch.setattr("src.services.orchestrator.AuditRepo", lambda db: fake_audit)

    fake_incidents._incident = None
    orch.run_pipeline(db=FakeDB(), incident_id="missing")

    assert fake_incidents.status_calls == []
    assert fake_audit.logs == []


@dataclass(frozen=True)
class A2Out:
    health_risk_flag: bool
    claim_confidence_score: int


@dataclass(frozen=True)
class A1Out:
    user_trust_score: int


@dataclass(frozen=True)
class A3Out:
    operational_risk_score: int


@dataclass(frozen=True)
class Decision:
    type: str
    refund_amount: float | None
    currency: str | None
    justification: str


@dataclass(frozen=True)
class A4Out:
    final_trust_score: int
    decision: Decision


def test_orchestrator_health_risk_escalates_and_stops(monkeypatch: pytest.MonkeyPatch) -> None:
    orch = Orchestrator()
    fake_incidents = FakeIncidentsRepo(db=None)
    fake_audit = FakeAuditRepo(db=None)

    monkeypatch.setattr("src.services.orchestrator.IncidentsRepo", lambda db: fake_incidents)
    monkeypatch.setattr("src.services.orchestrator.AuditRepo", lambda db: fake_audit)

    # Make agent 2 output health risk
    orch.claim_agent.run = lambda db, description: A2Out(health_risk_flag=True, claim_confidence_score=90)  # type: ignore[assignment]

    fake_incidents._incident = _make_incident(description="moho")
    orch.run_pipeline(db=FakeDB(order_value=10.0), incident_id="i1")

    statuses = [c["status"] for c in fake_incidents.status_calls]
    assert IncidentStatus.ESCALATED_HEALTH_PRIORITY.value in statuses

    # Should not reach agent 4, so no final decision upsert
    assert not any("decision_type" in s for s in fake_incidents.score_calls)


def test_orchestrator_normal_flow_completes(monkeypatch: pytest.MonkeyPatch) -> None:
    orch = Orchestrator()
    fake_incidents = FakeIncidentsRepo(db=None)
    fake_audit = FakeAuditRepo(db=None)

    monkeypatch.setattr("src.services.orchestrator.IncidentsRepo", lambda db: fake_incidents)
    monkeypatch.setattr("src.services.orchestrator.AuditRepo", lambda db: fake_audit)

    orch.claim_agent.run = lambda db, description: A2Out(health_risk_flag=False, claim_confidence_score=70)  # type: ignore[assignment]
    orch.user_trust_agent.run = lambda db, user_id: A1Out(user_trust_score=80)  # type: ignore[assignment]
    orch.context_risk_agent.run = lambda db, order_id: A3Out(operational_risk_score=60)  # type: ignore[assignment]
    orch.resolution_agent.run = (
        lambda db, claim_confidence_score, user_trust_score, operational_risk_score, order_value, currency: A4Out(
            final_trust_score=75,
            decision=Decision(
                type="partial_refund",
                refund_amount=5.0,
                currency="EUR",
                justification="ok",
            ),
        )
    )  # type: ignore[assignment]

    fake_incidents._incident = _make_incident(description="faltan 2 items")
    orch.run_pipeline(db=FakeDB(order_value=10.0), incident_id="i1")

    statuses = [c["status"] for c in fake_incidents.status_calls]
    assert statuses[-1] == IncidentStatus.COMPLETED.value

    # audit logs for each agent
    agent_names = [l["agent_name"] for l in fake_audit.logs]
    assert agent_names == ["claim_analysis", "user_trust", "context_risk", "resolution"]

    # final upsert contains decision
    assert any("decision_type" in s for s in fake_incidents.score_calls)


def test_orchestrator_sets_failed_and_logs_on_exception(monkeypatch: pytest.MonkeyPatch) -> None:
    orch = Orchestrator()
    fake_incidents = FakeIncidentsRepo(db=None)
    fake_audit = FakeAuditRepo(db=None)

    monkeypatch.setattr("src.services.orchestrator.IncidentsRepo", lambda db: fake_incidents)
    monkeypatch.setattr("src.services.orchestrator.AuditRepo", lambda db: fake_audit)

    def boom(*args, **kwargs):  # noqa: ANN001, ARG001
        raise RuntimeError("boom")

    orch.claim_agent.run = boom  # type: ignore[assignment]
    fake_incidents._incident = _make_incident()

    with pytest.raises(RuntimeError):
        orch.run_pipeline(db=FakeDB(), incident_id="i1")

    statuses = [c["status"] for c in fake_incidents.status_calls]
    assert IncidentStatus.FAILED.value in statuses

    assert fake_audit.logs[-1]["agent_name"] == "orchestrator"
    assert "boom" in str(fake_audit.logs[-1]["output_payload"])
