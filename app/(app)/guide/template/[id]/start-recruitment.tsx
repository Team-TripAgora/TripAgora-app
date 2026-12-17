import CustomKeyboardAvoidingView from '@/components/CustomKeyboardAvoidingView';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import BottomCTA from '@/components/common/BottomCTA';
import { REGION_ID_TO_NAME_MAP } from '@/constants/Regions';
import { TemplateDetailsProvider } from '@/contexts/TemplateDetailsProvider';
import { useTemplateDetails } from '@/hooks/templates/useTemplateDetails';
import { createSession } from '@/services/sessions';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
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

const StartRecruitmentContent: React.FC = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();

  // 템플릿 상세 정보 가져오기
  const { title, regionIds, imageUrls, itineraries, refetch } =
    useTemplateDetails();

  // regionIds를 지역명으로 변환
  const regionNames =
    (regionIds ?? []).map((id) => REGION_ID_TO_NAME_MAP[id]).filter(Boolean).join(', ') ||
    '지역 정보 없음';

  // 컴포넌트 마운트 시 템플릿 데이터 가져오기
  useEffect(() => {
    if (id) {
      refetch();
    }
  }, [id, refetch]);

  // 시작 일자만 백에 보내면 종료 일자는 알아서 처리된다고 합니다.
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [memberCount, setMemberCount] = useState(4);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [hasImageError, setHasImageError] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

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

  const handleStartRecruitment = async () => {
    if (!id) {
      showErrorToast('여행 계획 정보를 불러오지 못했어요.');
      return;
    }

    // 날짜 유효성 검사
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
      showErrorToast('시작일은 오늘 이후로 골라 주세요.');
      return;
    }

    setIsCreating(true);

    try {
      const templateId = parseInt(id);
      const startDate = formatDateForAPI(selectedDate);

      const sessionId = await createSession(templateId, memberCount, startDate);

      if (sessionId) {
        showSuccessToast();

        // 성공 시 세션 목록 페이지로 이동
        router.replace('/guide/session');
      } else {
        throw new Error('세션 생성에 실패했습니다.');
      }
    } catch (error) {
      console.error('모집 시작 에러:', error);
      showErrorToast(errorReason(error));
    } finally {
      setIsCreating(false);
    }
  };

  const formatDate = (date: Date) => {
    return `${date.getMonth() + 1}월 ${date.getDate()}일`;
  };

  // 템플릿 일정 정보를 기반으로 총 일수 계산
  const calculateTotalDays = () => {
    if (!itineraries || Object.keys(itineraries).length === 0) {
      return 1; // 일정이 없으면 기본값 1일
    }
    const dayNumbers = Object.keys(itineraries).map(Number);
    return Math.max(...dayNumbers);
  };

  // 시작일을 기준으로 종료일 계산
  const calculateEndDate = (startDate: Date) => {
    const totalDays = calculateTotalDays();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + totalDays - 1);
    return endDate;
  };

  const formatDateRange = (startDate: Date, endDate: Date) => {
    const totalDays = calculateTotalDays();
    if (startDate.getTime() === endDate.getTime()) {
      return `${formatDate(startDate)} (${totalDays}일)`;
    }
    return `${formatDate(startDate)} - ${formatDate(endDate)} (${totalDays}일)`;
  };

  const formatDateForAPI = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const showErrorToast = (message: string) => {
    Toast.show({
      type: 'error',
      text1: '모집을 시작하지 못했어요',
      text2: message,
    });
  };

  const showSuccessToast = () => {
    Toast.show({
      type: 'success',
      text1: '모집을 시작했어요',
      text2: '이제 여행객이 참여 신청할 수 있어요.',
    });
  };

  return (
    <View className='flex-1 bg-white'>
      <ScreenHeader title='모집 시작하기' />
      <ScrollView
        className='flex-1'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {/* 메인 제목 */}
        <View className='px-5 mb-5 pt-5'>
          <Text className='text-[20px] font-bold text-gray-900'>
            이 여행으로 모집을 시작해요
          </Text>
        </View>

        {/* 여행 정보 섹션 */}
        <View className='px-5 mb-5'>
          <View className='flex-row items-center bg-gray-50 rounded-xl p-3'>
            <View className='w-16 h-16 rounded-lg mr-3 overflow-hidden'>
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
              <Text className='text-[16px] font-semibold text-gray-900 mb-1' numberOfLines={2}>
                {title?.trim() || '제목 없음'}
              </Text>
              <View className='flex-row items-center'>
                <Ionicons name='location-outline' size={14} color='#9CA3AF' />
                {/* 지역이 많아도 카드 밖으로 밀려나지 않게 한 줄로 자른다 */}
                <Text className='flex-1 text-[13px] text-gray-500 ml-1' numberOfLines={1}>
                  {regionNames}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 모집 인원 설정 */}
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

        {/* 날짜 설정 */}
        <View className='px-5 mb-6'>
          <Text className='text-[15px] font-semibold text-gray-900 mb-3'>
            시작 날짜 설정하기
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
                  {formatDateRange(
                    selectedDate,
                    calculateEndDate(selectedDate)
                  )}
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

      <BottomCTA label='모집 시작하기' onPress={handleStartRecruitment} loading={isCreating} />
    </View>
  );
};

const StartRecruitmentScreen: React.FC = () => {
  const { id } = useLocalSearchParams<{ id?: string }>();

  if (!id) {
    return null;
  }

  return (
    <CustomSafeAreaView>
      <CustomKeyboardAvoidingView>
        <TemplateDetailsProvider id={id}>
          <StartRecruitmentContent />
        </TemplateDetailsProvider>
      </CustomKeyboardAvoidingView>
    </CustomSafeAreaView>
  );
};

export default StartRecruitmentScreen;
