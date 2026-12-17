import CustomKeyboardAvoidingView from '@/components/CustomKeyboardAvoidingView';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import BottomCTA from '@/components/common/BottomCTA';
import { REGION_ID_TO_NAME_MAP } from '@/constants/Regions';
import { SessionDetailsProvider } from '@/contexts/SessionDetailsProvider';
import { useSessionDetails } from '@/hooks/sessions/useSessionDetails';
import { updateSession } from '@/services/sessions';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';
import ScreenHeader from '@/components/common/ScreenHeader';

/**
 * 모집 정보를 수정하는 화면입니다.
 * 모집 인원과 시작 날짜를 수정할 수 있습니다.
 */
const EditRecruitmentContent: React.FC = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const sessionDetails = useSessionDetails();
  const {
    title = '',
    regionIds = [],
    imageUrls = [],
    maxParticipants = 0,
    startDate = '',
    isLoading = true,
    refetch = () => {},
  } = sessionDetails || {};

  // 화면 포커스 시 데이터 새로고침
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  // regionIds를 지역명으로 변환
  const regionNames = regionIds
    ? regionIds
        .map((id: number) => REGION_ID_TO_NAME_MAP[id] || `지역 ${id}`)
        .join(', ')
    : '지역 정보 없음';

  // 수정 가능한 상태
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [memberCount, setMemberCount] = useState(maxParticipants);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [hasImageError, setHasImageError] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // 세션 데이터가 로드되면 초기값 설정
  useEffect(() => {
    if (startDate) {
      setSelectedDate(new Date(startDate));
    }
    setMemberCount(maxParticipants);
  }, [startDate, maxParticipants]);

  const handleIncreaseMembers = () => {
    setMemberCount((prev) => prev + 1);
  };

  const handleDecreaseMembers = () => {
    setMemberCount((prev) => Math.max(prev - 1, 1));
  };

  const handleMemberCountChange = (text: string) => {
    const value = parseInt(text) || 1;
    setMemberCount(Math.max(value, 1));
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    const currentDate = selectedDate || new Date();
    setShowDatePicker(Platform.OS === 'ios');
    setSelectedDate(currentDate);
  };

  const showDatePickerModal = () => {
    setShowDatePicker(true);
  };

  const handleSaveChanges = async () => {
    if (!id) {
      Toast.show({
        type: 'error',
        text1: '여행 정보를 불러오지 못했어요',
      });
      return;
    }

    setIsUpdating(true);
    try {
      // 날짜를 API 형식으로 변환 (yyyy-mm-dd)
      const formattedDate = selectedDate.toISOString().split('T')[0];

      const success = await updateSession(
        parseInt(id),
        memberCount,
        formattedDate
      );

      if (success) {
        Toast.show({
          type: 'success',
          text1: '모집 정보를 고쳤어요',
        });
        router.back();
      } else {
        Toast.show({
          type: 'error',
          text1: '모집 정보를 고치지 못했어요',
        });
      }
    } catch (error) {
      console.error('여행 수정 에러:', error);
      Toast.show({
        type: 'error',
        text1: '모집 정보를 고치지 못했어요',
        text2: errorReason(error),
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const formatDate = (date: Date) => {
    return `${date.getMonth() + 1}월 ${date.getDate()}일`;
  };

  // 로딩 중일 때
  if (isLoading) {
    return (
      <View className='flex-1 bg-white items-center justify-center'>
        <ActivityIndicator size='large' color='#5B67F5' />
        <Text className='text-gray-500 text-lg mt-4'>로딩 중...</Text>
      </View>
    );
  }

  return (
    <View className='flex-1 bg-white'>
      <ScreenHeader title='모집 수정하기' />
      <ScrollView
        className='flex-1'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {/* 메인 제목 */}
        <View className='px-5 mb-5 pt-5'>
          <Text className='text-[20px] font-bold text-gray-900'>
            모집 정보를 수정해요
          </Text>
        </View>

        {/* 여행 정보 섹션 */}
        <View className='px-5 mb-5'>
          <View className='flex-row items-center bg-gray-50 rounded-xl p-3'>
            <View className='w-16 h-16 rounded-lg mr-3'>
              {hasImageError || !imageUrls || imageUrls.length === 0 ? (
                <View className='w-16 h-16 rounded-lg bg-gray-200 items-center justify-center'>
                  <Ionicons name='image-outline' size={24} color='#9CA3AF' />
                </View>
              ) : (
                <Image
                  source={{ uri: imageUrls[0] }}
                  style={{ width: 64, height: 64, borderRadius: 8 }}
                  contentFit='cover'
                  onError={() => setHasImageError(true)}
                />
              )}
            </View>
            <View className='flex-1'>
              <Text className='text-[16px] font-semibold text-gray-900 mb-1' numberOfLines={2}>{title}</Text>
              <View className='flex-row items-center'>
                <Ionicons name='location-outline' size={16} color='#999' />
                <Text className='text-[13px] text-gray-500 ml-1'>{regionNames}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 현재 모집 정보 표시 */}
        <View className='px-5 mb-6'>
          <Text className='text-[15px] font-semibold text-gray-900 mb-3'>
            현재 모집 정보
          </Text>
          <View className='bg-gray-50 rounded-xl p-3'>
            <View className='flex-row items-center mb-3'>
              <Ionicons name='people-outline' size={20} color='#5B67F5' />
              <Text className='text-[14px] text-gray-700 ml-2'>
                모집 인원 : {maxParticipants}명
              </Text>
            </View>
            <View className='flex-row items-center'>
              <Ionicons name='calendar-outline' size={20} color='#5B67F5' />
              <Text className='text-[14px] text-gray-700 ml-2'>
                시작 날짜:{' '}
                {startDate ? formatDate(new Date(startDate)) : '날짜 정보 없음'}
              </Text>
            </View>
          </View>
        </View>

        {/* 모집 인원 수정 */}
        <View className='px-5 mb-8'>
          <Text className='text-[15px] font-semibold text-gray-900 mb-3'>
            모집 인원 (가이드 제외)
          </Text>
          <View className='flex-row items-center gap-3'>
            <TouchableOpacity
              className='w-10 h-10 rounded-full border border-gray-200 bg-white items-center justify-center'
              onPress={handleDecreaseMembers}
            >
              <Ionicons name='remove' size={20} color='#374151' />
            </TouchableOpacity>
            <TextInput
              className='text-[16px] font-semibold text-gray-900 min-w-[56px] h-10 text-center border border-gray-200 rounded-lg py-0'
              value={memberCount.toString()}
              onChangeText={handleMemberCountChange}
              keyboardType='numeric'
              selectTextOnFocus
            />
            <TouchableOpacity
              className='w-10 h-10 rounded-full border border-gray-200 bg-white items-center justify-center'
              onPress={handleIncreaseMembers}
            >
              <Ionicons name='add' size={20} color='#374151' />
            </TouchableOpacity>
          </View>
        </View>

        {/* 날짜 수정 */}
        <View className='px-5 mb-6'>
          <Text className='text-[15px] font-semibold text-gray-900 mb-3'>
            시작 날짜
          </Text>
          <TouchableOpacity
            className='bg-white rounded-xl border border-gray-200'
            onPress={showDatePickerModal}
          >
            <View className='flex-row items-center p-4'>
              <Ionicons name='calendar-outline' size={20} color='#374151' />
              <View className='flex-1 ml-3'>
                <Text className='text-[12px] text-gray-500 mb-0.5'>
                  여행 날짜
                </Text>
                <Text className='text-[15px] text-gray-900 font-semibold'>
                  {formatDate(selectedDate)}
                </Text>
              </View>
              <Ionicons name='chevron-forward' size={20} color='#999' />
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* DateTimePicker */}
      {showDatePicker && (
        <DateTimePicker
          value={selectedDate}
          mode='date'
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
          minimumDate={new Date()}
        />
      )}

      <BottomCTA label='수정 완료' onPress={handleSaveChanges} loading={isUpdating} />
    </View>
  );
};

const EditRecruitmentScreen: React.FC = () => {
  const { id } = useLocalSearchParams<{ id: string }>();

  if (!id) {
    return (
      <View className='flex-1 bg-white items-center justify-center'>
        <Text className='text-gray-500 text-lg'>여행 ID가 없습니다.</Text>
      </View>
    );
  }

  return (
    <CustomSafeAreaView>
      <CustomKeyboardAvoidingView>
        <SessionDetailsProvider id={id}>
          <EditRecruitmentContent />
        </SessionDetailsProvider>
      </CustomKeyboardAvoidingView>
    </CustomSafeAreaView>
  );
};

export default EditRecruitmentScreen;
