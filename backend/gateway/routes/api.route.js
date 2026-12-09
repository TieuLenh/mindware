// IMPORT MODULE
const express = require("express");
const logger = require('../utils/logger')
const services = require('../service-registry')
const { getNextInstance } = require('../load-balancer');
const httpProxy = require('http-proxy');

// 
const apiRouter = express.Router();
const proxy = httpProxy.createProxyServer();

function findService(path) {
    return Object.values(services).find(service => {
        return path === service.prefix ||
            path.startsWith(service.prefix + '/');
    });
}

apiRouter.use((req, res, next) => {
    const isApi = req.path === '/api' || req.path.startsWith('/api/');
    if (!isApi) return next();

    logger.write(`[GATEWAY] Client infor: ${JSON.stringify(req.user)}`, ['blue'])

    const service = findService(req.path);
    if (!service) {
        logger.error(`API \"${req.path}\" is not matching with any registed service!`)
        return res.status(404).json({
            message: 'Service not found'
        });
    }
    const [instanceId, instance] = getNextInstance(service);

    if (!instance) {
        logger.error(`[SERVICE ERROR] Does not exist any \"${service.prefix.split('/')[2].toUpperCase()}\" instance`)
        return res.status(503).json({
            message: 'Service unavailable',
            service: service.prefix
        });
    }
    logger.importance(
        `[GATEWAY] ${req.method} ${req.path} -> ${instance.id || instanceId}`
    );
    proxy.web(req, res, {
        target: instance.url
    });
});

// Regist event listener

class UserContext{
    constructor(authUser) {
        if(!authUser) return;
        const {sub, role} = authUser;
        const allowInfor = {sub, role}
    }
}

// Cấp tạm -------------------------------------------
proxy.on('proxyReq', (proxyReq, req, res) => {
    proxyReq.removeHeader('user');
    if (!req.user) return;
    proxyReq.setHeader(
        'user',
        JSON.stringify(req.user)
    );
});


proxy.on('proxyRes', (proxyRes, req, res) => {
    proxyRes.on('end', () => {
        const resInfor = {
            statusCode: proxyRes.statusCode
        }
        logger.write(
            `[PROXY] Response: ${JSON.stringify(resInfor)}`, ['blue']
        );
    })
});


// Proxy Error
proxy.on('error', (error, req, res) => {
    logger.error('[PROXY ERROR]', error.message);

    if (!res) {
        logger.error(`[PROXY ERROR] ${error.message}`);
        return;
    }

    if (!res.headersSent) {
        res.writeHead(502, {
            'Content-Type': 'application/json'
        });

        res.end(JSON.stringify({
            message: 'Bad Gateway'
        }));
    } else if (!res.destroyed) {
        res.destroy();
    }
});


module.exports = {apiRouter, proxy};