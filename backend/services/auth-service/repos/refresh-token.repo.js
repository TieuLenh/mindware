const { pool, pingDB } = require('../utils/db-connection.js');
const logger = require('../utils/logger.js');

const create = async (refreshPayload) => {
    try{
        const {userId, jti, tokenHash} = refreshPayload ?? {};
        const data = [userId, jti, tokenHash]
        if(data.includes(val => val === undefined || val === null)){
            throw new Error('Không đủ thông tin để tạo refresh token')
        }
        const query = `
            INSERT INTO refresh_tokens (
                user_id, jti, token_hash
            )
            VALUES (?, ?, ?);
        `
        const [result] = await pool.execute(query, data)

        console.log(result)
        return {
            success: true,
            message: ''
        }
    }
    catch(err){
        logger.error(`[QUREY ERROR] ${err.mess}`)
        return {
            success: false
        }
    }
}

module.exports = {
    create
}