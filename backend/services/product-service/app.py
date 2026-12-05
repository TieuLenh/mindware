import os
import logging
import requests
import threading
import time
import socket

from flask import Flask, jsonify, request
from routes.product_routes import product_routes
from flask_cors import CORS

from logger import TerminalLog

logging.getLogger("werkzeug").setLevel(logging.ERROR)

app = Flask(__name__)
CORS(app)

def getIpV4():
    hostname = socket.gethostname()
    ipv4 = socket.gethostbyname(hostname)
    return ipv4


# SELF CONFIG
hostMode = {
    '0': 'localhost',
    '1': socket.gethostname(),
    '2': getIpV4()
}
HOST = hostMode[os.getenv('HOST_MODE', '0')]
PORT = int(os.getenv("PORT", 4002))
SERVER_ID = os.environ.get("SERVER_ID", "PRODUCT-0")
PROTOCOL = os.getenv("PROTOCOL", "http")

GATEWAY_HOST = os.getenv("GATEWAY_HOST", 'localhost')
GATEWAY_PORT = os.getenv("GATEWAY_PORT", 3000)
GATEWAY_DOMAIN = os.getenv("GATEWAY_DOMAIN", f'{GATEWAY_HOST}:{GATEWAY_PORT}')
GATEWAY_PROTOCOL = os.getenv('GATEWAY_PROTOCOL', 'http')

app.register_blueprint(product_routes)


@app.after_request
def log_request(response):
    method = request.method
    path = request.path  # hoặc request.full_path nếu muốn kèm query string ?a=1
    status_code = response.status_code

    # Chọn style màu theo status code cho dễ nhìn
    if status_code >= 500:
        style = "error"
    elif status_code >= 400:
        style = ["bold", "yellow"]
    else:
        style = "importance"

    msg = f"[{SERVER_ID}] '{method}' {path} - status:{status_code}"
    TerminalLog.write(msg, style=style, showDate=False, showTime=True)
    return response


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "service": "product-service",
        "SERVER_ID": SERVER_ID,
        "status": "OK"
    })


def registryLoop():

    data = {
        "service": "products",
        "instanceId": SERVER_ID,
        "host": HOST,
        "port": PORT,
        "protocol": PROTOCOL,

        "healthCheck": "/health",

        "metadata": {
            "version": "1.0.0",
            "environment": os.getenv("NODE_ENV", "development")
        }
    }

    limit = 5

    for attempt in range(1, limit + 1):
        try:
            response = requests.post(
                f'{GATEWAY_PROTOCOL}://{GATEWAY_DOMAIN}/gateway/registry/',
                json=data,
                timeout=5
            )

            # Kiểm tra HTTP Status Code
            response.raise_for_status()

            result = response.json()

            TerminalLog.write(
                f"Registered: {result.get('data')}",
                style=["importance", "bold"]
            )

            return True

        except requests.exceptions.RequestException as e:
            TerminalLog.write(
                f"Registration failed [{attempt}/{limit}]: {e}",
                style=["error", "bold"]
            )

        except ValueError as e:
            TerminalLog.write(
                f"Invalid Gateway response: {e}",
                style=["error", "bold"]
            )

        # Chỉ sleep nếu vẫn còn lần thử tiếp theo
        if attempt < limit:
            time.sleep(5)

    TerminalLog.write(
        "Registry failed after 5 attempts!",
        style=["error", "bold"]
    )

    return False

if __name__ == "__main__":

    TerminalLog.write(
        f"[{SERVER_ID}] Starting server on 0.0.0.0:{PORT}",
        style=["bold", "cyan"]
    )

    # Chạy Registry trên background thread
    registry_thread = threading.Thread(
        target=registryLoop,
        daemon=True
    )

    registry_thread.start()

    # Khởi chạy Flask Server
    app.run(
        host="0.0.0.0",
        port=PORT,
        debug=False,
        use_reloader=False
    )
    
