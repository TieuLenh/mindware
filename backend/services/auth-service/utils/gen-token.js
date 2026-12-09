const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const genAccessToken = (payload) => {
    return jwt.sign(
        payload,
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "15m",
            algorithm: "HS256",
            jwtid: crypto.randomUUID()
        }
    );
};

const genRefreshToken = () => {
    const refreshToken = crypto.randomBytes(64).toString("hex");
    const jti = crypto.randomUUID();
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    return {
        refreshToken, 
        jti, 
        tokenHash
    }
}

module.exports = {
    genAccessToken,
    genRefreshToken
}