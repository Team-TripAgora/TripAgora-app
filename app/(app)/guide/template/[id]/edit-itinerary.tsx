import CustomKeyboardAvoidingView from '@/components/CustomKeyboardAvoidingView';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import { InteractiveMapView } from '@/components/map/InteractiveMapView';
import { useTemplateDetails } from '@/hooks/templates/useTemplateDetails';
import { TemplateItinerary } from '@/types/templates';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Dimensions,
  LayoutAnimation,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenHeader from '@/components/common/ScreenHeader';

// Enable LayoutAnimation for Android
if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type ItineraryParamProps = {
  day: string;
  location: string;
  content: string;
  startTime: string;
  latitude: string;
  longitude: string;
  itineraryId: string;
};

const EditTemplateItineraryScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<ItineraryParamProps>();
  const { updateItinerary, setDay } = useTemplateDetails();
  const insets = useSafeAreaInsets();

  const parseDay = (dayParam?: string) => {
    const parsed = parseInt(dayParam ?? '', 10);
    return isNaN(parsed) || parsed < 1 ? 1 : parsed;
  };

  const [location, setLocation] = useState(params.location || '');
  // 빠진 칸은 토스트 대신 그 자리에 빨간 글씨로 알린다 (시간·일차는 기본값이 있어 사실상 장소만 빈다)
  const [locationError, setLocationError] = useState(false);
  const dayValue = useMemo(() => parseDay(params.day), [params.day]);
  const [content, setContent] = useState(params.content || '');
  const [startTime, setStartTime] = useState(params.startTime || '09:00');
  const [latitude, setLatitude] = useState(params.latitude || '37.5665');
  const [longitude, setLongitude] = useState(params.longitude || '126.9780');

  const [isMapExpanded, setIsMapExpanded] = useState(false);

  const cameraPosition = useMemo(
    () => ({
      latitude: parseFloat(latitude) || 37.5665,
      longitude: parseFloat(longitude) || 126.978,
      zoom: 16,
    }),
    [latitude, longitude]
  );

  const clusterMarkers = useMemo(
    () => [
      {
        identifier: 'my-location',
        latitude: parseFloat(latitude) || 37.5665,
        longitude: parseFloat(longitude) || 126.978,
      },
    ],
    [latitude, longitude]
  );

  useEffect(() => {
    const backAction = () => {
      if (isMapExpanded) {
        toggleMapExpansion(false);
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction
    );

    return () => backHandler.remove();
  }, [isMapExpanded]);

  const parseStartTime = (timeStr: string) => {
    if (!timeStr) {
      const d = new Date();
      d.setHours(9);
      d.setMinutes(0);
      return d;
    }
    const [hours, minutes] = timeStr.split(':').map(Number);
    const date = new Date();
    if (!isNaN(hours) && !isNaN(minutes)) {
      date.setHours(hours);
      date.setMinutes(minutes);
    }
    return date;
  };

  const [date, setDate] = useState(parseStartTime(params.startTime));
  const [showPicker, setShowPicker] = useState(false);

  const onTimeChange = (event: any, selectedDate?: Date) => {
    setShowPicker(Platform.OS === 'ios');
    if (selectedDate) {
      setDate(selectedDate);
      const hours = selectedDate.getHours().toString().padStart(2, '0');
      const minutes = selectedDate.getMinutes().toString().padStart(2, '0');
      setStartTime(`${hours}:${minutes}`);
    }
  };

  const handleEditSchedule = () => {
    if (!dayValue || !location || !startTime || !latitude || !longitude) {
      setLocationError(true);
      return;
    }
    const newSchedule: TemplateItinerary = {
      id: +params.itineraryId,
      day: dayValue,
      location: location,
      content: content,
      startTime: startTime,
      latitude: +latitude,
      longitude: +longitude,
    };

    updateItinerary(newSchedule);
    setDay(newSchedule.day);
    router.back();
  };

  const toggleMapExpansion = (expand: boolean) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsMapExpanded(expand);
  };

  const handlePlaceSelect = (place: {
    name: string;
    latitude: number;
    longitude: number;
  }) => {
    setLatitude(place.latitude.toString());
    setLongitude(place.longitude.toString());
    setLocation(place.name);
    setLocationError(false);
    toggleMapExpansion(false);
  };

  // 헤더 높이를 고려한 keyboardVerticalOffset 계산 (헤더: paddingTop 12 + paddingBottom 10 + 아이콘/텍스트 높이 약 30)
  const headerHeight = 52;
  const keyboardVerticalOffset =
    Platform.OS === 'ios' ? insets.top + headerHeight : headerHeight;

  return (
    <CustomSafeAreaView edges={['top', 'left', 'right', 'bottom']}>
      <CustomKeyboardAvoidingView
        keyboardVerticalOffset={keyboardVerticalOffset}
      >
        <View className='flex-1 bg-white'>
          {!isMapExpanded && (
            <ScreenHeader title='일정 수정' actionText='저장' onAction={handleEditSchedule} />
          )}

          <View
            className={isMapExpanded ? 'absolute inset-0 bg-secondary z-[10]' : 'w-[100%] h-[35%] bg-secondary mb-[20px]'}
            style={isMapExpanded ? { width: screenWidth, height: screenHeight } : undefined}
          >
            <InteractiveMapView
              cameraPosition={cameraPosition}
              clusterMarkers={clusterMarkers}
              options={{
                searchBar: isMapExpanded,
                currentLocationButton: true,
              }}
              onPlaceSelect={handlePlaceSelect}
            />

            {/* This overlay captures the press to expand, only when not expanded */}
            {!isMapExpanded && (
              <TouchableOpacity
                className='absolute inset-0 bg-transparent'
                onPress={() => toggleMapExpansion(true)}
              />
            )}

            {isMapExpanded && (
              <View
                className='flex-1 justify-between pt-[40px]'
                pointerEvents='box-none'
              >
                <TouchableOpacity
                  onPress={() => toggleMapExpansion(false)}
                  className='absolute top-[50px] right-[20px] bg-[rgba(0,0,0,0.5)] rounded-[20px] w-[40px] h-[40px] justify-center items-center z-[20]'
                >
                  <Ionicons name='close' size={28} color='#fff' />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {!isMapExpanded && (
            <ScrollView
              contentContainerClassName='px-[20px] pt-[20px] pb-[20px]'
              keyboardShouldPersistTaps='handled'
              keyboardDismissMode='interactive'
            >
              {/* 일차는 고칠 수 없는 정보라 작은 배지로만 */}
              <View className='self-start flex-row items-center h-[28px] px-[10px] rounded-full bg-[#EEF0FF] mb-[16px]'>
                <Ionicons name='calendar-outline' size={14} color='#5B67F5' />
                <Text className='text-[13px] font-semibold text-primary ml-[4px]'>{dayValue}일차</Text>
              </View>

              <View className='mb-[20px]'>
                <Text className='text-[14px] font-semibold mb-[8px] text-gray-900'>장소</Text>
                {/* 칸을 눌러도 지도를 펼쳐 장소를 고를 수 있게 */}
                <TouchableOpacity
                  className={`flex-row items-center h-[48px] bg-gray-50 rounded-xl px-[14px] border ${locationError ? 'border-red-500' : 'border-transparent'}`}
                  onPress={() => toggleMapExpansion(true)}
                  activeOpacity={0.7}
                >
                  <Ionicons name='location-outline' size={18} color='#6B7280' style={{ marginRight: 8 }} />
                  <Text
                    className={`flex-1 text-[15px] ${location ? 'text-gray-900' : 'text-gray-400'}`}
                    numberOfLines={1}
                    ellipsizeMode='tail'
                  >
                    {location || '눌러서 지도에서 장소를 골라 주세요'}
                  </Text>
                  <Ionicons name='chevron-forward' size={16} color='#9CA3AF' />
                </TouchableOpacity>
                {locationError && (
                  <Text className='text-[12px] text-red-500 mt-[6px]'>
                    지도에서 장소를 골라 주세요
                  </Text>
                )}
              </View>

              <View className='mb-[20px]'>
                <Text className='text-[14px] font-semibold mb-[8px] text-gray-900'>일정 내용</Text>
                <TextInput
                  value={content}
                  onChangeText={setContent}
                  placeholder='설명을 입력하세요'
                  placeholderTextColor={'#9CA3AF'}
                  className='bg-gray-50 rounded-xl px-[14px] py-[12px] text-[15px] text-gray-900 min-h-[100px]'
                  multiline
                  textAlignVertical='top'
                />
              </View>

              <View className='mb-[20px]'>
                <Text className='text-[14px] font-semibold mb-[8px] text-gray-900'>시작 시간</Text>
                <TouchableOpacity
                  onPress={() => setShowPicker(true)}
                  className='bg-gray-50 rounded-xl px-[14px] h-[48px] justify-center'
                >
                  <View className='flex-row justify-between items-center'>
                    <Text className='text-[15px] text-gray-900'>
                      {startTime.substring(0, 5)}
                    </Text>
                    <Ionicons name='time-outline' size={18} color='#6B7280' />
                  </View>
                </TouchableOpacity>
                {showPicker && (
                  <DateTimePicker
                    value={date}
                    mode={'time'}
                    is24Hour={true}
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={onTimeChange}
                  />
                )}
              </View>
            </ScrollView>
          )}
        </View>
      </CustomKeyboardAvoidingView>
    </CustomSafeAreaView>
  );
};


export default EditTemplateItineraryScreen;
