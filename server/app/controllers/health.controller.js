class HealthController {
    getHealthStatus(req, res) {
        try {
            return res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
        } catch (err) {
            return res.status(500).json({ status: 'ERROR', message: 'SERVER DOWN' });
        }
    }
}

module.exports = new HealthController();
