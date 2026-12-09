const {pool} = require('../utils/db-connection');
const logger = require('../utils/logger');


const FULL_COLUMNS = {
    id: 'id',
    email: 'email',
    role: 'role',
    password: 'password',
    isActive: 'is_active'
}

const WRITEABLE_COLUMNS = {
    email: "email",
    password: "password"
};



const createUser = async (user) => {
    try{
        const columns = [];
        const placeholders = [];
        const values = [];

        Object.entries(user || {}).forEach(([key, val]) => {
        const dbCol = WRITEABLE_COLUMNS[key];
        if (!dbCol || val === undefined) return;
            columns.push(`\`${dbCol}\``);
            placeholders.push("?");
            values.push(val);
        });

        if (columns.length === 0) {
            throw new Error("Không có trường hợp lệ để thêm người dùng.");
        }

        const sql = `INSERT INTO users (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`;
        const [result] = await pool.execute(sql, values);

        return {
            success: true,
            id: result.insertId,
            message: `Tạo tài khoản thành công`
        };
    }
    catch(err){
        console.log(`[QUERY ERROR]`, err.message)
        return {
            success: false,
            message: err.message
        }
    }    
}

async function getUser({id, email}, cols = ['id', 'role', 'password']) {
    try {
        let identifyKey;
        if (id !== undefined && id !== null) {
            identifyKey = ['id', id];
        } else if (email) {
            identifyKey = ['email', email];
        } else {
            throw new Error('Thiếu thông tin định danh người dùng');
        }
        const queryCols = cols.filter(val => FULL_COLUMNS[val]).join(',')

        const query = `
            SELECT ${queryCols || '*'}
            FROM users
            WHERE ${identifyKey[0]} = ?
            LIMIT 1
        `;

        const [rows] = await pool.execute(query, [identifyKey[1]]);

        logger.importance(`[QUERY RESULT] ${JSON.stringify(rows[0] || 'null')}`)

        return rows[0] || null;
    }
    catch (err) {
        logger.error(`[QUERY ERROR] ${err.message}`);
        throw new Error('Lỗi truy vấn database');
    }
}
const getUserByEmail = async (email) => {

}

module.exports = {
    createUser,
    getUser
}