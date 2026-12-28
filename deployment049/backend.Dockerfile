FROM python:3.14-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt Pillow && groupadd -r afro && useradd -r -g afro afro
COPY --chown=afro:afro backend/app ./app
USER afro
EXPOSE 5001
CMD ["python","-m","uvicorn","app.main:app","--host","0.0.0.0","--port","5001","--proxy-headers","--forwarded-allow-ips=*"]
