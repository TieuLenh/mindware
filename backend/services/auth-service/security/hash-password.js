const bcrypt = require("bcrypt");

const SALT_ROUNDS = 12;

// Hash password khi đăng ký
async function hashPassword(password) {
    return await bcrypt.hash(password, SALT_ROUNDS);
}

// So sánh password người dùng nhập với password hash
async function verifyPassword(password, passwordHash) {
    return await bcrypt.compare(password, passwordHash);
}

module.exports = {
    hashPassword,
    verifyPassword
};