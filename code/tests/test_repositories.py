from __future__ import annotations

from datetime import datetime

from src.db.repositories.audit_repo import AuditRepo
from src.db.repositories.incidents_repo import IncidentsRepo


class DummyIncident:
    def __init__(self, incident_id: str, user_id: str, created_at: datetime) -> None:
        self.incident_id = incident_id
        self.user_id = user_id
        self.created_at = created_at


class DummyIncidentScore:
    def __init__(self, incident_id: str, created_at: datetime) -> None:
        self.incident_id = incident_id
        self.created_at = created_at
        self.user_trust_score = None
        self.claim_confidence_score = None
        self.operational_risk_score = None
        self.final_trust_score = None
        self.model_version = None
        self.policy_version = None
        self.decision_type = None
        self.refund_amount = None
        self.currency = None
        self.justification = None


class DummyAuditLog:
    def __init__(self, incident_id: str, agent_name: str, input_payload: str, output_payload: str, timestamp: datetime) -> None:
        self.incident_id = incident_id
        self.agent_name = agent_name
        self.input_payload = input_payload
        self.output_payload = output_payload
        self.timestamp = timestamp


class DummyResult:
    def __init__(self, items):  # noqa: ANN001
        self._items = items

    def all(self):
        return list(self._items)


class DummyScalars:
    def __init__(self, items):  # noqa: ANN001
        self._items = items

    def all(self):
        return list(self._items)


class DummyDB:
    def __init__(self) -> None:
        self.added: list[object] = []
        self.executed: list[object] = []
        self._gets: dict[tuple[object, str], object] = {}
        self._scalars_items: list[object] = []

    def add(self, obj):  # noqa: ANN001
        self.added.append(obj)

    def get(self, model, pk):  # noqa: ANN001
        return self._gets.get((model, pk))

    def execute(self, stmt):  # noqa: ANN001
        self.executed.append(stmt)
        return None

    def scalars(self, stmt):  # noqa: ANN001
        # Repo calls .all() on this
        return DummyScalars(self._scalars_items)


def test_incidents_repo_get_incident_calls_db_get(monkeypatch) -> None:
    from src.db import models as m

    db = DummyDB()
    inc = DummyIncident("i1", "u1", datetime.utcnow())
    db._gets[(m.Incident, "i1")] = inc

    repo = IncidentsRepo(db)  # type: ignore[arg-type]
    assert repo.get_incident("i1") is inc


def test_incidents_repo_upsert_scores_creates_score_if_missing(monkeypatch) -> None:
    from src.db import models as m

    db = DummyDB()
    # no score present in db.get => should add one
    repo = IncidentsRepo(db)  # type: ignore[arg-type]
    repo.upsert_scores(incident_id="i1", user_trust_score=77, model_version="v", policy_version="p")

    # should have added an IncidentScore
    assert any(isinstance(x, m.IncidentScore) for x in db.added)
    # the object should have the fields set
    score_obj = next(x for x in db.added if isinstance(x, m.IncidentScore))
    assert score_obj.user_trust_score == 77
    assert score_obj.model_version == "v"
    assert score_obj.policy_version == "p"


def test_incidents_repo_upsert_scores_updates_existing(monkeypatch) -> None:
    from src.db import models as m

    db = DummyDB()
    score = m.IncidentScore(incident_id="i1", created_at=datetime.utcnow())
    db._gets[(m.IncidentScore, "i1")] = score

    repo = IncidentsRepo(db)  # type: ignore[arg-type]
    repo.upsert_scores(incident_id="i1", claim_confidence_score=88, refund_amount=10.0, currency="EUR")

    assert score.claim_confidence_score == 88
    assert score.refund_amount == 10.0
    assert score.currency == "EUR"


def test_incidents_repo_set_status_executes_update(monkeypatch) -> None:
    db = DummyDB()
    repo = IncidentsRepo(db)  # type: ignore[arg-type]
    repo.set_status(incident_id="i1", status="PROCESSING", run_id="run1", health_risk_flag=True)
    assert len(db.executed) == 1


def test_incidents_repo_list_user_incidents_returns_scalars(monkeypatch) -> None:
    db = DummyDB()
    repo = IncidentsRepo(db)  # type: ignore[arg-type]

    item = DummyIncident("i1", "u1", datetime.utcnow())
    db._scalars_items = [item]

    out = repo.list_user_incidents("u1", limit=1)
    assert out == [item]


def test_audit_repo_add_log_serializes_json(monkeypatch) -> None:
    from src.db import models as m

    db = DummyDB()
    repo = AuditRepo(db)  # type: ignore[arg-type]
    log = repo.add_log(incident_id="i1", agent_name="a", input_payload={"x": "á"}, output_payload={"y": 1})

    assert isinstance(log, m.AuditLog)
    assert db.added and db.added[0] is log
    assert '"x": "á"' in log.input_payload
    assert '"y": 1' in log.output_payload


def test_audit_repo_list_logs_returns_scalars(monkeypatch) -> None:
    db = DummyDB()
    repo = AuditRepo(db)  # type: ignore[arg-type]
    log = DummyAuditLog("i1", "a", "{}", "{}", datetime.utcnow())
    db._scalars_items = [log]
    out = repo.list_logs("i1")
    assert out == [log]
