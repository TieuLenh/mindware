const express = require("express");
const apiRouter = express.Router();
const logger = require('../logger')
const services = require('../service-registry')
const { getNextInstance } = require('../load-balancer');

const httpProxy = require('http-proxy');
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

    const service = findService(req.path);
    if (!service) {
        logger.error(`API[${req.path}] is not matching with any registed service!`)
        return res.status(404).json({
            message: 'Service not found'
        });
    }
    const [instanceId, instance] = getNextInstance(service);

    if (!instance) {
        logger.error(`SERVICE[${JSON.stringify(service)}] is not supporting for ${req.path}`)
        return res.status(503).json({
            message: 'Service unavailable',
            service: service.prefix
        });
    }
    logger.write(
        `[GATEWAY] ${req.method} ${req.path} -> ${instance.id || instanceId}`, 'importance'
    );
    proxy.web(req, res, {
        target: instance.url
    });
});

// Regist event listener 

proxy.on('proxyReq', (proxyReq, req, res) => {
    console.log('[PROXY REQUEST SENT]', {
        method: req.method,
        url: req.url,
        target: proxyReq.path,
        contentLength: req.headers['content-length'],
        bodyParsed: req.body !== undefined
    });
});

proxy.on('proxyRes', (proxyRes, req, res) => {
    console.log('[PROXY RESPONSE RECEIVED]', proxyRes.statusCode);
});


// Proxy Error
proxy.on('error', (error, req, res) => {
    console.error('[PROXY ERROR]', error.message);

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