from __future__ import annotations

from dataclasses import asdict
from datetime import datetime
from typing import Optional

from sqlalchemy.orm import Session

from src.agents.claim_analysis_agent import ClaimAnalysisAgent
from src.agents.context_risk_agent import ContextRiskAgent
from src.agents.resolution_agent import ResolutionAgent
from src.agents.user_trust_agent import UserTrustAgent
from src.db.models import Order
from src.db.repositories.audit_repo import AuditRepo
from src.db.repositories.incidents_repo import IncidentsRepo
from src.domain.enums import IncidentStatus


class Orchestrator:
    def __init__(self):
        self.claim_agent = ClaimAnalysisAgent()
        self.user_trust_agent = UserTrustAgent()
        self.context_risk_agent = ContextRiskAgent()
        self.resolution_agent = ResolutionAgent()

    def run_pipeline(self, *, db: Session, incident_id: str) -> None:
        incidents = IncidentsRepo(db)
        audit = AuditRepo(db)

        incident = incidents.get_incident(incident_id)
        if incident is None:
            return

        try:
            incidents.set_status(incident_id=incident_id, status=IncidentStatus.PROCESSING_AGENT_2.value)
            a2_out = self.claim_agent.run(db=db, description=incident.description)
            audit.add_log(
                incident_id=incident_id,
                agent_name=self.claim_agent.name,
                input_payload={"description": incident.description},
                output_payload=asdict(a2_out),
            )
            incidents.upsert_scores(incident_id=incident_id, claim_confidence_score=a2_out.claim_confidence_score)
            incidents.set_status(
                incident_id=incident_id,
                status=IncidentStatus.PROCESSING_AGENT_2.value,
                health_risk_flag=a2_out.health_risk_flag,
            )

            if a2_out.health_risk_flag:
                incidents.set_status(
                    incident_id=incident_id,
                    status=IncidentStatus.ESCALATED_HEALTH_PRIORITY.value,
                    health_risk_flag=True,
                )
                return

            incidents.set_status(incident_id=incident_id, status=IncidentStatus.PROCESSING_AGENT_1.value)
            a1_out = self.user_trust_agent.run(db=db, user_id=incident.user_id)
            audit.add_log(
                incident_id=incident_id,
                agent_name=self.user_trust_agent.name,
                input_payload={"user_id": incident.user_id},
                output_payload=asdict(a1_out),
            )
            incidents.upsert_scores(incident_id=incident_id, user_trust_score=a1_out.user_trust_score)

            incidents.set_status(incident_id=incident_id, status=IncidentStatus.PROCESSING_AGENT_3.value)
            a3_out = self.context_risk_agent.run(db=db, order_id=incident.order_id)
            audit.add_log(
                incident_id=incident_id,
                agent_name=self.context_risk_agent.name,
                input_payload={"order_id": incident.order_id},
                output_payload=asdict(a3_out),
            )
            incidents.upsert_scores(incident_id=incident_id, operational_risk_score=a3_out.operational_risk_score)

            incidents.set_status(incident_id=incident_id, status=IncidentStatus.PROCESSING_AGENT_4.value)
            order: Optional[Order] = db.get(Order, incident.order_id)
            order_value = float(order.order_value) if order is not None else 0.0
            a4_out = self.resolution_agent.run(
                db=db,
                claim_confidence_score=a2_out.claim_confidence_score,
                user_trust_score=a1_out.user_trust_score,
                operational_risk_score=a3_out.operational_risk_score,
                order_value=order_value,
                currency="EUR",
            )
            audit.add_log(
                incident_id=incident_id,
                agent_name=self.resolution_agent.name,
                input_payload={
                    "claim_confidence_score": a2_out.claim_confidence_score,
                    "user_trust_score": a1_out.user_trust_score,
                    "operational_risk_score": a3_out.operational_risk_score,
                    "order_value": order_value,
                },
                output_payload={"final_trust_score": a4_out.final_trust_score, "decision": asdict(a4_out.decision)},
            )
            incidents.upsert_scores(
                incident_id=incident_id,
                final_trust_score=a4_out.final_trust_score,
                model_version="deterministic-mvp",
                policy_version="v1",
                decision_type=a4_out.decision.type,
                refund_amount=a4_out.decision.refund_amount,
                currency=a4_out.decision.currency,
                justification=a4_out.decision.justification,
            )

            incidents.set_status(incident_id=incident_id, status=IncidentStatus.COMPLETED.value)
        except Exception as e:
            incidents.set_status(incident_id=incident_id, status=IncidentStatus.FAILED.value)
            audit.add_log(
                incident_id=incident_id,
                agent_name="orchestrator",
                input_payload={"incident_id": incident_id},
                output_payload={"error": str(e), "timestamp": datetime.utcnow().isoformat()},
            )
            raise
