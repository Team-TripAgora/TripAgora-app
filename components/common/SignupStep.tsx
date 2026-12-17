import React from 'react';
import { Text, View } from 'react-native';

/** 가입 단계 표시 (닉네임 1/2 → 관심사 2/2). */
const SignupStep = ({ step, total = 2 }: { step: number; total?: number }) => (
  <View className='flex-row items-center mb-6'>
    {Array.from({ length: total }, (_, i) => (
      <View
        key={i}
        className={`h-[4px] w-[28px] rounded-full mr-[6px] ${i < step ? 'bg-primary' : 'bg-gray-200'}`}
      />
    ))}
    <Text className='text-[12px] text-gray-500 ml-[4px]'>
      {step}/{total}
    </Text>
  </View>
);

export default SignupStep;
