FROM python:3.12-slim

WORKDIR /app

# Copy application files (zero external pip dependencies required!)
COPY server.py ./
COPY public ./public

ENV PORT=10000
ENV NO_BROWSER=1
ENV PYTHONUNBUFFERED=1

EXPOSE 10000

CMD ["python", "-u", "server.py", "--no-browser"]
