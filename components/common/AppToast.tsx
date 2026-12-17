import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

/**
 * 앱의 토스트 표시 자리. 항상 화면 위, 상태바 바로 아래에서 내려온다.
 * 열린 Modal 은 바깥 토스트를 덮어 버리므로, 토스트를 띄우는 Modal 안에도 하나 더 둔다
 * (react-native-toast-message 는 가장 나중에 그려진 것을 쓴다).
 */
const AppToast = () => {
  const { top } = useSafeAreaInsets();
  return <Toast position='top' topOffset={top + 8} />;
};

export default AppToast;
