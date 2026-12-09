const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith('Bearer ')) {
            req.user = null; // guess 
            return next();
        }
        const token = authHeader.split(' ')[1];
        logger.write(`[CLIENT] Token: ${token}`, ['gray'])
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; // loged in user
        next();
    } catch (err) {
        logger.error(`[AUTH ERROR] ${err.message}`)
        return res.status(401).json({
            success: false,
            message: 'Không thể xác thực jwt token'
        });
    }
}

module.exports = authMiddleware;