const express = require('express');
const logger = require('./logger.js')
const os = require("os");

//
require('dotenv').config({override: false}); // lấy từ .env , chỉ bổ xung thêm biến môi trường chưa được set 

//

const app = express();
app.use(express.json());

const { pool, pingDB } = require('./db')

function getIpV4(){
    const ipv4 = {};
    const interfaces = os.networkInterfaces();

    for (const [name, addresses] of Object.entries(interfaces)) {
        for (const address of addresses) {
            if (address.family === 'IPv4' && !address.internal) {
                ipv4[name] = address.address
            }
        }
    }
    return ipv4
}

// SELF CONFIG
const hostMode = {
    0: 'localhost',
    1: os.hostname(),
    2: Object.values(getIpV4())[0],
    3: 'host.docker.internal', // for local machine registry in docker
}
const HOST = hostMode[process.env.HOST_MODE || 0];
const PORT = process.env.PORT || 4001;
const SERVER_ID = process.env.SERVER_ID || 'USER-0';
const PROTOCOL = process.env.PROTOCOL || 'http'
// GATEWAY_CONFIG
const GATEWAY_HOST = process.env.GATEWAY_HOST || 'localhost'; 
const GATEWAY_PORT = process.env.GATEWAY_PORT || 3000;
const GATEWAY_DOMAIN = process.env.GATEWAY_DOMAIN || `${GATEWAY_HOST}:${GATEWAY_PORT}`;
const GATEWAY_PROTOCOL = process.env.GATEWAY_PROTOCOL || 'http'

async function getUsers(id) {
    let query = `SELECT * FROM users ${(id && `WHERE id = '${id}' AND IS_ACTIVE = 1`) || ''}`
    logger.write(`QUERY: ${query}`, ['green'])
    const [rows] = await pool.execute(query);
    return rows;
}


app.use((req, res, next) => {
    try {
        const user = req.headers['user'];

        req.user = user ? JSON.parse(user) : null;

        next();
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Invalid user context'
        });
    }
});

// ----------------------------------------
// API
// ----------------------------------------
const PREFIX = '/api/users'
app.get(PREFIX, async (req, res) => {
    try {
        if(
            req.user?.role?.toLocaleLowerCase() !=='admin'
        ) {
            logger.write(`[WARNING] ${req.user?.id || 'guess'} does not have permission to fetch GET ${PREFIX}`, 'warning')
            return res.status(403).json(
                {
                    success: false,
                    message: "You don't have permission to fetch this api"
                }
            )
        }
        const users = await getUsers();
        res.status(200).json({
            serverId: SERVER_ID,
            data: users,
            timstamp: new Date().toDateString()
        });
    } catch (err) {
        logger.error(`[${SERVER_ID}] GET /api/users failed: ${err.message}`);
        res.status(500).json({
            serverId: SERVER_ID,
            message: "Failed to fetch users",
        });
    }
});

app.get(`${PREFIX}/:id`, async (req, res) => {
    try{
        const { id } = req.params;
        const dto = {
            success: true,
            message: "Get user successfully",
            data: (await getUsers(id))[0]
        }

        logger.write(`GET ${PREFIX}/${id} -> ${JSON.stringify(dto)}`, ['green'])
        
        res.status(200).json(dto);
    }
    catch(err){
        logger.error(`ERROR: ${err.message}`)
        res.status(400).json({
            success: false,
            message: `${err.message}`
        })
    }
    
});


// Health Check
app.get('/health', (req, res) => {
    const result = {
        status: 'OK',
        server: SERVER_ID
    }
    res.json(result);
});

// -------------------------------------
// run server
// -------------------------------------

async function registryInstance() {
    
    const instance = {
        service: "users",
        instanceId: SERVER_ID,
        host: HOST,
        port: PORT,
        protocol: PROTOCOL,

        healthCheck: "/health",

        metadata: {
            version: "1.0.0",
            environment: process.env.NODE_ENV || "development"
        }
    };

    //try {
    const response = await fetch(
        `${GATEWAY_PROTOCOL}://${GATEWAY_DOMAIN}/gateway/register`,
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

    logger.write(`Registered: ${JSON.stringify(result.data)}`);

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
                logger.write(`create at ${times}-time`)
                clearInterval(regIntv);
            }
            catch(err){
                logger.error(times)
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

