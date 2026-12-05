const express = require('express')
const os = require('os')
const {hashPassword, verifyPassword} = require('./security/hash-password.js')
const { pool, pingDB } = require('./db.js')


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

const app = express()
app.use(express.json());

const ALLOWED_COLUMNS = {
    id: "id",
    email: "email",
    password: "password"
};

async function encodeUserInfor(user) {
    try{
        user.password = await hashPassword(user.password)
        console.log(user)
        return user
    }
    catch(err){
        console.log(err.message)
    }
}

async function createUser(user) {
    const columns = [];
    const placeholders = [];
    const values = [];

    await encodeUserInfor(user)

    Object.entries(user || {}).forEach( async ([key, val]) => {
        const dbCol = ALLOWED_COLUMNS[key];
        if (!dbCol || dbCol ==='id' || val === undefined) return;

        columns.push(`\`${dbCol}\``);
        placeholders.push("?");
        values.push(val);
    });
     

    try{
        if (columns.length === 0) {
        throw new Error("Không có trường hợp lệ để thêm người dùng.");
        }

        const sql = `INSERT INTO users (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`;
        const [result] = await pool.execute(sql, values);

        return {
            success: true,
            id: result.insertId,
            affectedRows: result.affectedRows,
        };
    }
    catch(err){
        return {
            success: false,
            message: err.message
        }
    }
}

app.post('/api/auth/register', async(req, res) => {
    const body = req.body
    
    if (!body) {
        res.json({ message: 'ERROR!' })
    }
    
    try{
        let createState = await createUser(body);
        console.log(createState)
        res.status(createState.success ? 200 : 400).json(createState)
    }
    catch(err){
        console.log(err.message)
    }
});


async function getUser(email) {
    try {
        const query = `
            SELECT *
            FROM users
            WHERE email = ?
            LIMIT 1
        `;

        const [rows] = await pool.execute(query, [email]);

        console.log('QUERY RESULT:', rows);

        return rows[0] || null;
    }
    catch (err) {
        console.error('[GET USER ERROR]', err.message);
        throw err;
    }
}

async function login(user) {
    if (!user) {
        return {
            success: false,
            message: 'User information is required'
        };
    }

    const { email, password } = user;

    if (!email || !password) {
        return {
            success: false,
            message: 'Email and password are required'
        };
    }

    // Query database
    const userInfor = await getUser(email);

    if (!userInfor) {
        return {
            success: false,
            message: 'User not found'
        };
    }

    // Verify password
    const isMatch = await verifyPassword(
        password,
        userInfor.password
    );

    if (!isMatch) {
        return {
            success: false,
            message: 'Password is not matching'
        };
    }

    return {
        success: true,
        message: 'LOGIN SUCCESSFUL'
    };
}

app.post('/api/auth/login', async (req, res) => {
    try {
        const state = await login(req.body);

        return res.status(state.success ? 200 : 400).json(state);
    }
    catch (err) {
        console.error('[LOGIN ERROR]', err);

        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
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
        service: "auth",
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
        `${GATEWAY_PROTOCOL}://${GATEWAY_DOMAIN}/gateway/registry/`,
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

    console.log(`Registered: ${JSON.stringify(result.data)}`);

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
                console.log(`create at ${times}-time`)
                clearInterval(regIntv);
            }
            catch(err){
                console.error(times)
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

