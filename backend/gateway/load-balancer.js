// Round robin algorithm
function getNextInstance(service) {
    const available = Object.entries(service.instances).filter(
        instance => {
            if(instance[1].alive){
                return instance[0]
            }
        }
    );

    if (!available.length) {
        return [null, null];
    }

    service.currentIndex = ((service.currentIndex ?? 0) + 1) % available.length;

    return available[service.currentIndex];
}

module.exports = { getNextInstance };
