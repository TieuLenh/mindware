const express = require("express");
const gatewayRouter = express.Router();
const logger = require('../utils/logger.js')

const services = require('../service-registry') || {}; // for manual registrying


gatewayRouter.use('/gateway', express.json());


// Health Check cho tất cả instance
async function checkSingleInstance(instance) {
    const start = Date.now();
    const baseUrl = instance.url.replace(/\/+$/, '');
    const healthCheck = instance.healthCheck?.trim() ?? '/health'

    try {
        const response = await fetch(
            `${baseUrl}${healthCheck}`,
            { signal: AbortSignal.timeout(2000) }
        );

        if (response.body) {
            await response.body.cancel();
        }

        const elapsed = Date.now() - start;
        if (!response.ok) {
            logger.write(
                `Health check non-OK for ${instance.id} (${elapsed}ms): HTTP ${response.status}`,
                ['yellow']
            );
        }

        return response.ok;
    } catch (error) {
        const elapsed = Date.now() - start;
        logger.write(
            `Health check failed for ${instance.id} (${baseUrl}) after ${elapsed}ms: ${error.name} - ${error.message}`,
            ['yellow']
        );
        return false;
    }
}

async function healthCheck() {
    const tasks = Object.values(services).flatMap(service => {
        return Object.entries(service.instances).map(async instance => {
            const preAlive = instance[1].alive;
            const ok = await checkSingleInstance(instance[1]);

            if (ok) {
                instance[1].failCount = 0;
                instance[1].alive = true;
            } else {
                instance[1].failCount = (instance[1].failCount || 0) + 1;
                // Chỉ đánh dấu dead sau 2 lần thất bại liên tiếp để tránh rớt oan nhất thời
                if (instance[1].failCount >= 2) {
                    instance[1].alive = false;
                }
                if (instance[1].failCount >= 10){
                    logger.write(`Instance ${instance[0]} was removed automatically`)
                    delete service.instances[instance[0]]
                }
            }

            if (preAlive !== instance[1].alive && instance[1].alive !== undefined) {
                logger.write(
                    `Server ${instance[1].id} is ${instance[1].alive ? 'running' : 'dead'}!`,
                    instance[1].alive ? ['green', 'bold'] : ['red', 'bold']
                );
            }
        })
    });

    await Promise.allSettled(tasks);
}

async function startHealthLoop() {
    while (true) {
        await healthCheck();
        await new Promise(resolve => setTimeout(resolve, 5000));
    }
}

// Gateway Health
gatewayRouter.get('/gateway/health', (req, res) => {
    res.json({
        status: 'OK',
        services,
        timestamp: new Date().toLocaleString()
    });
});

gatewayRouter.post('/gateway/register', (req, res) => {
    const {
        service,
        instanceId,
        protocol,
        host,
        port,
        healthCheck,
        metadata
    } = req.body;

    // Validate dữ liệu
    if (!service || !instanceId || !host || !port) {
        const miss = {
            service,
            instanceId,
            host,
            port
        }
        logger.write(JSON.stringify(miss))
        return res.status(400).json({
            success: false,
            message: "Missing required instance information",
        });
    }

    const instance = {
        id: instanceId,
        url: `${protocol}://${host}:${port}`,
        healthCheck: healthCheck || null,
        metadata: metadata || {},
        status: "registered",
        alive: true,
        registeredAt: new Date().toISOString(),
        lastHeartbeat: Date.now()
    };

    const isExistedInstance = (instance, services, serviceName = service) => {
        return Object.entries(services[serviceName]?.instances).some(ins => 
            ins[1].alive && // for restarting immediately
            (ins[0] === instance.id || ins[1].url === instance.url)
        ) ?? false;
    };
        

    if (!services[service]) {
        services[service] = {
            prefix: `/api/${service}`,
            instances: {},
            currentIndex: 0
        }
    }

    if(isExistedInstance(instance, services, service)){
        logger.error(`${instanceId} is exist`)
        return res.status(400).json({
            success: false,
            registryCode: 1,
            message: "instance is exist",
        });
    }

    (services[service].instances ??= {})[instanceId] = instance

    logger.write(`${service}: ${JSON.stringify(instance)}`, ['green'])

    return res.status(201).json({
        success: true,
        message: "Instance registered successfully",
        data: instance
    });
})

module.exports = {gatewayRouter, startHealthLoop};