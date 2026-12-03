const express = require('express');
const logger = require('./logger.js')
const os = require("os");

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

const hostMode = {
    0: 'localhost',
    1: os.hostname(),
    2: Object.values(getIpV4())[0],
    3: 'host.docker.internal', // for local machine registry in docker
}
const HOST = hostMode[process.env.HOST_MODE || 0]; 
const GATEWAY_HOST = process.env.GATEWAY_HOST || 'localhost'; 
const GATEWAY_PORT = process.env.GATEWAY_PORT || 3000; 
const PORT = process.env.PORT || 4001;
const SERVER_ID = process.env.SERVER_ID || 'USER-01';

async function getUsers() {
    const [rows] = await pool.execute("SELECT * FROM users");
    return rows;
}

const ALLOWED_COLUMNS = {
    email: "email",
    fullName: "full_name",
    full_name: "full_name",
};

async function createUser(user) {
    const columns = [];
    const placeholders = [];
    const values = [];

    for (const [key, val] of Object.entries(user || {})) {
        const dbCol = ALLOWED_COLUMNS[key];
        if (!dbCol || val === undefined) continue;

        columns.push(`\`${dbCol}\``);
        placeholders.push("?");
        values.push(val);
    }

    if (columns.length === 0) {
        throw new Error("Không có trường hợp lệ để thêm người dùng.");
    }

    const sql = `INSERT INTO users (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`;
    const [result] = await pool.execute(sql, values);

    return {
        id: result.insertId,
        affectedRows: result.affectedRows,
    };
}



// Health Check
app.get('/health', (req, res) => {
    const result = {
        status: 'OK',
        server: SERVER_ID
    }
    res.json(result);
});


// API
app.get("/api/users", async (req, res) => {
    try {
        const users = await getUsers();
        res.status(200).json({
            serverId: SERVER_ID,
            data: users,
            timstamp: new Date().toDateString()
        });
    } catch (err) {
        logger.error(`[${SERVER_ID}] GET /api/users failed: ${err}`);
        res.status(500).json({
            serverId: SERVER_ID,
            message: "Failed to fetch users",
        });
    }
});

async function registryInstance() {
   
    const instance = {
        service: "users",
        instanceId: process.env.SERVER_ID || 'USER-0',
        host: HOST,
        port: Number(process.env.PORT || 4001),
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

    logger.write(`Registered: ${JSON.stringify(result.data)}`);

    // } catch (error) {
    //     console.error("Registration failed:", error.message);
    // }
}




// API nhận dữ liệu
app.post('/api/data', (req, res) => {
    res.json({
        server: SERVER_ID,
        received: req.body
    });
});

app.post('/api/users', (req, res) => {
    const body = req.body
    console.log(body)

    if (!body) {
        res.json({ message: 'ERROR!' })
    }

    try{
        let createState = createUser(body);
        res.json({
            message: 'OK'
        });
    }
    catch{

    }
});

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

