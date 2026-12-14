import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import GuideItineraryList from '@/components/guide/template/GuideItineraryList';
import {
  InteractiveMapView,
  InteractiveMapViewRef,
} from '@/components/map/InteractiveMapView';
import { useTemplateDetails } from '@/hooks/templates/useTemplateDetails';
import { setTemplateItineraries } from '@/services/templates';
import { TemplateItinerary } from '@/types/templates';
import { flattenItineraries } from '@/utils/Itineraries';
import { Ionicons } from '@expo/vector-icons';
import { toItineraryMarkers } from '@/components/map/itineraryMarkers';
import {
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

/**
 * 여행 템플릿의 상세 일정 목록을 편집하는 화면입니다.
 * 일정을 추가, 수정, 삭제하고 전체 변경사항을 저장할 수 있습니다.
 */
const EditTemplateItinerariesScreen: React.FC = () => {
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [isSaving, setIsSaving] = useState(false);
  const [selectedItineraryId, setSelectedItineraryId] = useState<number | null>(
    null
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const mapViewRef = useRef<InteractiveMapViewRef>(null);
  const initialItinerariesSnapshotRef = useRef<string | null>(null);
  const allowNavigationRef = useRef(false);
  const insets = useSafeAreaInsets();

  // useTemplateDetails 훅에서 여정 데이터 및 관리 함수들을 가져옵니다.
  const {
    itineraries,
    day,
    deleteItinerary,
    addItinerary,
    setDay,
    isLoading,
    addDay: appendDay,
  } = useTemplateDetails();

  const handleMarkerClick = (markerIdentifier: string) => {
    const clickedId = parseInt(markerIdentifier, 10);
    if (!isNaN(clickedId)) {
      setSelectedItineraryId(clickedId);
    }
  };

  const serializeItineraries = useCallback(
    (data: Record<number, TemplateItinerary[]>) => {
      const days = Object.keys(data)
        .map(Number)
        .filter((value) => Number.isFinite(value))
        .sort((a, b) => a - b);

      const flattened = flattenItineraries(data)
        .map((item) => ({
          ...item,
          startTime: item.startTime ?? '',
        }))
        .sort((a, b) => {
          if (a.day !== b.day) {
            return a.day - b.day;
          }
          const timeComparison = a.startTime.localeCompare(b.startTime);
          if (timeComparison !== 0) {
            return timeComparison;
          }
          return (a.id ?? 0) - (b.id ?? 0);
        });

      return JSON.stringify({ days, items: flattened });
    },
    []
  );

  const serializedCurrentItineraries = useMemo(
    () => serializeItineraries(itineraries),
    [itineraries, serializeItineraries]
  );

  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (initialItinerariesSnapshotRef.current === null) {
      initialItinerariesSnapshotRef.current = serializedCurrentItineraries;
      setHasUnsavedChanges(false);
      return;
    }

    setHasUnsavedChanges(
      initialItinerariesSnapshotRef.current !== serializedCurrentItineraries
    );
  }, [isLoading, serializedCurrentItineraries]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (event) => {
      if (allowNavigationRef.current || !hasUnsavedChanges || isSaving) {
        return;
      }

      event.preventDefault();

      Alert.alert(
        '저장되지 않은 변경 사항',
        '변경 내용을 저장하지 않고 나가시겠어요?',
        [
          { text: '취소', style: 'cancel' },
          {
            text: '나가기',
            style: 'destructive',
            onPress: () => {
              allowNavigationRef.current = true;
              navigation.dispatch(event.data.action);
            },
          },
        ]
      );
    });

    return unsubscribe;
  }, [navigation, hasUnsavedChanges, isSaving]);

  /**
   * 선택된 일정 항목의 편집 화면으로 이동합니다.
   * @param item - 수정할 일정 항목 객체
   */
  const handleUpdate = (item: TemplateItinerary) => {
    // id 충돌을 피하기 위해 item의 id를 itineraryId로 명시적으로 전달
    const { id: itineraryId, ...restOfItem } = item;
    router.push({
      pathname: '/(app)/guide/template/[id]/edit-itinerary',
      params: {
        id, // URL 경로의 [id]를 채우기 위한 템플릿 ID
        itineraryId: itineraryId.toString(), // 수정할 아이템의 ID
        ...restOfItem, // 나머지 아이템 정보
      },
    });
  };

  /**
   * 선택된 일정 항목을 로컬 상태에서 삭제합니다.
   * @param itineraryId - 삭제할 일정 항목의 ID
   */
  const handleDelete = (itineraryId: number) => {
    console.log('Delete item:', itineraryId);
    deleteItinerary(itineraryId);
  };

  /**
   * 일정 항목을 터치했을 때 지도를 해당 위치로 이동시킵니다.
   * @param item - 터치된 일정 항목
   */
  const handleItemPress = (item: TemplateItinerary) => {
    setSelectedItineraryId(item.id);
    if (item.latitude && item.longitude) {
      mapViewRef.current?.animateCameraTo({
        latitude: item.latitude,
        longitude: item.longitude,
        zoom: 16,
      });
    }
  };

  /**
   * 새로운 빈 일정 항목을 로컬 상태에 추가하고, 해당 항목의 편집 화면으로 즉시 이동합니다.
   */
  const handleAdd = () => {
    const newItinerary: TemplateItinerary = {
      day: day, // 현재 선택된 day에 추가하도록 수정
      location: '서울시청',
      content: '',
      startTime: '00:00',
      latitude: 37.5665,
      longitude: 126.978,
      id: Date.now(), // 임시 ID
    };

    addItinerary(newItinerary);

    // id 충돌을 피하기 위해 newItinerary의 id를 itineraryId로 명시적으로 전달
    const { id: itineraryId, ...rest } = newItinerary;
    router.push({
      pathname: '/(app)/guide/template/[id]/edit-itinerary',
      params: {
        id, // URL 경로의 [id]를 채우기 위한 템플릿 ID
        itineraryId: itineraryId.toString(), // 새 아이템의 임시 ID
        ...rest,
      },
    });
  };

  const handleAddDay = () => {
    appendDay();
    setSelectedItineraryId(null);
  };

  /**
   * 현재까지의 모든 일정 변경사항(추가, 수정, 삭제)을 서버에 일괄 저장합니다.
   */
  const handleSave = async () => {
    setIsSaving(true);
    try {
      const newItineraries: TemplateItinerary[] =
        flattenItineraries(itineraries);

      const result = await setTemplateItineraries(+id, newItineraries);

      if (result?.success) {
        initialItinerariesSnapshotRef.current =
          serializeItineraries(itineraries);
        setHasUnsavedChanges(false);
        allowNavigationRef.current = true;
        router.back();
      } else {
        // 에러가 발생한 경우 - 이전 화면으로 돌아가지 않음
        Toast.show({
          type: 'error',
          text1: '일정 저장 실패',
          text2: result?.error || '일정 저장 중 오류가 발생했습니다.',
        });
      }
    } catch (error) {
      console.error(error);
      Toast.show({
        type: 'error',
        text1: '일정 저장 실패',
        text2: '일정 저장 중 오류가 발생했습니다.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // `itineraries` 객체에서 day 목록을 추출하고 정렬합니다.
  const availableDays = Object.keys(itineraries)
    .map(Number)
    .sort((a, b) => a - b);

  // 그날 일정을 시간순으로
  const dayItineraries = useMemo(
    () =>
      [...(itineraries[day] ?? [])].sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
      ),
    [itineraries, day]
  );

  // 날짜를 바꾸거나 일정이 바뀌면 그날 일정이 모두 보이게 지도를 맞춘다
  useEffect(() => {
    mapViewRef.current?.fitPoints(dayItineraries);
  }, [dayItineraries]);

  const clusterMarkers = useMemo(
    () => toItineraryMarkers(dayItineraries, selectedItineraryId),
    [dayItineraries, selectedItineraryId]
  );

  const cameraPosition = useMemo(
    () => ({
      latitude: 37.5665,
      longitude: 126.978,
      zoom: 10,
    }),
    []
  );

  // FlatList의 헤더 컴포넌트
  const ListHeader = (
    <>
      <View className='w-[100%] h-[300px] bg-secondary justify-center items-center'>
        <InteractiveMapView
          ref={mapViewRef}
          cameraPosition={cameraPosition}
          clusterMarkers={clusterMarkers}
          options={{
            drawPath: true,
          }}
          onMarkerClick={handleMarkerClick}
        />
      </View>

      <View className='bg-white mb-0'>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName='flex-row py-[16px] px-[20px]'
        >
          {availableDays.map((dayNumber) => (
            <TouchableOpacity
              key={dayNumber}
              className={day === dayNumber ? 'py-[10px] px-[20px] rounded-[25px] border-primary border-[1px] mr-[12px] bg-primary' : 'py-[10px] px-[20px] rounded-[25px] border-lightgray border-[1px] mr-[12px]'}
              onPress={() => setDay(dayNumber)}
            >
              <Text
                className={day === dayNumber ? 'text-[16px] text-white' : 'text-[16px] text-primary'}
              >
                {dayNumber}일차
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            className='py-[10px] px-[20px] rounded-[25px] border-primary border-[1px] mr-[12px] flex-row items-center border-dashed'
            onPress={handleAddDay}
          >
            <Ionicons name='add' size={16} color='#5B67F5' />
            <Text className='text-[16px] text-primary font-semibold ml-[6px]'>일차 추가</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
      <Text className='text-[18px] font-bold text-[#111827] px-[20px] pt-[8px] pb-[12px] mb-[12px] bg-white'>상세 일정</Text>
    </>
  );

  return (
    <CustomSafeAreaView style={{ paddingBottom: insets.bottom }}>
      <View>
        <View className='flex-row items-center justify-between px-[20px] pt-[12px] pb-[10px] bg-white border-b-[1px] border-b-[#E9E9E9]'>
          <TouchableOpacity
            className='mr-[10px]'
            onPress={() => router.back()}
            disabled={isSaving}
          >
            <Ionicons name='arrow-back' size={24} color='#000' />
          </TouchableOpacity>
          <Text className='text-[18px] font-bold text-[#111827]'>여행 일정 편집하기</Text>
          <TouchableOpacity
            className='ml-[10px]'
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color='#5B67F5' />
            ) : (
              <Text className='text-[18px] font-bold text-primary'>저장</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* 선택된 날짜(day)에 해당하는 일정을 표시합니다. */}
        {/* 데이터가 없는 경우를 대비해 '|| []'를 추가하여 안정성을 높입니다. */}
        <GuideItineraryList
          itineraries={itineraries[day] || []}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onItemPress={handleItemPress}
          ListHeaderComponent={ListHeader}
          contentContainerStyle={{ paddingBottom: 100 }}
          selectedItineraryId={selectedItineraryId}
        />

        <View className='absolute bottom-0 left-0 right-0 px-[20px] py-[20px] bg-[#F9FAFB]'>
          <TouchableOpacity
            className='flex-row items-center justify-center bg-primary rounded-[12px] py-[16px] px-[20px] border-t-[1px] border-t-[#E9E9E9]'
            onPress={handleAdd}
          >
            <Ionicons name='add-circle' size={24} color='#fff' />
            <Text className='text-[16px] text-white font-semibold ml-[8px]'>일정 추가</Text>
          </TouchableOpacity>
        </View>
      </View>
    </CustomSafeAreaView>
  );
};


export default EditTemplateItinerariesScreen;
