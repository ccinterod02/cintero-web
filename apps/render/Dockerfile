FROM python:3.13-slim-trixie@sha256:8ecf205d1da0963036b80808e1d91b2a92c6eb305ecf9e663b5b4934e33d0f1f AS blender
ADD --checksum=sha256:32949925325bb85ee4273ea4c05841aa7abad81c5549c1543409f6824bc182fe \
    https://download.blender.org/release/Blender5.3/blender-5.3.1-linux-x64.tar.xz /tmp/blender.tar.xz
RUN python -m tarfile -e /tmp/blender.tar.xz /tmp \
    && mv /tmp/blender-5.3.1-linux-x64 /opt/blender \
    && rm -rf /opt/blender/5.3/datafiles/locale /opt/blender/5.3/scripts/addons_core/cycles/lib \
    && cd /opt/blender/5.3/python/lib/python3.13 \
    && rm -rf ensurepip \
    && cd site-packages \
    && rm -rf Cython* cython.py pyximport _distutils_hack distutils-precedence.pth autopep8* \
       docutils* pip pip-* pkg_resources pycodestyle* requests* setuptools* urllib3*

FROM python:3.13-slim-trixie@sha256:8ecf205d1da0963036b80808e1d91b2a92c6eb305ecf9e663b5b4934e33d0f1f AS app
COPY --from=ghcr.io/astral-sh/uv:0.13.13@sha256:b22461f453ec935bce4a4c3f81f6a0b108868936a28d19ba268187a561bb27af /uv /usr/local/bin/uv
WORKDIR /app
COPY apps/render/pyproject.toml apps/render/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project --no-build
COPY apps/render/src src

FROM python:3.13-slim-trixie@sha256:8ecf205d1da0963036b80808e1d91b2a92c6eb305ecf9e663b5b4934e33d0f1f AS runtime
RUN apt-get update && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends libegl1 libgl1 libice6 libsm6 libx11-6 \
       libxfixes3 libxi6 libxkbcommon0 libxrender1 libxxf86vm1 \
    && rm -rf /var/lib/apt/lists/* \
    && pip uninstall -y pip \
    && rm -rf /usr/local/lib/python3.13/ensurepip \
    && useradd --uid 1000 --create-home render
COPY --from=blender /opt/blender /opt/blender
COPY --from=app /app/.venv /app/.venv
COPY --from=app /app/src /app/src
ENV PATH=/app/.venv/bin:/opt/blender:$PATH PYTHONPATH=/app/src PYTHONUNBUFFERED=1
USER render

FROM runtime AS test
COPY --from=app /usr/local/bin/uv /usr/local/bin/uv
WORKDIR /tmp/render
COPY --chown=render:render apps/render ./
ENV PYTHONPATH=/tmp/render/src
RUN uv sync --frozen --no-install-project --no-build \
    && blender --version \
    && .venv/bin/ruff check . \
    && .venv/bin/ruff format --check . \
    && .venv/bin/pytest

FROM runtime
CMD ["python", "-m", "render_worker"]
