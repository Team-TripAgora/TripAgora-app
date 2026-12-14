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
import Toast from 'react-native-toast-message';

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
      Toast.show({
        type: 'error',
        text1: '모든 필드를 채워주세요.',
      });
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
    toggleMapExpansion(false);
  };

  // 헤더 높이를 고려한 keyboardVerticalOffset 계산 (헤더: paddingTop 12 + paddingBottom 10 + 아이콘/텍스트 높이 약 30)
  const headerHeight = 52;
  const keyboardVerticalOffset =
    Platform.OS === 'ios' ? insets.top + headerHeight : headerHeight;

  return (
    <CustomSafeAreaView>
      <CustomKeyboardAvoidingView
        keyboardVerticalOffset={keyboardVerticalOffset}
      >
        <View className='flex-1 bg-white'>
          {!isMapExpanded && (
            <View className='flex-row items-center justify-between px-[20px] pt-[12px] pb-[10px] border-b-[1px] border-b-[#E9E9E9]'>
              <TouchableOpacity
                className='mr-[10px]'
                onPress={() => router.back()}
              >
                <Ionicons name='arrow-back' size={24} color='#000' />
              </TouchableOpacity>
              <Text className='text-[20px] font-bold'>일정 수정</Text>
              <TouchableOpacity
                className='ml-[10px]'
                onPress={handleEditSchedule}
              >
                <Text className='text-[18px] font-bold text-primary'>저장</Text>
              </TouchableOpacity>
            </View>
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
              <View className='flex-row items-center justify-between mb-[24px] gap-[16px]'>
                <View className='shrink-0'>
                  <View className='flex-row items-center self-start px-[16px] py-[10px] rounded-[14px] bg-transparent border-[1px] border-[#C5CCFF]'>
                    <Ionicons
                      name='calendar-outline'
                      size={18}
                      color='#5B67F5'
                      style={{ marginRight: 8 }}
                    />
                    <Text className='text-[14px] font-semibold text-primary tracking-[0.2px]'>{dayValue}일차</Text>
                  </View>
                </View>
                <View className='flex-1 flex-row items-center px-[16px] py-[10px] rounded-[14px] bg-transparent border-[1px] border-[#C5CCFF]'>
                  <Ionicons
                    name='location-outline'
                    size={18}
                    color='#5B67F5'
                    style={{ marginRight: 8 }}
                  />
                  <Text className='text-[14px] font-semibold text-primary mr-[8px] tracking-[0.2px]'>장소</Text>
                  <Text
                    className='flex-1 text-[14px] font-medium text-[#1E1E1E] tracking-[0.2px]'
                    numberOfLines={1}
                    ellipsizeMode='tail'
                  >
                    {location || '장소를 선택하세요'}
                  </Text>
                </View>
              </View>

              <View className='mb-[20px]'>
                <Text className='text-[14px] font-semibold mb-[8px] text-black'>일정 내용</Text>
                <TextInput
                  value={content}
                  onChangeText={setContent}
                  placeholder='설명을 입력하세요'
                  placeholderTextColor={'#9A9A9A'}
                  className='border-[1px] border-[#E5E5E5] rounded-[8px] px-[12px] py-[12px] text-[14px] text-black bg-white min-h-[100px]'
                  multiline
                  textAlignVertical='top'
                />
              </View>

              <View className='mb-[20px]'>
                <Text className='text-[14px] font-semibold mb-[8px] text-black'>시작 시간</Text>
                <TouchableOpacity
                  onPress={() => setShowPicker(true)}
                  className='border-[1px] border-[#E5E5E5] rounded-[8px] px-[12px] py-[12px] text-[14px] text-black bg-white'
                >
                  <View className='flex-row justify-between items-center'>
                    <Text className='text-[14px] text-black'>
                      {startTime.substring(0, 5)}
                    </Text>
                    <Ionicons name='time-outline' size={20} color='#5B67F5' />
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
