"""Aplikasi Web Penelitian & API Prediksi Kuat Tekan Beton (FastAPI)."""
from __future__ import annotations

from collections import deque
from contextlib import asynccontextmanager
import json
import logging
import math
import os
from pathlib import Path
import threading
import time
from typing import Any

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator, model_validator

from utils import FEATURES, LABELS, add_features

ROOT = Path(__file__).resolve().parent
STATIC_DIR = ROOT / "static"
DEFAULT_ARTIFACTS = ROOT / "artifacts"

DEFAULT_CURVE_AGES = (1, 3, 7, 14, 28, 56, 90)
SHAP_LABELS = {
    **LABELS,
    "w_c_ratio": "Rasio Air/Semen (W/C)",
    "w_b_ratio": "Rasio Air/Binder (W/B)",
    "log_age": "Log(Umur + 1)",
}

logger = logging.getLogger("betoniq")


def _configure_logging() -> None:
    level_name = os.getenv("BETONIQ_LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)
    if not logging.getLogger().handlers:
        logging.basicConfig(
            level=level,
            format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
        )
    logger.setLevel(level)


def _env_int(name: str, default: int, minimum: int = 0) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return max(minimum, int(raw))
    except ValueError:
        return default


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


class _SlidingWindowLimiter:
    """Rate limiter per IP berbasis sliding window 60 detik (thread-safe)."""

    def __init__(self, max_requests: int, window_seconds: float = 60.0, max_keys: int = 5000) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_keys = max_keys
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = {}

    def check(self, key: str) -> tuple[bool, int]:
        if self.max_requests <= 0:
            return True, 0
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            if len(self._buckets) > self.max_keys:
                stale = [k for k, q in self._buckets.items() if not q or q[-1] < cutoff]
                for k in stale:
                    del self._buckets[k]
                if len(self._buckets) > self.max_keys:
                    self._buckets.clear()

            bucket = self._buckets.get(key)
            if bucket is None:
                bucket = deque()
                self._buckets[key] = bucket
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                retry_after = max(1, int(math.ceil(bucket[0] + self.window_seconds - now)))
                return False, retry_after
            bucket.append(now)
            return True, 0


class ConcreteMixRow(BaseModel):
    cement: float = Field(..., description="Semen (kg/m3)")
    slag: float = Field(..., description="Blast Furnace Slag (kg/m3)")
    fly_ash: float = Field(..., description="Fly Ash (kg/m3)")
    water: float = Field(..., description="Air (kg/m3)")
    superplasticizer: float = Field(..., description="Superplasticizer (kg/m3)")
    coarse_agg: float = Field(..., description="Agregat Kasar (kg/m3)")
    fine_agg: float = Field(..., description="Agregat Halus (kg/m3)")
    age: int = Field(..., description="Umur curing beton (hari, 1-365)")

    @field_validator("*")
    @classmethod
    def check_finite(cls, v: float | int) -> float | int:
        if not math.isfinite(float(v)):
            raise ValueError("Nilai harus berupa angka hingga (bukan NaN/Inf).")
        return v

    @model_validator(mode="after")
    def check_physical_bounds(self) -> "ConcreteMixRow":
        if self.cement <= 0:
            raise ValueError("cement harus lebih besar dari 0 kg/m³.")
        if self.water <= 0:
            raise ValueError("water harus lebih besar dari 0 kg/m³.")
        for key in ("slag", "fly_ash", "superplasticizer", "coarse_agg", "fine_agg"):
            if getattr(self, key) < 0:
                raise ValueError(f"{key} tidak boleh bernilai negatif.")
        if self.age < 1 or self.age > 365:
            raise ValueError("age harus bilangan bulat antara 1 hingga 365 hari.")
        return self


class PredictBatchRequest(BaseModel):
    rows: list[ConcreteMixRow] = Field(..., min_length=1, max_length=500)


class AnalyzeMixRequest(BaseModel):
    row: ConcreteMixRow
    target_mpa: float | None = Field(default=None, ge=1.0, le=150.0, description="Target kuat tekan rencana (MPa)")
    curve_ages: list[int] | None = Field(default=None, max_length=15, description="Daftar umur kurva (hari)")

    @field_validator("target_mpa")
    @classmethod
    def check_target_finite(cls, v: float | None) -> float | None:
        if v is not None and not math.isfinite(float(v)):
            raise ValueError("target_mpa harus berupa angka hingga.")
        return v

    @field_validator("curve_ages")
    @classmethod
    def check_curve_ages(cls, ages: list[int] | None) -> list[int] | None:
        if ages is None:
            return None
        for age in ages:
            if age < 1 or age > 365:
                raise ValueError("Setiap umur pada curve_ages harus antara 1 hingga 365 hari.")
        return ages


def _check_domain_warnings(row: dict[str, Any], ranges: dict[str, list[float]]) -> list[str]:
    warnings: list[str] = []
    for feat in FEATURES:
        bounds = ranges.get(feat)
        if bounds and len(bounds) >= 2:
            lo, hi = float(bounds[0]), float(bounds[1])
            val = float(row[feat])
            if val < lo or val > hi:
                label = LABELS.get(feat, feat)
                warnings.append(
                    f"{label} ({val:g}) di luar rentang data latih [{lo:g}, {hi:g}]."
                )
    binder = float(row["cement"]) + float(row["slag"]) + float(row["fly_ash"])
    wb = float(row["water"]) / max(binder, 1e-6)
    if wb < 0.22 or wb > 0.90:
        warnings.append(
            f"Rasio air/binder (W/B = {wb:.3f}) berada pada zona ekstrem di luar distribusi umum data latih."
        )
    return warnings


def _run_model_predict(model: Any, df_in: pd.DataFrame) -> Any:
    try:
        return model.predict(df_in)
    except AttributeError as exc:
        # CatBoost versi lama dapat tidak menyediakan __sklearn_tags__ yang
        # diwajibkan oleh sklearn versi baru pada Pipeline.predict().
        # Bypass hanya validasi tag Pipeline; transformasi fitur dan model
        # CatBoost terlatih yang sama tetap digunakan untuk inferensi.
        steps = getattr(model, "steps", [])
        if "__sklearn_tags__" not in str(exc) or [name for name, _ in steps] != ["features", "model"]:
            raise
        return steps[-1][1].predict(steps[0][1].transform(df_in))


def _compute_local_shap(model: Any, df_row: pd.DataFrame) -> dict[str, Any]:
    steps = getattr(model, "steps", [])
    estimator = steps[-1][1] if steps else model
    if estimator.__class__.__name__ != "CatBoostRegressor":
        return {
            "available": False,
            "method": "unavailable",
            "base_value": None,
            "contributions": [],
            "note": "SHAP lokal instan tersedia untuk model CatBoostRegressor.",
        }
    try:
        from catboost import Pool

        transformed = add_features(df_row)
        shap_all = estimator.get_feature_importance(Pool(transformed), type="ShapValues")[0]
        contribs = shap_all[:-1]
        base_value = float(shap_all[-1])
        items = [
            {
                "feature": str(col),
                "label": SHAP_LABELS.get(str(col), str(col)),
                "value": float(transformed.iloc[0][col]),
                "shap_value": float(sv),
            }
            for col, sv in zip(transformed.columns, contribs)
        ]
        items.sort(key=lambda item: abs(item["shap_value"]), reverse=True)
        return {
            "available": True,
            "method": "CatBoost native Tree SHAP",
            "base_value": base_value,
            "contributions": items,
            "note": "Atribusi aditif per fitur terhadap baseline model (base + jumlah SHAP = prediksi).",
        }
    except Exception as exc:  # pragma: no cover - defensive fallback
        logger.warning("Local SHAP calculation skipped: %s", exc)
        return {
            "available": False,
            "method": "error",
            "base_value": None,
            "contributions": [],
            "note": "Penjelasan SHAP lokal sementara tidak tersedia.",
        }


def _compute_mix_diagnostics(row_dict: dict[str, Any]) -> dict[str, Any]:
    cement = float(row_dict["cement"])
    slag = float(row_dict["slag"])
    fly_ash = float(row_dict["fly_ash"])
    water = float(row_dict["water"])
    sp = float(row_dict["superplasticizer"])
    coarse = float(row_dict["coarse_agg"])
    fine = float(row_dict["fine_agg"])

    binder = cement + slag + fly_ash
    total_agg = coarse + fine
    total_mass = binder + water + sp + total_agg
    scm_pct = ((slag + fly_ash) / binder * 100.0) if binder > 0 else 0.0
    fine_pct = (fine / total_agg * 100.0) if total_agg > 0 else 0.0

    if total_mass < 2150.0:
        density_status = "low"
        density_note = (
            f"Massa total {total_mass:.0f} kg/m³ berada di bawah rentang beton normal (2.150–2.550 kg/m³); "
            "periksa kembali takaran agregat atau volume 1 m³."
        )
    elif total_mass > 2550.0:
        density_status = "high"
        density_note = (
            f"Massa total {total_mass:.0f} kg/m³ berada di atas rentang beton normal (2.150–2.550 kg/m³); "
            "cek potensi kelebihan agregat/pengikat per m³."
        )
    else:
        density_status = "normal"
        density_note = f"Massa total {total_mass:.0f} kg/m³ sesuai rentang kepadatan beton normal (2.150–2.550 kg/m³)."

    return {
        "total_mass_kg_m3": round(total_mass, 2),
        "binder_kg_m3": round(binder, 2),
        "scm_ratio_pct": round(scm_pct, 2),
        "fine_agg_ratio_pct": round(fine_pct, 2),
        "density_status": density_status,
        "density_note": density_note,
    }


def _compute_quality_check(point: float, lower: float, target_mpa: float | None) -> dict[str, Any]:
    # Acuan praktis SNI/PBI empiris: f'c ≈ 0.83 * f_ck (kubus kg/cm2 / 10) => K ≈ f'c / 0.083
    k_equiv = point / 0.083
    k_rounded = int(round(k_equiv / 5.0) * 5)
    target_status: str | None = None
    margin_point: float | None = None
    margin_lower: float | None = None
    status_label = ""
    if target_mpa is not None:
        margin_point = round(point - target_mpa, 2)
        margin_lower = round(lower - target_mpa, 2)
        if lower >= target_mpa:
            target_status = "pass_conformal"
            status_label = f"Memenuhi target ({target_mpa:g} MPa) hingga batas bawah aman konformal 90%."
        elif point >= target_mpa:
            target_status = "pass_mean"
            status_label = (
                f"Estimasi titik memenuhi target ({target_mpa:g} MPa), "
                "namun batas bawah konformal 90% masih di bawah target."
            )
        else:
            target_status = "below_target"
            status_label = f"Estimasi kuat tekan masih di bawah target ({target_mpa:g} MPa)."

    return {
        "estimated_fc_mpa": round(point, 2),
        "estimated_k_equiv": round(k_equiv, 1),
        "estimated_k_label": f"≈ K-{k_rounded}",
        "target_mpa": target_mpa,
        "target_status": target_status,
        "target_status_label": status_label,
        "target_margin_point_mpa": margin_point,
        "target_margin_lower_mpa": margin_lower,
        "conversion_note": "Konversi pendekatan silinder ke mutu kubus (K ≈ fc' / 0,083 sesuai acuan praktis SNI/PBI).",
    }


def create_app(artifact_dir: Path | None = None) -> FastAPI:
    _configure_logging()
    env_art = os.getenv("BETONIQ_ARTIFACT_DIR")
    art_root = Path(artifact_dir) if artifact_dir is not None else (Path(env_art) if env_art else DEFAULT_ARTIFACTS)

    rate_limit_rpm = _env_int("BETONIQ_RATE_LIMIT_RPM", 120, minimum=0)
    max_body_bytes = _env_int("BETONIQ_MAX_BODY_BYTES", 2_097_152, minimum=1024)
    trust_proxy = _env_bool("BETONIQ_TRUST_PROXY", True)
    cors_raw = os.getenv("BETONIQ_CORS_ORIGINS", "")
    cors_origins = [o.strip() for o in cors_raw.split(",") if o.strip()]

    limiter = _SlidingWindowLimiter(max_requests=rate_limit_rpm, window_seconds=60.0)
    cache_lock = threading.Lock()

    def _get_bundle(app_instance: FastAPI) -> dict[str, Any]:
        cached = getattr(app_instance.state, "bundle", None)
        if cached is not None:
            return cached
        with cache_lock:
            cached = getattr(app_instance.state, "bundle", None)
            if cached is not None:
                return cached
            bundle_path = art_root / "models" / "bundle.joblib"
            if not bundle_path.exists():
                raise HTTPException(
                    status_code=503,
                    detail="Artefak model belum tersedia. Jalankan experiment.py terlebih dahulu.",
                )
            t0 = time.perf_counter()
            # Safe local model artifact generated exclusively by experiment.py in this repository.
            loaded = joblib.load(bundle_path)
            app_instance.state.bundle = loaded
            logger.info("Loaded model bundle (%s) in %.1f ms", loaded.get("winner"), (time.perf_counter() - t0) * 1000)
            return loaded

    def _get_report(app_instance: FastAPI) -> dict[str, Any]:
        cached = getattr(app_instance.state, "report", None)
        if cached is not None:
            return cached
        with cache_lock:
            cached = getattr(app_instance.state, "report", None)
            if cached is not None:
                return cached
            report_path = art_root / "results" / "report.json"
            if not report_path.exists():
                raise HTTPException(
                    status_code=503,
                    detail="Laporan eksperimen belum tersedia. Jalankan experiment.py terlebih dahulu.",
                )
            loaded = json.loads(report_path.read_text(encoding="utf-8"))
            app_instance.state.report = loaded
            logger.info("Loaded experiment report (run_id=%s)", loaded.get("run_id"))
            return loaded

    @asynccontextmanager
    async def lifespan(app_instance: FastAPI):
        app_instance.state.started_at = time.monotonic()
        app_instance.state.bundle = None
        app_instance.state.report = None
        try:
            _get_bundle(app_instance)
            _get_report(app_instance)
        except HTTPException as exc:
            logger.warning("Startup preload deferred: %s", exc.detail)
        yield

    application = FastAPI(
        title="Laboratorium Prediksi Kuat Tekan Beton",
        description=(
            "Antarmuka penelitian & API evaluasi bebas kebocoran data: "
            "studi duplikat, seleksi model pohon boosting, dan analisis galat per kelompok umur."
        ),
        version="2.1.0",
        lifespan=lifespan,
    )
    application.state.started_at = time.monotonic()
    application.state.bundle = None
    application.state.report = None

    application.add_middleware(GZipMiddleware, minimum_size=500)
    if cors_origins:
        application.add_middleware(
            CORSMiddleware,
            allow_origins=cors_origins,
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type"],
        )

    def _client_ip(request: Request) -> str:
        if trust_proxy:
            xff = request.headers.get("x-forwarded-for")
            if xff:
                first = xff.split(",")[0].strip()
                if first:
                    return first
        return request.client.host if request.client else "unknown"

    @application.middleware("http")
    async def security_and_limits_middleware(request: Request, call_next):
        if request.method in {"POST", "PUT", "PATCH"}:
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > max_body_bytes:
                        return JSONResponse(
                            status_code=413,
                            content={"detail": "Ukuran payload terlalu besar untuk diproses server."},
                        )
                except ValueError:
                    return JSONResponse(status_code=400, content={"detail": "Header Content-Length tidak valid."})

        if request.method == "POST" and request.url.path in {"/api/predict", "/api/analyze"}:
            allowed, retry_after = limiter.check(_client_ip(request))
            if not allowed:
                return JSONResponse(
                    status_code=429,
                    headers={"Retry-After": str(retry_after)},
                    content={
                        "detail": f"Terlalu banyak permintaan prediksi. Coba lagi dalam {retry_after} detik."
                    },
                )

        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")

        path = request.url.path
        if path.startswith("/fonts/") or path == "/favicon.svg":
            response.headers.setdefault("Cache-Control", "public, max-age=86400")
        elif path in {"/style.css", "/app.js"}:
            response.headers.setdefault("Cache-Control", "public, max-age=300")
        elif path == "/":
            response.headers.setdefault("Cache-Control", "no-cache")
        return response

    if STATIC_DIR.exists():
        application.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

    @application.get("/", include_in_schema=False)
    def serve_index() -> FileResponse:
        return FileResponse(STATIC_DIR / "index.html", media_type="text/html")

    @application.get("/style.css", include_in_schema=False)
    def serve_css() -> FileResponse:
        return FileResponse(STATIC_DIR / "style.css", media_type="text/css")

    @application.get("/app.js", include_in_schema=False)
    def serve_js() -> FileResponse:
        return FileResponse(STATIC_DIR / "app.js", media_type="application/javascript")

    @application.get("/favicon.svg", include_in_schema=False)
    def serve_favicon() -> FileResponse:
        icon_path = STATIC_DIR / "favicon.svg"
        if not icon_path.is_file():
            raise HTTPException(status_code=404, detail="Favicon tidak ditemukan.")
        return FileResponse(icon_path, media_type="image/svg+xml")

    @application.get("/fonts/{font_name}", include_in_schema=False)
    def serve_font(font_name: str) -> FileResponse:
        safe_name = Path(font_name).name
        font_path = STATIC_DIR / "fonts" / safe_name
        if safe_name != font_name or not font_path.is_file():
            raise HTTPException(status_code=404, detail="Berkas font tidak ditemukan.")
        return FileResponse(font_path, media_type="font/ttf")

    @application.get("/api/health")
    @application.get("/healthz", include_in_schema=False)
    def api_health() -> dict[str, Any]:
        bundle = _get_bundle(application)
        report = _get_report(application)
        return {
            "status": "ok",
            "model": bundle.get("winner", report.get("winner")),
            "run_id": report.get("run_id"),
            "training_only": bool(bundle.get("training_only", False)),
            "cached": True,
            "uptime_seconds": round(max(0.0, time.monotonic() - application.state.started_at), 1),
        }

    @application.get("/api/report")
    def api_report() -> dict[str, Any]:
        return _get_report(application)

    def _format_prediction(
        row_dict: dict[str, Any], pred_val: float, q: float, ranges: dict[str, list[float]]
    ) -> dict[str, Any]:
        point = float(pred_val)
        lower = max(0.0, point - q)
        upper = point + q
        binder = float(row_dict["cement"]) + float(row_dict["slag"]) + float(row_dict["fly_ash"])
        wb_ratio = float(row_dict["water"]) / max(binder, 1e-6)
        wc_ratio = float(row_dict["water"]) / max(float(row_dict["cement"]), 1e-6)
        warnings = _check_domain_warnings(row_dict, ranges)
        return {
            "prediction": point,
            "lower": lower,
            "upper": upper,
            "water_binder_ratio": wb_ratio,
            "water_cement_ratio": wc_ratio,
            "out_of_domain": len(warnings) > 0,
            "warnings": warnings,
        }

    @application.post("/api/predict")
    def api_predict(payload: PredictBatchRequest) -> dict[str, Any]:
        bundle = _get_bundle(application)
        model = bundle["model"]
        q = float(bundle.get("q", 0.0))
        ranges = bundle.get("ranges", {})
        winner = str(bundle.get("winner", "Model"))

        records = [item.model_dump() for item in payload.rows]
        df_in = pd.DataFrame(records)[FEATURES]
        preds = _run_model_predict(model, df_in)
        results = [_format_prediction(row_dict, float(pred_val), q, ranges) for row_dict, pred_val in zip(records, preds)]

        return {
            "model": winner,
            "conformal_level": float(bundle.get("level", 0.9)),
            "conformal_q": q,
            "predictions": results,
        }

    @application.post("/api/analyze")
    def api_analyze(payload: AnalyzeMixRequest) -> dict[str, Any]:
        bundle = _get_bundle(application)
        model = bundle["model"]
        q = float(bundle.get("q", 0.0))
        ranges = bundle.get("ranges", {})
        winner = str(bundle.get("winner", "Model"))

        row_dict = payload.row.model_dump()
        base_ages = payload.curve_ages if payload.curve_ages else list(DEFAULT_CURVE_AGES)
        ages_sorted = sorted({int(a) for a in base_ages} | {int(row_dict["age"])})

        batch_records = [row_dict] + [{**row_dict, "age": a} for a in ages_sorted]
        df_batch = pd.DataFrame(batch_records)[FEATURES]
        preds = _run_model_predict(model, df_batch)

        point = float(preds[0])
        main_pred = _format_prediction(row_dict, point, q, ranges)
        curve = [
            {
                "age": age_val,
                "prediction": float(val),
                "lower": max(0.0, float(val) - q),
                "upper": float(val) + q,
            }
            for age_val, val in zip(ages_sorted, preds[1:])
        ]

        local_shap = _compute_local_shap(model, df_batch.iloc[[0]])
        mix_diagnostics = _compute_mix_diagnostics(row_dict)
        quality_check = _compute_quality_check(point, main_pred["lower"], payload.target_mpa)

        return {
            "model": winner,
            "conformal_level": float(bundle.get("level", 0.9)),
            "conformal_q": q,
            "prediction": main_pred,
            "curve": curve,
            "local_shap": local_shap,
            "mix_diagnostics": mix_diagnostics,
            "quality_check": quality_check,
        }

    @application.get("/api/download/{filename}")
    def api_download(filename: str) -> FileResponse:
        safe_name = Path(filename).name
        results_dir = (art_root / "results").resolve()
        target = (results_dir / safe_name).resolve()
        if (
            safe_name != filename
            or target.parent != results_dir
            or target.suffix.lower() != ".csv"
            or not target.is_file()
        ):
            raise HTTPException(status_code=404, detail="Berkas CSV tidak ditemukan.")
        return FileResponse(
            target,
            media_type="text/csv",
            filename=safe_name,
        )

    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn

    # Lokal: hanya dapat diakses dari komputer sendiri (127.0.0.1).
    # Docker/Render: Dockerfile mengatur HOST=0.0.0.0 agar dapat dijangkau dari luar kontainer.
    host = os.getenv("HOST", "127.0.0.1").strip() or "127.0.0.1"
    port = _env_int("PORT", 7860, minimum=1)
    logger.info("BETONIQ berjalan di http://%s:%s", host, port)
    uvicorn.run("app:app", host=host, port=port, reload=False, proxy_headers=True)
