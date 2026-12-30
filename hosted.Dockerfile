# The hosted app's API. Separate from Dockerfile, which builds the public demo.
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /usr/local/bin/uv
# No cache: it would double the size of the image.
ENV UV_COMPILE_BYTECODE=1 UV_NO_CACHE=1 UV_PYTHON_DOWNLOADS=never

WORKDIR /app
# Dependencies first, so code changes do not reinstall them.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --group names --no-install-project

# The model that finds names is saved in the image, so the server downloads nothing when it runs.
COPY swapdown.toml ./
ENV HF_HOME=/app/models HF_HUB_DISABLE_TELEMETRY=1
RUN .venv/bin/python -c "import tomllib; from gliner import GLiNER; \
    hosted = tomllib.load(open('swapdown.toml', 'rb'))['hosted']; \
    GLiNER.from_pretrained(hosted['name_model'], revision=hosted['name_model_revision'])"

COPY src ./src
RUN uv sync --locked --no-dev --group names
# It owns none of these files, so the running app can't change its own code or model.
RUN useradd --create-home swapdown
USER swapdown

# Two threads: more than that slows the other apps on the same server, and this one too.
ENV HF_HUB_OFFLINE=1 OMP_NUM_THREADS=2
EXPOSE 8100
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s CMD ["/app/.venv/bin/python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8100/health')"]
CMD ["/app/.venv/bin/swapdown", "app", "--public-address", "https://swapdown-app.avayasharma.com", "--site-address", "https://swapdown.avayasharma.com"]
