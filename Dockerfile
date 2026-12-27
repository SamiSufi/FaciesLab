FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 FACIES_MODEL_DIR=/app/artifacts/full
WORKDIR /app
RUN useradd -m -u 1000 user
COPY requirements.txt requirements-app.txt ./
RUN pip install --no-cache-dir -r requirements-app.txt
COPY --chown=user:user . .
RUN chown user:user /app
USER user
# A release bundle includes verified artifacts/full; source-only builds train if absent.
RUN python -m workbench.prepare
EXPOSE 7860
CMD ["uvicorn","workbench.api:app","--host","0.0.0.0","--port","7860"]
