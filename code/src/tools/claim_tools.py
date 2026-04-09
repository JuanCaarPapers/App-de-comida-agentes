from __future__ import annotations

import re


_HEALTH_KEYWORDS = [
    "intoxicación",
    "intoxicacion",
    "salmonela",
    "salmonella",
    "moho",
    "caducad",
    "caducado",
    "caducada",
    "gusano",
    "gusanos",
    "cristal",
    "vidrio",
    "metal",
    "alérg",
    "alerg",
    "alergia",
    "vomit",
    "diarrea",
    "hospital",
    "urgencias",
    "enfermé",
    "enferme",
    "enfermo",
    "enferma",
    "sangre",
]


def detect_health_risk(description: str) -> bool:
    text = description.lower()
    return any(k in text for k in _HEALTH_KEYWORDS)


def calculate_claim_confidence(description: str) -> int:
    """
    MVP deterministic scoring:
    - longer descriptions => slightly higher confidence
    - presence of quantifiers => higher confidence
    - presence of uncertainty => lower confidence
    """
    text = description.lower()
    score = 50

    score += min(len(text) // 50, 20)  # up to +20
    if re.search(r"\b\d+\b", text):
        score += 10
    if any(w in text for w in ["creo", "quizá", "quizas", "no estoy seguro", "no sé"]):
        score -= 15

    return max(0, min(100, score))
