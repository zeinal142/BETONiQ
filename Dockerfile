FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=7860 \
    BETONIQ_LOG_LEVEL=INFO \
    BETONIQ_RATE_LIMIT_RPM=120 \
    BETONIQ_MAX_BODY_BYTES=2097152 \
    BETONIQ_CORS_ORIGINS=*

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -m -u 1000 user

USER user
WORKDIR /home/user/app
ENV HOME=/home/user \
    PATH="/home/user/.local/bin:${PATH}"

COPY --chown=user:user requirements-prod.txt ./
RUN pip install --user --no-cache-dir -r requirements-prod.txt

COPY --chown=user:user app.py utils.py ./
COPY --chown=user:user static ./static
COPY --chown=user:user artifacts/models ./artifacts/models
COPY --chown=user:user artifacts/results ./artifacts/results

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"7860\")}/healthz', timeout=3)" || exit 1

CMD ["python", "app.py"]
