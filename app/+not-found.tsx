import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View className='flex-1 items-center justify-center p-[20px] bg-white'>
        <Text className='text-[32px] font-bold'>This screen does not exist.</Text>
        <Link href='/' className='mt-[15px] py-[15px] text-[16px] text-[#0a7ea4]'>
          Go to home screen!
        </Link>
      </View>
    </>
  );
}
