import CustomKeyboardAvoidingView from '@/components/CustomKeyboardAvoidingView';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import MultipleImagePicker from '@/components/ui/MultipleImagePicker';
import { REGION_ID_TO_NAME_MAP } from '@/constants/Regions';
import { TAG_ID_TO_NAME_MAP } from '@/constants/Tags';
import { useTemplateDetails } from '@/hooks/templates/useTemplateDetails';
import {
  deleteTemplate,
  setTemplateContent,
  setTemplateImageUrls,
  setTemplateTitle,
} from '@/services/templates';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

/**
 * 특정 여행 템플릿의 모든 상세 정보를 보여주는 화면입니다.
 * 제목, 소개, 지역, 태그, 일정 등을 확인하고 각 항목의 편집 화면으로 이동하는 기능을 제공합니다.
 */
const ProductDetailScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id: string }>();

  const {
    title,
    content,
    regionIds,
    tagIds,
    imageUrls,
    setTitle,
    setContent,
    setImageUrls,
    itineraries,
    isLoading,
    refetch,
  } = useTemplateDetails();

  // 로딩 상태 추가
  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const [isSavingContent, setIsSavingContent] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);

  // 이미지 뷰어 상태
  const [isImageViewerVisible, setIsImageViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  // 이미지 캐러셀 상태
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [scrollViewRef, setScrollViewRef] = useState<ScrollView | null>(null);
  const screenWidth = Dimensions.get('window').width;

  // Local title and description
  const [localTitle, setLocalTitle] = useState<string>(title);
  const [localContent, setLocalContent] = useState<string>(content);

  // 초기 로딩과 새로고침을 구분하기 위한 변수
  // 데이터가 전혀 없을 때의 로딩만 전체 화면 로딩으로 간주
  const isInitialLoading = isLoading && Object.keys(itineraries).length === 0;

  const availableDays = useMemo(
    () =>
      Object.entries(itineraries)
        .filter(([, items]) => Array.isArray(items) && items.length > 0)
        .map(([day]) => Number(day))
        .sort((a, b) => a - b),
    [itineraries]
  );

  const [selectedDay, setSelectedDay] = useState<number | null>(
    availableDays.length > 0 ? availableDays[0] : null
  );

  useEffect(() => {
    setLocalTitle(title);
    setLocalContent(content);
  }, [title, content]);

  useEffect(() => {
    if (availableDays.length === 0) {
      setSelectedDay(null);
      return;
    }

    if (selectedDay === null || !availableDays.includes(selectedDay)) {
      setSelectedDay(availableDays[0]);
    }
  }, [availableDays, selectedDay]);

  // 이미지가 변경될 때 현재 인덱스 초기화
  useEffect(() => {
    if (imageUrls.length > 0) {
      setCurrentImageIndex(0);
    }
  }, [imageUrls]);

  // 스크롤 이벤트 핸들러
  const handleMomentumScrollEnd = (event: any) => {
    if (imageUrls.length <= 1) return;

    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / screenWidth);

    setCurrentImageIndex(index);
  };

  // 좌우 스와이프 제스처로 이미지 전환
  const goToNextImage = () => {
    if (imageUrls.length <= 1) return;
    const nextIndex = (currentImageIndex + 1) % imageUrls.length;
    scrollViewRef?.scrollTo({ x: nextIndex * screenWidth, animated: true });
    setCurrentImageIndex(nextIndex);
  };

  const goToPreviousImage = () => {
    if (imageUrls.length <= 1) return;
    const prevIndex =
      currentImageIndex === 0 ? imageUrls.length - 1 : currentImageIndex - 1;
    scrollViewRef?.scrollTo({ x: prevIndex * screenWidth, animated: true });
    setCurrentImageIndex(prevIndex);
  };

  // 이미지 뷰어 열기
  const openImageViewer = (index: number) => {
    setSelectedImageIndex(index);
    setIsImageViewerVisible(true);
  };

  // 이미지 뷰어 닫기
  const closeImageViewer = () => {
    setIsImageViewerVisible(false);
  };

  // 이미지 뷰어 스크롤 이벤트 핸들러
  const handleImageViewerMomentumScrollEnd = (event: any) => {
    if (imageUrls.length <= 1) return;
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / screenWidth);
    setSelectedImageIndex(index);
  };

  useFocusEffect(
    useCallback(() => {
      // The id check is still useful here before refetching
      if (id) {
        refetch();
      }
    }, [id, refetch])
  );

  const _id: number = +id;

  const showErrorToast = (error: unknown) => {
    const message =
      error instanceof Error && typeof error.message === 'string'
        ? error.message
        : '오류가 발생했습니다.';

    Toast.show({
      type: 'error',
      text1: '요청 실패',
      text2: message,
    });
  };

  /**
   * 템플릿 제목의 편집 모드를 토글하고, 편집 완료 시 서버에 변경사항을 저장합니다.
   */
  const handleEditTitle = async () => {
    if (localTitle === title) {
      return;
    }

    setIsSavingTitle(true);
    try {
      await setTemplateTitle(_id, localTitle);
      setTitle(localTitle);
    } catch (error) {
      console.error(error);
      showErrorToast(error);
    } finally {
      console.log(title, localTitle);
      setIsSavingTitle(false);
    }
  };

  /**
   * 템플릿 소개 내용의 편집 모드를 토글하고, 편집 완료 시 서버에 변경사항을 저장합니다.
   */
  const handleEditContent = async () => {
    if (localContent === content) {
      return;
    }

    setIsSavingContent(true);
    try {
      await setTemplateContent(_id, localContent);
      setContent(localContent);
    } catch (error) {
      console.error(error);
      showErrorToast(error);
    } finally {
      setIsSavingContent(false);
    }
  };

  // Location and Tags will navigate to separate edit screens; no local edit state needed

  /**
   * 현재 템플릿을 삭제할지 확인하는 경고창을 띄우고, 확인 시 삭제 API를 호출합니다.
   */
  const handleDeleteTemplate = () => {
    Alert.alert(
      '여행 계획 삭제',
      '정말 여행 계획을 삭제하시겠습니까? \n삭제 후엔 복구할 수 없습니다.',
      [
        {
          text: '취소',
          style: 'cancel',
        },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await deleteTemplate(_id);
              router.back();
            } catch (error) {
              console.error(error);
              showErrorToast(error);
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  const handleSetImages = useCallback(
    async (uris: string[]) => {
      setIsUploadingImages(true);
      try {
        const newImageUrls = await setTemplateImageUrls(_id, uris);
        if (newImageUrls) {
          setImageUrls(newImageUrls);
          console.log(newImageUrls);
          Toast.show({
            type: 'success',
            text1: '이미지가 업로드되었습니다.',
          });
        }
      } catch (error) {
        console.error(error);
        showErrorToast(error);
      } finally {
        setIsUploadingImages(false);
      }
    },
    [_id, setImageUrls]
  );

  const handleOpenCoverImageEditor = useCallback(async () => {
    if (Platform.OS !== 'web') {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('Sorry, we need camera roll permissions to make this work!');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 1,
    });

    if (!result.canceled) {
      const uris = result.assets.map((asset) => asset.uri);
      await handleSetImages(uris);
    } else {
      await handleSetImages([]);
    }
  }, [handleSetImages]);

  if (isInitialLoading) {
    return <FullScreenLoader />;
  }

  return (
    <>
      <CustomKeyboardAvoidingView>
        <View className='flex-1 bg-white'>
          <ScrollView
            contentContainerClassName='pb-[120px]'
            refreshControl={
              <RefreshControl refreshing={isLoading} onRefresh={refetch} />
            }
          >
            <View className='w-[100%] h-[280px] bg-secondary'>
              {/* 배경 이미지 캐러셀 */}
              {imageUrls.length > 0 ? (
                <>
                  <ScrollView
                    ref={setScrollViewRef}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={handleMomentumScrollEnd}
                    className='w-[100%] h-[100%]'
                    decelerationRate='fast'
                    bounces={false}
                  >
                    {imageUrls.map((imageUrl, index) => (
                      <Pressable
                        key={index}
                        className='h-[100%]'
                        style={{ width: screenWidth }}
                        onPress={handleOpenCoverImageEditor}
                      >
                        <Image
                          source={{ uri: imageUrl }}
                          style={{ width: screenWidth, height: '100%' }}
                        />
                      </Pressable>
                    ))}
                  </ScrollView>

                  {/* 좌우 네비게이션 버튼 */}
                  {imageUrls.length > 1 && (
                    <>
                      <TouchableOpacity
                        className='absolute top-[50%] left-[16px] w-[40px] h-[40px] rounded-[20px] bg-[rgba(0,0,0,0.6)] items-center justify-center z-[10]' style={{ transform: [{ translateY: -20 }] }}
                        onPress={goToPreviousImage}
                      >
                        <Ionicons name='chevron-back' size={24} color='#fff' />
                      </TouchableOpacity>
                      <TouchableOpacity
                        className='absolute top-[50%] w-[40px] h-[40px] rounded-[20px] bg-[rgba(0,0,0,0.6)] items-center justify-center z-[10] right-[16px]' style={{ left: undefined, transform: [{ translateY: -20 }] }}
                        onPress={goToNextImage}
                      >
                        <Ionicons
                          name='chevron-forward'
                          size={24}
                          color='#fff'
                        />
                      </TouchableOpacity>
                    </>
                  )}
                </>
              ) : (
                <Pressable
                  className='w-[100%] h-[100%] items-center justify-center bg-[#F3F4F6]'
                  onPress={handleOpenCoverImageEditor}
                >
                  <Ionicons name='image-outline' size={48} color='#9CA3AF' />
                  <Text className='mt-[12px] text-[16px] text-[#9CA3AF] font-medium'>대표 이미지 없음</Text>
                </Pressable>
              )}

              {/* 페이지 인디케이터 */}
              {imageUrls.length > 1 && (
                <View className='absolute bottom-[16px] left-0 right-0 flex-row justify-center items-center'>
                  {imageUrls.map((_, index) => (
                    <View
                      key={index}
                      className={currentImageIndex === index ? 'w-[12px] h-[12px] rounded-[6px] bg-[rgba(255,255,255,0.9)] mx-[4px]' : 'w-[8px] h-[8px] rounded-[4px] bg-[rgba(255,255,255,0.4)] mx-[4px]'}
                    />
                  ))}
                </View>
              )}
            </View>

            <View className='px-[20px] pt-[20px]'>
              <View className='flex-row items-center justify-between'>
                <TextInput
                  value={localTitle}
                  onChangeText={setLocalTitle}
                  className='flex-1 text-[22px] font-bold py-[8px] px-[10px] text-black border-[1px] border-[#E5E5E5] rounded-[8px] bg-white mr-[10px]'
                  placeholder='제목을 입력하세요'
                  placeholderTextColor='#9CA3AF'
                  editable={!isSavingTitle}
                />
                <TouchableOpacity
                  className={`px-[12px] py-[8px] rounded-[6px] bg-[#E6E9FF] border-[1px] border-[#C5CCFF] ${isSavingTitle || localTitle === title ? 'opacity-[0.5]' : ''}`}
                  onPress={handleEditTitle}
                  disabled={isSavingTitle || localTitle === title}
                >
                  {isSavingTitle ? (
                    <ActivityIndicator size='small' />
                  ) : (
                    <Text className='text-primary text-[14px] font-semibold'>저장</Text>
                  )}
                </TouchableOpacity>
              </View>
              <View className='flex-row items-center mt-[6px]'>
                <Ionicons name='location-outline' size={20} color='#6B7280' />
                <Text className='text-[16px] ml-[8px] text-[#6B7280]'>
                  {regionIds
                    .map((regionId) => REGION_ID_TO_NAME_MAP[regionId])
                    .join(', ')}
                </Text>
              </View>
              <View className='flex-row flex-wrap mt-[12px]'>
                {tagIds.map((tagId) => (
                  <View key={tagId} className='border-lightgray border-[1px] rounded-[16px] px-[10px] py-[6px] mr-[8px] mb-[8px]'>
                    <Text className='text-[14px] text-black'>
                      # {TAG_ID_TO_NAME_MAP[tagId]}
                    </Text>
                  </View>
                ))}
              </View>
              <View className='flex-row items-center justify-between gap-[10px] mt-[8px]'>
                <TouchableOpacity
                  className='flex-1 py-[8px] rounded-[8px] items-center justify-center bg-[#E6E9FF] border-[1px] border-[#C5CCFF]'
                  onPress={() =>
                    router.push(`/guide/template/${id}/edit-regions`)
                  }
                >
                  <Text className='text-primary text-[14px] font-semibold'>지역 편집</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  className='flex-1 py-[8px] rounded-[8px] items-center justify-center bg-[#E6E9FF] border-[1px] border-[#C5CCFF]'
                  onPress={() => router.push(`/guide/template/${id}/edit-tags`)}
                >
                  <Text className='text-primary text-[14px] font-semibold'>관심사 편집</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View className='h-[8px] bg-[#F4F4F4] mt-[20px]' />

            <View className='px-[20px] pt-[20px]'>
              <View className='flex-row items-center justify-between'>
                <Text
                  className='text-[20px] font-bold flex-1 mb-0'
                >
                  여행 소개
                </Text>
                <TouchableOpacity
                  className={`px-[12px] py-[8px] rounded-[6px] bg-[#E6E9FF] border-[1px] border-[#C5CCFF] ${isSavingContent || localContent === content ? 'opacity-[0.5]' : ''}`}
                  onPress={handleEditContent}
                  disabled={isSavingContent || localContent === content}
                >
                  {isSavingContent ? (
                    <ActivityIndicator size='small' />
                  ) : (
                    <Text className='text-primary text-[14px] font-semibold'>저장</Text>
                  )}
                </TouchableOpacity>
              </View>
              <TextInput
                value={localContent}
                onChangeText={setLocalContent}
                className='mt-[6px] min-h-[100px] border-[1px] border-[#E5E5E5] rounded-[8px] p-[12px] text-[16px] text-black'
                multiline
                textAlignVertical='top'
                placeholder='여행 소개를 입력하세요'
                placeholderTextColor='#9CA3AF'
                editable={!isSavingContent}
              />
            </View>

            <View className='h-[8px] bg-[#F4F4F4] mt-[20px]' />

            {/* 사진 섹션 */}
            <View className='px-[20px] pt-[20px]'>
              <View className='flex-row items-center justify-between'>
                <Text
                  className='text-[20px] font-bold flex-1 mb-0'
                >
                  사진
                </Text>
                <MultipleImagePicker
                  onImagesSelected={handleSetImages}
                  disabled={isUploadingImages}
                >
                  <View
                    className={`px-[12px] py-[8px] rounded-[6px] bg-[#E6E9FF] border-[1px] border-[#C5CCFF] ${isUploadingImages ? 'opacity-[0.6]' : ''}`}
                  >
                    {isUploadingImages ? (
                      <View
                        className='flex-row items-center'
                      >
                        <ActivityIndicator
                          size='small'
                          color='#5B67F5'
                          className='mr-[8px]'
                        />
                        <Text className='text-primary text-[14px] font-semibold'>업로드 중...</Text>
                      </View>
                    ) : (
                      <Text className='text-primary text-[14px] font-semibold'>편집</Text>
                    )}
                  </View>
                </MultipleImagePicker>
              </View>

              {/* 한 줄에 3개씩 이미지 표시 */}
              {imageUrls.length > 0 ? (
                <View className='flex-row flex-wrap mt-[16px]'>
                  {imageUrls.map((imageUrl, index) => (
                    <TouchableOpacity
                      key={index}
                      className='w-[33.33%] aspect-[1] p-[4px]'
                      onPress={() => openImageViewer(index)}
                    >
                      <Image
                        source={{ uri: imageUrl }}
                        style={{ width: '100%', height: '100%', borderRadius: 8, resizeMode: 'cover' }}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View className='items-center justify-center py-[40px] bg-[#F9FAFB] rounded-[12px] mt-[16px]'>
                  <Ionicons name='images-outline' size={48} color='#9CA3AF' />
                  <Text className='mt-[12px] text-[16px] text-[#9CA3AF] font-medium'>사진을 추가해보세요</Text>
                </View>
              )}
            </View>

            <View className='h-[8px] bg-[#F4F4F4] mt-[20px]' />

            <View className='px-[20px] pt-[20px]'>
              <View className='flex-row items-center justify-between'>
                <Text
                  className='text-[20px] font-bold flex-1 mb-0'
                >
                  일정
                </Text>
                <TouchableOpacity
                  className='px-[12px] py-[8px] rounded-[6px] bg-[#E6E9FF] border-[1px] border-[#C5CCFF]'
                  onPress={() =>
                    router.push(`/guide/template/${id}/edit-itineraries`)
                  }
                >
                  <Text className='text-primary text-[14px] font-semibold'>편집</Text>
                </TouchableOpacity>
              </View>
            </View>

            {availableDays.length === 0 ? (
              <View className='items-center justify-center py-[48px] px-[24px] gap-[8px]'>
                <Ionicons
                  name='calendar-clear-outline'
                  size={40}
                  color='#9CA3AF'
                />
                <Text className='text-[16px] font-semibold text-[#4B5563]'>
                  등록된 일정이 없어요
                </Text>
                <Text className='text-[14px] text-[#9CA3AF] text-center'>
                  편집 버튼을 눌러 일정을 추가해보세요.
                </Text>
              </View>
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName='flex-row py-[10px] bg-white px-[20px]'
                >
                  {availableDays.map((dayNumber) => (
                    <TouchableOpacity
                      key={dayNumber}
                      className={selectedDay === dayNumber ? 'py-[10px] px-[20px] rounded-[25px] border-primary border-[1px] mx-[5px] bg-primary' : 'py-[10px] px-[20px] rounded-[25px] border-lightgray border-[1px] mx-[5px]'}
                      onPress={() => setSelectedDay(dayNumber)}
                    >
                      <Text
                        className={selectedDay === dayNumber ? 'text-[16px] text-white' : 'text-[16px] text-primary'}
                      >
                        {dayNumber}일차
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View className='px-[20px] pt-0'>
                  {(selectedDay !== null ? itineraries[selectedDay] || [] : [])
                    .sort((a, b) => a.startTime.localeCompare(b.startTime))
                    .map((item) => (
                      <View key={item.id} className='flex-row items-start py-[12px]'>
                        <View className='w-[70px]'>
                          <Text className='text-[14px] text-primary font-bold'>
                            {item.startTime.substring(0, 5)}
                          </Text>
                        </View>
                        <View className='flex-1'>
                          <Text className='text-[16px] font-semibold mb-[4px]'>
                            {item.location}
                          </Text>
                          {item.content ? (
                            <Text className='text-[14px] text-[#444] leading-[20px]'>
                              {item.content}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ))}
                </View>
              </>
            )}

            <View className='h-[40px]' />
          </ScrollView>

          {/* Fixed top action bar */}
          <View className='absolute top-[50px] left-[20px] right-[20px] flex-row items-center justify-between' style={{ top: insets.top + 10 }}>
            <TouchableOpacity
              className='w-[40px] h-[40px] rounded-[20px] bg-[rgba(255,255,255,0.9)] items-center justify-center'
              onPress={() => router.back()}
            >
              <Ionicons name='arrow-back' size={24} color='#000' />
            </TouchableOpacity>
            {/** 공유 및 찜 버튼은 여행자 쪽에서 세션을 볼 때 있어야 하는 아이콘입니다.
             * 여행자 쪽에서 보는 양식을 참고하기 위해 추가해 둔 것으로, 이후 여행자 쪽 화면으로 옮길 예정입니다.
             */}
            {/* <View className='flex-row items-center gap-[8px]'>
          <TouchableOpacity className='w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center ml-[8px]'>
            <Ionicons name='share-outline' size={20} color='#000' />
          </TouchableOpacity>
          <TouchableOpacity className='w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center ml-[8px]'>
            <Ionicons name='heart-outline' size={20} color='#000' />
          </TouchableOpacity>
        </View> */}

            {/* 삭제 버튼 */}
            <View className='flex-row items-center gap-[8px]'>
              <TouchableOpacity
                className={`w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center ml-[8px] border-[1px] border-[rgba(255,59,48,0.3)] ${isDeleting ? 'opacity-[0.5]' : ''}`}
                onPress={handleDeleteTemplate}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size='small' color='#FF3B30' />
                ) : (
                  <Ionicons name='trash-outline' size={20} color='#FF3B30' />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* 이미지 뷰어 모달 */}
          <Modal
            visible={isImageViewerVisible}
            transparent={true}
            animationType='fade'
            onRequestClose={closeImageViewer}
          >
            <View className='flex-1 bg-[rgba(0,0,0,0.9)] justify-center items-center'>
              <TouchableOpacity
                className='absolute top-[50px] right-[20px] z-[10] w-[44px] h-[44px] rounded-[22px] bg-[rgba(0,0,0,0.5)] items-center justify-center'
                onPress={closeImageViewer}
              >
                <Ionicons name='close' size={30} color='#fff' />
              </TouchableOpacity>

              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                contentOffset={{ x: selectedImageIndex * screenWidth, y: 0 }}
                className='flex-1 w-[100%]'
                onMomentumScrollEnd={handleImageViewerMomentumScrollEnd}
              >
                {imageUrls.map((imageUrl, index) => (
                  <View
                    key={index}
                    className='h-[100%] justify-center items-center'
                    style={{ width: screenWidth }}
                  >
                    <Image
                      source={{ uri: imageUrl }}
                      style={{ width: screenWidth, height: '100%' }}
                      contentFit='contain'
                    />
                  </View>
                ))}
              </ScrollView>

              {/* 이미지 인덱스 표시 */}
              {imageUrls.length > 1 && (
                <View className='absolute bottom-[50px] left-0 right-0 items-center'>
                  <Text className='text-white text-[16px] bg-[rgba(0,0,0,0.5)] px-[12px] py-[6px] rounded-[16px]'>
                    {selectedImageIndex + 1} / {imageUrls.length}
                  </Text>
                </View>
              )}
            </View>
          </Modal>
        </View>
      </CustomKeyboardAvoidingView>

      {/* 하단 버튼 - KeyboardAvoidingView 밖에 배치하여 키보드가 올라와도 고정 */}
      <View
        className='absolute bottom-0 left-0 right-0 px-[20px] pt-[8px] bg-white border-t-[1px] border-t-[#E9E9E9] flex-row items-center gap-[10px]' style={{
            paddingBottom: insets.bottom > 0 ? Math.min(insets.bottom, 24) : 24,
          }}
      >
        <TouchableOpacity
          className='h-[52px] rounded-[8px] items-center justify-center flex-row flex-1 bg-primary'
          onPress={() => router.push(`/guide/template/${id}/start-recruitment`)}
        >
          <Text className='text-white text-[18px] font-bold'>
            이 여행 계획으로 모집 시작하기
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
};


export default ProductDetailScreen;
