const { formShipConfig } = require('./scripts/ship-config.cjs');

module.exports = ({ config }: import('expo/config').ConfigContext) => formShipConfig(config);
