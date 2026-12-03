
const express = require('express');

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 4004;
const SERVER_ID = process.env.SERVER_ID || 'BE-01';

// Health Check
app.get('/health', (req, res) => {
    const result = {
        status: 'OK',
        server: SERVER_ID
    }
    res.json(result);
});

// API
app.get('/api/replicas', (req, res) => {
    res.json({
        message: 'Hello from Backend',
        server: SERVER_ID,
        port: PORT,
        timestamp: new Date().toISOString()
    });
});

// API nhận dữ liệu
app.post('/api/replicas/data', (req, res) => {
    res.json({
        server: SERVER_ID,
        received: req.body
    });
});

const os = require("os");

// const HOST = 'host.docker.internal'; // for docker
// const GATEWAY_HOST = 'gateway'; // for docker
const HOST = 'localhost'; // for local machine
const GATEWAY_HOST = 'localhost'; // for local machine
const GATEWAY_PORT = 3000; // for local machine

async function registryInstance() {
    const instance = {
        service: "replicas",
        instanceId: SERVER_ID,
        host:  HOST || os.hostname(),
        port: PORT,
        protocol: 'http',

        healthCheck: "/health",

        metadata: {
            version: "1.0.0",
            environment: process.env.NODE_ENV || "development"
        }
    };

    //try {
    const response = await fetch(
        `http://${GATEWAY_HOST}:${GATEWAY_PORT}/gateway/registry/`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(instance)
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message);
    }

    //logger.write(`Registered: ${JSON.stringify(result.data)}`);

    // } catch (error) {
    //     console.error("Registration failed:", error.message);
    // }
}




function registryLoop() {
    const limit = 5
    let times = 0
    const regIntv = setInterval(async () => {
        if(times < limit){
            try{
                await registryInstance();
                //logger.write(`create at ${times}-time`)
                clearInterval(regIntv);
            }
            catch(err){
                //logger.error(times)
                console.error("Registration failed:", err.message);
                times++;
            }
        }
    }, 5000)
    
}

async function start() {
    registryLoop()
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`SERVER_ID=${SERVER_ID} PORT=${PORT}`);
    });
}

start()
