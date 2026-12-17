import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import BottomCTA from '@/components/common/BottomCTA';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import { Text, View } from 'react-native';

export default function NotFoundScreen() {
  return (
    <CustomSafeAreaView edges={['top', 'left', 'right', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View className='flex-1 items-center justify-center px-5'>
        <Ionicons name='compass-outline' size={48} color='#9CA3AF' />
        <Text className='text-[18px] font-bold text-gray-900 mt-4'>
          페이지를 찾을 수 없어요
        </Text>
        <Text className='text-[14px] text-gray-500 mt-2 text-center'>
          주소가 바뀌었거나 없어진 페이지예요.
        </Text>
      </View>
      <BottomCTA label='홈으로 가기' onPress={() => router.replace('/')} />
    </CustomSafeAreaView>
  );
}
