# The page is built beforehand (npm run build in web/), so this image only needs Python.
FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 LITELLM_LOCAL_MODEL_COST_MAP=True DEMO_ROOT=/app
COPY server/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server/*.py server/recorded.json server/
COPY patches patches
COPY web/dist web/dist
COPY kiosk/dist kiosk/dist
RUN python -m compileall -q server
USER 1000:1000
WORKDIR /app/server
EXPOSE 8001
HEALTHCHECK --interval=30s --timeout=4s --start-period=40s --start-interval=2s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8001/healthz', timeout=3)"
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8001", "--no-access-log", "--no-server-header"]
