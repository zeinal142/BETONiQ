from __future__ import annotations

from fastapi.testclient import TestClient

import app as web_app


client = TestClient(web_app.app)


def test_index_and_static_assets_served() -> None:
    res = client.get("/")
    assert res.status_code == 200
    assert "Prediksi Kuat Tekan Beton" in res.text

    css = client.get("/style.css")
    assert css.status_code == 200
    assert "--navy" in css.text

    js = client.get("/app.js")
    assert js.status_code == 200
    assert "BetonLab" in js.text


def test_health_and_report_endpoints() -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    h_data = health.json()
    assert h_data["status"] == "ok"
    assert h_data["model"] == "CatBoost"

    report = client.get("/api/report")
    assert report.status_code == 200
    r_data = report.json()
    assert r_data["winner"] == "CatBoost"
    assert r_data["audit"]["n_total"] == 1030
    assert r_data["audit"]["n_exact_duplicates"] == 25
    assert r_data["audit"]["n_unique_exact"] == 1005
    assert r_data["audit"]["n_unique_features"] == 996
    assert len(r_data["references"]) >= 7


def test_predict_valid_batch_and_single_row() -> None:
    payload = {
        "rows": [
            {
                "cement": 350.0,
                "slag": 100.0,
                "fly_ash": 0.0,
                "water": 180.0,
                "superplasticizer": 6.0,
                "coarse_agg": 970.0,
                "fine_agg": 770.0,
                "age": 28,
            },
            {
                "cement": 250.0,
                "slag": 0.0,
                "fly_ash": 80.0,
                "water": 175.0,
                "superplasticizer": 4.5,
                "coarse_agg": 1000.0,
                "fine_agg": 780.0,
                "age": 7,
            },
        ]
    }
    res = client.post("/api/predict", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["model"] == "CatBoost"
    assert len(body["predictions"]) == 2
    first = body["predictions"][0]
    assert first["lower"] < first["prediction"] < first["upper"]
    assert 20.0 <= first["prediction"] <= 80.0
    assert abs(first["water_binder_ratio"] - (180.0 / 450.0)) < 1e-6
    assert first["out_of_domain"] is False
    assert first["warnings"] == []


def test_predict_detects_out_of_domain_warnings() -> None:
    payload = {
        "rows": [
            {
                "cement": 620.0,
                "slag": 0.0,
                "fly_ash": 0.0,
                "water": 110.0,
                "superplasticizer": 40.0,
                "coarse_agg": 750.0,
                "fine_agg": 550.0,
                "age": 28,
            }
        ]
    }
    res = client.post("/api/predict", json=payload)
    assert res.status_code == 200
    item = res.json()["predictions"][0]
    assert item["out_of_domain"] is True
    assert len(item["warnings"]) >= 1


def test_predict_rejects_invalid_physical_inputs() -> None:
    bad_cement = {
        "rows": [
            {
                "cement": 0.0,
                "slag": 50.0,
                "fly_ash": 0.0,
                "water": 180.0,
                "superplasticizer": 5.0,
                "coarse_agg": 970.0,
                "fine_agg": 770.0,
                "age": 28,
            }
        ]
    }
    assert client.post("/api/predict", json=bad_cement).status_code == 422

    bad_age = {
        "rows": [
            {
                "cement": 300.0,
                "slag": 0.0,
                "fly_ash": 0.0,
                "water": 180.0,
                "superplasticizer": 5.0,
                "coarse_agg": 970.0,
                "fine_agg": 770.0,
                "age": 500,
            }
        ]
    }
    assert client.post("/api/predict", json=bad_age).status_code == 422


def test_download_results_csv_and_block_traversal() -> None:
    ok = client.get("/api/download/model_comparison.csv")
    assert ok.status_code == 200
    assert "CatBoost" in ok.text

    bad = client.get("/api/download/../../app.py")
    assert bad.status_code == 404


def test_analyze_returns_curve_local_shap_diagnostics_and_quality_check() -> None:
    payload = {
        "row": {
            "cement": 350.0,
            "slag": 100.0,
            "fly_ash": 0.0,
            "water": 180.0,
            "superplasticizer": 6.0,
            "coarse_agg": 970.0,
            "fine_agg": 770.0,
            "age": 28,
        },
        "target_mpa": 25.0,
    }
    res = client.post("/api/analyze", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["model"] == "CatBoost"
    assert len(body["curve"]) == 7
    ages = [pt["age"] for pt in body["curve"]]
    assert ages == [1, 3, 7, 14, 28, 56, 90]
    for pt in body["curve"]:
        assert pt["lower"] <= pt["prediction"] <= pt["upper"]

    shap = body["local_shap"]
    assert shap["available"] is True
    assert len(shap["contributions"]) >= 8
    total_shap = shap["base_value"] + sum(c["shap_value"] for c in shap["contributions"])
    assert abs(total_shap - body["prediction"]["prediction"]) < 1e-4

    diag = body["mix_diagnostics"]
    assert diag["total_mass_kg_m3"] == 2376.0
    assert diag["density_status"] == "normal"

    qc = body["quality_check"]
    assert qc["target_mpa"] == 25.0
    assert qc["target_status"] == "pass_conformal"
    assert qc["estimated_k_label"].startswith("≈ K-")


def test_production_hardening_headers_favicon_healthz_and_rate_limit(monkeypatch) -> None:
    fav = client.get("/favicon.svg")
    assert fav.status_code == 200
    assert "svg" in fav.headers["content-type"]

    hz = client.get("/healthz")
    assert hz.status_code == 200
    assert hz.json()["cached"] is True
    # HF Spaces iframe embedding requires omitting X-Frame-Options DENY/SAMEORIGIN
    assert "x-frame-options" not in {k.lower() for k in hz.headers.keys()}
    assert hz.headers.get("x-content-type-options") == "nosniff"

    monkeypatch.setenv("BETONIQ_RATE_LIMIT_RPM", "2")
    monkeypatch.setenv("BETONIQ_MAX_BODY_BYTES", "2000")
    limited_app = web_app.create_app()
    limited_client = TestClient(limited_app)
    row_payload = {
        "rows": [
            {
                "cement": 350.0,
                "slag": 100.0,
                "fly_ash": 0.0,
                "water": 180.0,
                "superplasticizer": 6.0,
                "coarse_agg": 970.0,
                "fine_agg": 770.0,
                "age": 28,
            }
        ]
    }
    assert limited_client.post("/api/predict", json=row_payload).status_code == 200
    assert limited_client.post("/api/predict", json=row_payload).status_code == 200
    throttled = limited_client.post("/api/predict", json=row_payload)
    assert throttled.status_code == 429
    assert "Retry-After" in throttled.headers

    too_big = limited_client.post("/api/predict", content=b"x" * 2500, headers={"Content-Type": "application/json"})
    assert too_big.status_code == 413
