import { useAuth } from '@/hooks/useAuth';
import { clearPendingLink, setPendingLink } from '@/lib/pendingLink';
import { Redirect, Slot, usePathname, useRouter, useSegments } from 'expo-router';
import React, { useEffect } from 'react';

export default function AppLayout() {
  const { accessToken, isLoading, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // 로딩 중이거나, 아직 user 정보가 없으면 아무것도 하지 않음
    if (isLoading || !user) return;

    // 로그아웃 상태이면 로그인 화면으로 리디렉션
    if (!accessToken) {
      router.replace('/login');
      return;
    }

    // 로그인한 채 앱 화면에 들어왔으면, 공유 링크로 가려던 곳은 이미 갔거나 갈 수 없으므로 비운다
    clearPendingLink();

    const inAppLayout = segments[0] === '(app)';

    if (inAppLayout) {
      // 사용자가 가이드이지만 현재 경로가 /guide/로 시작하지 않으면 가이드 홈으로 리디렉션
      if (user.role === 'GUIDE' && segments[1] !== 'guide') {
        router.replace('/guide/home');
      }
      // 사용자가 여행자이지만 현재 경로가 /traveler/로 시작하지 않으면 여행자 홈으로 리디렉션
      if (user.role === 'TRAVELER' && segments[1] !== 'traveler') {
        router.replace('/traveler/home');
      }
    }
  }, [isLoading, user, accessToken, segments, router]);

  if (isLoading) {
    return null; // Or a loading indicator
  }

  // accessToken이 초기에 없을 때만 Redirect를 사용하고, 나머지는 useEffect에서 처리
  if (!accessToken && !isLoading) {
    // 공유 링크로 들어온 여행 화면이면 기억해 두고, 로그인 뒤 그리로 보낸다
    if (pathname.startsWith('/traveler/explore/')) setPendingLink(pathname);
    return <Redirect href="/login" />;
  }

  return <Slot />;
}