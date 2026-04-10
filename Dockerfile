FROM python:3.12-slim

WORKDIR /app

# Install dependencies first (better layer caching)
COPY code/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code and Alembic config
COPY code/ ./code/
COPY alembic.ini .
COPY docker-entrypoint.sh .
# Strip Windows CRLF line endings and set executable bit
RUN sed -i 's/\r//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh

EXPOSE 8000

ENTRYPOINT ["./docker-entrypoint.sh"]
