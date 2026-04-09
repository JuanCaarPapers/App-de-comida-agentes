from src.tools.claim_tools import detect_health_risk


def test_detect_health_risk_true():
    assert detect_health_risk("Me ha dado diarrea y fui a urgencias") is True


def test_detect_health_risk_false():
    assert detect_health_risk("Faltan 2 productos del pedido") is False
