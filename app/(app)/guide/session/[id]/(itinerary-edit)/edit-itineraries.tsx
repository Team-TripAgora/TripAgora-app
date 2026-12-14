import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import GuideItineraryList from '@/components/guide/template/GuideItineraryList';
import {
  InteractiveMapView,
  InteractiveMapViewRef,
} from '@/components/map/InteractiveMapView';
import { useSessionItineraryEditor } from '@/hooks/sessions/useSessionItineraryEditor';
import { setSessionItineraries } from '@/services/sessions';
import { TemplateItinerary } from '@/types/templates';
import { flattenItineraries } from '@/utils/Itineraries';
import { Ionicons } from '@expo/vector-icons';
import { toItineraryMarkers } from '@/components/map/itineraryMarkers';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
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

const EditSessionItinerariesScreen: React.FC = () => {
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

  const {
    itineraries,
    day,
    deleteItinerary,
    addItinerary,
    setDay,
    isLoading,
    addDay: appendDay,
  } = useSessionItineraryEditor();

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

  const handleUpdate = (item: TemplateItinerary) => {
    const { id: itineraryId, ...restOfItem } = item;
    router.push({
      pathname: '/guide/session/[id]/edit-itinerary',
      params: {
        id,
        itineraryId: itineraryId.toString(),
        ...restOfItem,
      },
    });
  };

  const handleDelete = (itineraryId: number) => {
    deleteItinerary(itineraryId);
  };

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

  const handleAdd = () => {
    const newItinerary: TemplateItinerary = {
      day: day,
      location: '서울시청',
      content: '',
      startTime: '00:00',
      latitude: 37.5665,
      longitude: 126.978,
      id: Date.now(),
    };

    addItinerary(newItinerary);

    const { id: itineraryId, ...rest } = newItinerary;
    router.push({
      pathname: '/guide/session/[id]/edit-itinerary',
      params: {
        id,
        itineraryId: itineraryId.toString(),
        ...rest,
      },
    });
  };

  const handleAddDay = () => {
    appendDay();
    setSelectedItineraryId(null);
  };

  const handleSave = async () => {
    if (!id) {
      return;
    }
    setIsSaving(true);
    try {
      const numericId = Number(id);
      if (Number.isNaN(numericId)) {
        throw new Error('세션 ID가 올바르지 않습니다.');
      }

      const newItineraries: TemplateItinerary[] =
        flattenItineraries(itineraries);

      const result = await setSessionItineraries(
        numericId,
        newItineraries.map(({ id: _, ...rest }) => rest)
      );

      if (result?.success) {
        initialItinerariesSnapshotRef.current =
          serializeItineraries(itineraries);
        setHasUnsavedChanges(false);
        allowNavigationRef.current = true;
        router.back();
      } else {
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


export default EditSessionItinerariesScreen;
