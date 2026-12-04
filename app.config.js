require("dotenv").config();

const androidGoogleMapsApiKey =
  process.env.GOOGLE_MAPS_ANDROID_API_KEY ||
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
  process.env.GOOGLE_MAPS_API_KEY ||
  "";

const iosGoogleMapsApiKey = process.env.GOOGLE_MAPS_IOS_API_KEY || "";

module.exports = ({ config }) => ({
  ...config,

  extra: {
    ...config.extra,
    GOOGLE_MAPS_ANDROID_API_KEY: androidGoogleMapsApiKey,
    GOOGLE_MAPS_IOS_API_KEY: iosGoogleMapsApiKey,
  },

  plugins: [
    ...(config.plugins || []),
    ["react-native-maps", { androidGoogleMapsApiKey, iosGoogleMapsApiKey }],
  ],
});
