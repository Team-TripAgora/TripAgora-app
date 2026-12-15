import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import TripAgoraLogo from '@/components/common/TripAgoraLogo';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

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

  return (
    <CustomSafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ backgroundColor: '#F0FAFF' }}>
      <View className='flex-1 items-center justify-center bg-[#F0FAFF]'>
        {/* 로고 */}
        <View className='items-center mb-16'>
          <TripAgoraLogo size={350} />
        </View>

        {/* 로그인 버튼 */}
        <TouchableOpacity
          className='w-4/5 h-12 bg-[#FFDE03] rounded-md items-center justify-center mt-6'
          onPress={handleSignIn}
        >
          <Text className='text-xl text-[#000000] font-bold'>
            카카오로 시작하기
          </Text>
        </TouchableOpacity>

        {/* 약관 동의 안내 */}
        <Text className='w-4/5 mt-4 text-xs text-gray-500 text-center'>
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
