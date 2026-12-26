'use strict';

// The upstream plugin also requests unrelated Android permissions. Only Form's iOS
// audio module implements this binding. Keep Android's configuration untouched.
const withWebRTC = require('@config-plugins/react-native-webrtc').default;
module.exports = function withIOSWebRTC(config) {
  const result = withWebRTC({ ...config, android: {} });
  if (config.android) result.android = config.android;
  else delete result.android;
  return result;
};
