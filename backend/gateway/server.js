const express = require('express');
const path = require('path')
const {gatewayRouter, startHealthLoop} = require('./routes/gateway.route.js')
const {apiRouter, proxy} = require('./routes/api.route.js')


const logger = require('./logger.js')

const app = express();

const PORT = process.env.PORT || 3000;


const CACHED_DATA = {}


// Danh sách origin FE được phép gọi (hoặc đọc từ biến môi trường CORS_ORIGINS)
const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:5173, http://127.0.0.1:5173, http://192.168.1.102:5173/")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);


app.use(express.json())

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


app.use(gatewayRouter)
app.use(apiRouter)


app.use('/health', (req, res) => {
    res.json(
        {
            status: 'ok',
        }
    )
})

app.use('/', (req, res) => {
    return res.sendFile(path.join(path.join(__dirname, 'public'), 'index.html'));
})

// Start Gateway
async function start() {
    startHealthLoop();
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Gateway is running on: http://localhost:${PORT}`);
    });
}

start();
