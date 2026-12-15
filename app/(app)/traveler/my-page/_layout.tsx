import { Stack } from 'expo-router';
import React from 'react';

// 알림·다른 탭에서 하위 화면으로 바로 들어와도 뒤로 가면 목록이 나오도록 목록을 맨 아래에 둔다
export const unstable_settings = {
  initialRouteName: 'index',
};

export default function Layout() {
  return <Stack screenOptions={{ headerShown: false }}/>;
}
