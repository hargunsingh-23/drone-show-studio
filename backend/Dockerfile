FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Uncomment below for full ONNX u2net_human_seg + OpenCV segmentation in high-memory Cloud Run instances:
# COPY requirements-vision.txt .
# RUN pip install --no-cache-dir -r requirements-vision.txt

COPY app ./app
COPY db ./db
COPY static ./static
COPY run.py .

EXPOSE 8080
CMD ["python3", "run.py"]
