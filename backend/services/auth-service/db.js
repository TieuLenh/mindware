// db.js (CommonJS)
const mysql = require("mysql2/promise");

const MYSQL_DB = process.env.MYSQL_DB || "test"
const MYSQL_USER = process.env.MYSQL_USER || "hieuk"
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || "ABCabc123"

const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    database: MYSQL_DB,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: "utf8mb4",
    allowPublicKeyRetrieval: true,
});

async function pingDB() {
    const conn = await pool.getConnection();
    try {
        await conn.ping();
    } finally {
        conn.release();
    }
}

module.exports = {
    pool,
    pingDB,
};