// IMPORT MODULES
const express = require('express');
const {gatewayRouter, startHealthLoop} = require('./routes/gateway.route.js');
const {apiRouter, proxy} = require('./routes/api.route.js');
const logger = require('./utils/logger.js');
const authMiddleware = require('./middlewares/auth.midleware.js');

//
require('dotenv').config({override: false}); // lấy từ .env , chỉ bổ xung thêm biến môi trường chưa được set 

//
const app = express();
const PORT = process.env.PORT || 3000;

const CACHED_DATA = {}

// Danh sách origin FE được phép gọi (hoặc đọc từ biến môi trường CORS_ORIGINS)
const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:5173, http://127.0.0.1:5173, http://192.168.1.102:5173/")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);


app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && allowedOrigins.includes(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
    }

    // Nếu FE có gửi cookie / Authorization header / credentials
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader(
        "Access-Control-Allow-Headers",
        req.headers["access-control-request-headers"] || "Content-Type,Authorization"
    );

    // Trả sớm cho preflight request (OPTIONS)
    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }

    next();
});

app.use(authMiddleware);
app.use(gatewayRouter);
app.use(apiRouter);


app.use('/health', (req, res) => {
    res.json(
        {
            status: 'ok',
        }
    )
})

const path = require("path");
const fs = require("fs");

const PUBLIC_DIR = path.join(__dirname, "public");

function publicMiddleware(req, res, next) {
    // Chuyển URL thành đường dẫn file
    let filePath = path.join(
        PUBLIC_DIR,
        decodeURIComponent(req.path)
    );

    // Chống Path Traversal
    if (!filePath.startsWith(PUBLIC_DIR + path.sep) &&
        filePath !== PUBLIC_DIR) {
        return res.sendStatus(403);
    }

    // Nếu URL là thư mục hoặc không chỉ định file
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
    }

    // Nếu file không tồn tại, mặc định trả về index.html
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        filePath = path.join(PUBLIC_DIR, "index.html");
    }

    res.sendFile(filePath);
}

app.use(publicMiddleware);

// Start Gateway
async function start() {
    startHealthLoop();
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Gateway is running on: http://localhost:${PORT}`);
    });
}

start();
