const business = require('../services/auth.service');
const logger = require('../utils/logger');

async function register(req, res, next){
    const body = req.body
    
    if (!body) {
        res.status(400).json({ message: 'ERROR!' })
    }
    
    try{
        let createState = await business.register(body);
        console.log(createState)
        res.status(createState.success ? 200 : 400).json(createState)
    }
    catch(err){
        console.log(err.message)
    }
}
async function login(req, res, next) {
    try {
        const state = await business.login(req.body);

        return res.status(state.success ? 200 : 400).json(state);
    }
    catch (err) {
        console.error('[LOGIN ERROR]', err);

        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
}

async function refresh(req, res, next) {
    try {

        logger.warning(`[REQ BODY] ${req.body}`)

        const refreshToken = req.body?.refreshToken;

        logger.warning(`[RF TOKEN] ${refreshToken}`);

        if (!refreshToken) {
            return res.status(401).json({
                success: false,
                message: "Refresh token is required"
            });
        }

        const result = await business.refresh(refreshToken);

        return res.json({
            success: true,
            message: "REFRESH SUCCESSFUL",
            data: result
        });
    }
    catch (err) {
        logger.error(err.message);

        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
}

async function logout(req, res, next) {
    console.log('USER WANNA LOGOUT!')
}

async function logoutAll(params) {
    console.log('LOGGED ALL')
}



module.exports = {
    register,
    login,
    refresh,
    logout,
    logoutAll,
}