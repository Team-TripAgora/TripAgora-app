export default {
  expo: {
    owner: 'trip-agora',
    name: 'Trip Agora',
    slug: 'tripagora',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/tripagora-logo-icon.png',
    scheme: 'tripagora',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    ios: {
      supportsTablet: true,
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './assets/images/tripagora-logo-adaptive-icon.png',
        backgroundColor: '#ffffff',
      },
      edgeToEdgeEnabled: true,
      package: 'com.tripagora.app',
      softwareKeyboardLayoutMode: 'pan',
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    },
    web: {
      bundler: 'metro',
      output: 'static',
      favicon: './assets/images/favicon.png',
    },
    extra: {
      eas: {
        projectId: 'a3e70613-104d-41c0-aca8-31d6937156cd',
      },
    },
    plugins: [
      'expo-router',
      'expo-localization',
      [
        'expo-notifications',
        {
          defaultChannel: 'default',
        }
      ],
      [
        'expo-splash-screen',
        {
          image: './assets/images/tripagora-logo-large.png',
          backgroundColor: '#ffffff',
          imageWidth: 400
        },
      ],
      [
        '@react-native-seoul/kakao-login',
        {
          kakaoAppKey: process.env.EXPO_PUBLIC_KAKAO_API_KEY,
          overrideKakaoSDKVersion: '2.11.2',
          kotlinVersion: '2.0.21',
        },
      ],
      [
        'expo-build-properties',
        {
          android: {
            extraMavenRepos: [
              'https://devrepo.kakao.com/nexus/content/groups/public/',
              'https://repository.map.naver.com/archive/maven',
            ],
            usesCleartextTraffic: false,
          },
          ios: {
            flipper: true,
          },
        },
      ],
      'expo-secure-store',
      [
        '@mj-studio/react-native-naver-map',
        {
          client_id: process.env.EXPO_PUBLIC_NAVER_API_ID,
          android: {
            ACCESS_FINE_LOCATION: true,
            ACCESS_COARSE_LOCATION: true,
          },
        },
      ],
      [
        'expo-location',
        {
          locationAlwaysAndWhenInUsePermission: false,
          locationAlwaysPermission: false,
          locationWhenInUsePermission:
            '여행 중 참가자끼리 위치를 공유하고, 지도에 내 위치를 보여 주는 데 사용합니다.',
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission: '프로필·가이드 소개·여행 사진을 올릴 때 사진을 고르는 데 사용합니다.',
          cameraPermission: false,
          microphonePermission: false,
        },
      ],
      ['expo-web-browser'],
    ],
    experiments: {
      typedRoutes: true,
    },
  },
};
