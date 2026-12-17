import { usersApi } from '@/api/users';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import BottomCTA from '@/components/common/BottomCTA';
import SignupStep from '@/components/common/SignupStep';
import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Toast from 'react-native-toast-message';

const MAX_LENGTH = 20;
const NOT_ALLOWED = /[^a-zA-Z0-9ㄱ-ㅎㅏ-ㅣ가-힣]/g;

const SetProfileScreen: React.FC = () => {
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  // 띄어쓰기·특수문자를 걸러 냈을 때 잠깐 알려 준다 (조용히 지우면 키보드가 고장 난 줄 안다)
  const [filteredHint, setFilteredHint] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleChange = (text: string) => {
    const cleaned = text.replace(NOT_ALLOWED, '');
    setFilteredHint(cleaned !== text);
    setName(cleaned);
    setError('');
  };

  const handleNext = async () => {
    if (isSaving) return;
    if (name.length < 2) {
      setError('2자 이상 입력해 주세요');
      return;
    }
    setIsSaving(true);
    try {
      await usersApi.setNickname(name);
      router.push('/login/set-interests');
    } catch (e) {
      console.error('닉네임 업데이트 실패:', e);
      // 서버가 이유를 알려 주면(예: 이미 쓰는 닉네임) 칸 아래에, 아니면 토스트로
      const reason = isAxiosError(e) ? e.response?.data?.message : undefined;
      if (reason) {
        setError(reason);
      } else {
        Toast.show({
          type: 'error',
          text1: '닉네임을 저장하지 못했어요',
          text2: '잠시 후 다시 시도해 주세요.',
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const borderColor = error
    ? 'border-red-500'
    : isFocused
      ? 'border-primary'
      : 'border-transparent';

  return (
    <CustomSafeAreaView edges={['top', 'left', 'right', 'bottom']}>
      {/* 키보드가 올라오면 아래 버튼도 키보드 위로 올라오게 한다 */}
      <KeyboardAvoidingView className='flex-1' behavior='padding'>
        <View className='flex-1 px-5 pt-12'>
          <SignupStep step={1} />
          <Text className='text-[22px] font-bold text-gray-900 leading-[30px]'>
            여행에서 쓸{'\n'}닉네임을 정해 주세요
          </Text>
          <Text className='text-[14px] text-gray-500 mt-2 mb-6'>
            여행객과 가이드에게 보여요. 나중에 마이 페이지에서 바꿀 수 있어요.
          </Text>

          <View
            className={`flex-row items-center h-[52px] px-4 rounded-xl bg-gray-50 border ${borderColor}`}
          >
            <TextInput
              className='flex-1 text-[16px] text-gray-900'
              placeholder='닉네임'
              placeholderTextColor='#9CA3AF'
              value={name}
              onChangeText={handleChange}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              maxLength={MAX_LENGTH}
              autoFocus
              autoCorrect={false}
              autoCapitalize='none'
              returnKeyType='next'
              onSubmitEditing={handleNext}
              submitBehavior='submit'
            />
            {name.length > 0 && (
              <TouchableOpacity
                className='p-1'
                onPress={() => handleChange('')}
                accessibilityLabel='지우기'
              >
                <Ionicons name='close-circle' size={18} color='#9CA3AF' />
              </TouchableOpacity>
            )}
          </View>

          <View className='flex-row justify-between mt-2'>
            <Text
              className={`text-[12px] flex-1 ${error ? 'text-red-500' : 'text-gray-500'}`}
            >
              {error ||
                (filteredHint
                  ? '띄어쓰기와 특수문자는 쓸 수 없어요'
                  : '2~20자, 한글·영문·숫자만 쓸 수 있어요')}
            </Text>
            <Text className='text-[12px] text-gray-400 ml-2'>
              {name.length}/{MAX_LENGTH}
            </Text>
          </View>
        </View>

        <BottomCTA label='다음' onPress={handleNext} loading={isSaving} />
      </KeyboardAvoidingView>
    </CustomSafeAreaView>
  );
};

export default SetProfileScreen;
