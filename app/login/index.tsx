import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import TripAgoraLogo from '@/components/common/TripAgoraLogo';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import React from 'react';
import { Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

/**
 * 로그인 화면을 렌더링하는 React 컴포넌트입니다.
 * 카카오 로그인 버튼을 포함합니다.
 */
const LoginScreen: React.FC = () => {
  const { signIn } = useAuth();
  const router = useRouter();

  /**
   * 카카오 로그인 + 자체 로그인을 처리하는 함수입니다.
   */
  const handleSignIn = async () => {
    await signIn();
    router.replace('/');
  };

  // 작은 폰에서도 버튼이 밀려나지 않게 로고를 화면 폭에 맞춘다
  const { width } = useWindowDimensions();
  const logoSize = Math.min(300, width * 0.7);

  return (
    <CustomSafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ backgroundColor: '#F0FAFF' }}>
      {/* 로고는 남는 공간 가운데, 버튼은 다른 화면의 하단 버튼과 같은 자리·크기 */}
      <View className='flex-1 items-center justify-center'>
        <TripAgoraLogo size={logoSize} />
      </View>

      <View className='px-5 pb-6'>
        {/* 카카오 로그인 버튼 가이드: 노랑 #FEE500, 글자 검정 85% */}
        <TouchableOpacity
          className='h-[52px] rounded-xl bg-[#FEE500] items-center justify-center'
          onPress={handleSignIn}
          activeOpacity={0.8}
        >
          <Text className='text-[16px] font-semibold' style={{ color: 'rgba(0,0,0,0.85)' }}>
            카카오로 시작하기
          </Text>
        </TouchableOpacity>

        {/* 약관 동의 안내 */}
        <Text className='mt-4 text-[12px] text-gray-500 text-center leading-[18px]'>
          로그인하면{' '}
          <Text
            className='underline'
            onPress={() => openBrowserAsync('https://tripagora.kr/terms.html')}
          >
            이용약관
          </Text>
          과{' '}
          <Text
            className='underline'
            onPress={() => openBrowserAsync('https://tripagora.kr/privacy.html')}
          >
            개인정보처리방침
          </Text>
          에 동의하게 됩니다.
        </Text>
      </View>
    </CustomSafeAreaView>
  );
};

export default LoginScreen;
