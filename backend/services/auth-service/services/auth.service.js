const { pool, pingDB } = require('../utils/db-connection.js');
const {hashPassword, verifyPassword} = require('../utils/hash-password.js');
const genToken = require('../utils/gen-token.js');
const logger = require('../utils/logger.js');
const refreshTokenRepo = require('../repos/refresh-token.repo.js');
const userRepo = require('../repos/user.repo.js')
const crypto = require('crypto');


const STANDARD_COLUMNS = {
    id: "id",
    email: "email",
    password: "password"
};

async function encodeUserInfor(user) {
    try{
        const newUser = structuredClone(user);
        newUser.password = await hashPassword(user.password)
        console.log(newUser)
        return newUser
    }
    catch(err){
        console.log(err.message)
        throw new Error('Mã hóa mật khẩu không thành công')
    }
}

async function register(user) {
    try{
        const columns = [];
        const placeholders = [];
        const values = [];

        const newUser = await encodeUserInfor(user)

        Object.entries(newUser || {}).forEach(([key, val]) => {
            const dbCol = STANDARD_COLUMNS[key];
            if (!dbCol || dbCol ==='id' || val === undefined) return;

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
        logger.error(`[ERROR] ${err.message}`)
        return {
            success: false,
            message: `Đăng ký không thành công`,
        }
    }
}

async function login(user) {
    if (!user) {
        return {
            success: false,
            message: 'User information is required'
        };
    }

    const {id, email, password } = user;

    if (!(id || email) || !password) {
        return {
            success: false,
            message: 'Email and password are required'
        };
    }

    // Query database
    const userInfor = await userRepo.getUser({email});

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

    const accessPayload = {
        sub: userInfor.id,
        role: userInfor.role
    }
    
    const accessToken = genToken.genAccessToken(accessPayload);

    const {refreshToken, jti, tokenHash} = genToken.genRefreshToken();

    const refreshPayload = {
        userId: userInfor.id,
        jti,
        tokenHash,
    }

    const saveRfTk = await refreshTokenRepo.create(refreshPayload)
    
    return {
        success: true,
        message: 'LOGIN SUCCESSFUL',
        data: {
            accessToken,
            refreshToken: (saveRfTk.success && refreshToken),
        }
    };
}

async function refresh(refreshToken) {
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    const [rows] = await pool.execute(
        `SELECT *
        FROM refresh_tokens
        WHERE token_hash = ?`,
        [tokenHash]
    );

    const session = rows[0];

    logger.notification(`[QUERY RESULT] ${JSON.stringify(session)}`)

    if (!session) {
        throw new Error("Invalid refresh token");
    }
    if (session.revoked_at) {
        // Phát hiện token đã bị sử dụng lại.
        throw new Error("Refresh token revoked");
    }
    if (new Date(session.expires_at) <= new Date()) {
        throw new Error("Refresh token expired");
    }

    const userInfor = await userRepo.getUser({id: session['user_id']}, ['id', 'role']);

    const accessPayload = {
        sub: userInfor.id,
        role: userInfor.role
    }

    logger.notification(`[PAYLOAD] ${JSON.stringify(accessPayload)}`)
    
    const accessToken = genToken.genAccessToken(accessPayload);
    return {
        accessToken,
        refreshToken
    }
}


module.exports = {register, login, refresh}