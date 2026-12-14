import { reviewsApi } from '@/api/reviews';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import { REGION_ID_TO_NAME_MAP } from '@/constants/Regions';
import { TAG_ID_TO_NAME_MAP } from '@/constants/Tags';
import { SessionDetailsProvider } from '@/contexts/SessionDetailsProvider';
import { useSessionDetails } from '@/hooks/sessions/useSessionDetails';
import {
  cancelParticipation,
  closeSession,
  createParticipation,
  deleteSession,
} from '@/services/sessions';
import { addWishlist, deleteWishlist } from '@/services/wishlist';
import { ReviewData, ReviewGetByTemplateData } from '@/types/reviews';
import { openReportMail } from '@/utils/report';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
  useSegments,
} from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  Dimensions,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

interface SessionDetailScreenProps {
  userType: 'guide' | 'traveler';
}

// 상수
const SCREEN_WIDTH = Dimensions.get('window').width;

/**
 * 세션 상세 정보를 보여주는 공통 화면입니다.
 * 가이드와 여행자 모두 사용할 수 있으며, userType에 따라 다른 기능을 제공합니다.
 */
const SessionDetailContent: React.FC<SessionDetailScreenProps> = ({
  userType,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomActionPadding = Math.min(Math.max(insets.bottom, 16), 24);
  const segments = useSegments();
  const { id, fromProfile } = useLocalSearchParams<{
    id: string;
    fromProfile?: string;
  }>();

  // 프로필에서 진입했는지 추적 (쿼리 파라미터로 전달)
  const cameFromProfile = fromProfile === 'true';

  // 세션 상세 정보 가져오기
  const sessionDetails = useSessionDetails();
  const {
    templateId = 0,
    title = '',
    content = '',
    regionIds = [],
    tagIds = [],
    imageUrls = [],
    maxParticipants = 0,
    currentParticipants = 0,
    startDate = '',
    endDate = '',
    status = '',
    participants = [],
    isParticipating: contextIsParticipating = false,
    isInWishlist: contextIsInWishlist = false,
    setIsInWishlist,
    itineraries = {},
    guideProfileId,
    isMySession = false,
    isLoading = true,
    refetch = () => {},
  } = sessionDetails || {};

  // 공통 네비게이션 핸들러 (뒤로 가기, 세션 삭제 후 등에서 사용)
  const handleNavigateBack = useCallback(() => {
    if (userType === 'guide') {
      // 프로필에서 진입한 경우 프로필로 돌아가기
      if (cameFromProfile) {
        router.push('/guide/profile');
        return true; // 네비게이션 처리됨
      } else {
        // 세션 스택 내에 있으면 세션 목록으로 이동
        const isInSessionStack =
          segments[1] === 'guide' && segments[2] === 'session';
        if (isInSessionStack) {
          router.replace('/guide/session');
          return true; // 네비게이션 처리됨
        }
      }
    }
    // 기본 동작 (router.back())
    return false;
  }, [userType, cameFromProfile, router, segments]);

  // 하드웨어 뒤로 가기 버튼 핸들러
  const handleBackPress = useCallback(() => {
    const handled = handleNavigateBack();
    return handled; // true면 이벤트 소비, false면 기본 동작
  }, [handleNavigateBack]);

  // 가이드만 화면 포커스 시 데이터 새로고침 및 하드웨어 뒤로 가기 버튼 처리
  useFocusEffect(
    useCallback(() => {
      if (userType === 'guide') {
        refetch();
      }

      // Android 하드웨어 뒤로 가기 버튼 처리
      const backHandler = BackHandler.addEventListener(
        'hardwareBackPress',
        handleBackPress
      );

      return () => {
        backHandler.remove();
      };
    }, [refetch, userType, handleBackPress])
  );

  // 참여 신청 상태 관리 (여행자용)
  const [isParticipating, setIsParticipating] = useState(
    contextIsParticipating
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 리뷰 데이터 상태
  const [reviewData, setReviewData] = useState<ReviewGetByTemplateData | null>(
    null
  );
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  // 이미지 로드 실패 추적
  const [imageLoadErrors, setImageLoadErrors] = useState<Set<number>>(
    new Set()
  );
  // 위시리스트 상태 관리 (여행자용)
  const [isInWishlist, setIsInWishlistLocal] = useState(contextIsInWishlist);
  const [isWishlistSubmitting, setIsWishlistSubmitting] = useState(false);

  // 컨텍스트의 isParticipating 상태가 변경되면 로컬 상태도 업데이트
  useEffect(() => {
    setIsParticipating(contextIsParticipating);
  }, [contextIsParticipating]);

  // 템플릿 리뷰 데이터 로드
  useEffect(() => {
    const loadReviews = async () => {
      if (!templateId || templateId === 0) return;

      try {
        setIsLoadingReviews(true);
        const response = await reviewsApi.getReviewsByTemplate(templateId);
        if (response.data) {
          const { averageRating = 0, totalReviewCount = 0 } = response.data;
          const rawReviews =
            (response.data as any)?.review ??
            (response.data as any)?.reviews ??
            (response.data as any)?.reviewList ??
            [];

          const normalizedReviews = Array.isArray(rawReviews) ? rawReviews : [];

          const mappedReviews = (
            normalizedReviews as (Partial<ReviewData> & Record<string, any>)[]
          ).map((review) => {
            const fallbackProfile =
              review.authorProfileImage ??
              review.authorProfileImageUrl ??
              review.authorProfileUrl ??
              review.profileImageUrl ??
              review.profileImage ??
              '';

            return {
              ...review,
              authorProfile: fallbackProfile,
            } as ReviewData;
          });

          setReviewData({
            averageRating,
            totalReviewCount:
              typeof totalReviewCount === 'number'
                ? totalReviewCount
                : mappedReviews.length,
            review: mappedReviews,
          });
        } else {
          setReviewData({
            averageRating: 0,
            totalReviewCount: 0,
            review: [],
          });
        }
      } catch (error) {
        console.error('리뷰 로드 실패:', error);
        // 에러가 발생해도 UI는 계속 표시
      } finally {
        setIsLoadingReviews(false);
      }
    };

    loadReviews();
  }, [templateId]);
  // 컨텍스트의 isInWishlist 상태가 변경되면 로컬 상태도 업데이트
  useEffect(() => {
    setIsInWishlistLocal(contextIsInWishlist);
  }, [contextIsInWishlist]);

  // 이미지 관련 상태
  const [isImageViewerVisible, setIsImageViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [scrollViewRef, setScrollViewRef] = useState<ScrollView | null>(null);

  // 섹션 네비게이션 관련 상태
  const sectionRefs = {
    info: React.useRef<View>(null),
    itinerary: React.useRef<View>(null),
    review: React.useRef<View>(null),
    participants: React.useRef<View>(null),
  };
  const mainScrollViewRef = React.useRef<ScrollView>(null);

  // 지역명과 태그명 변환
  const regionNames = useMemo(() => {
    if (!regionIds || regionIds.length === 0) {
      return [];
    }
    return regionIds.map(
      (id: number) => REGION_ID_TO_NAME_MAP[id] || '알 수 없는 지역'
    );
  }, [regionIds]);

  const regionText = useMemo(() => {
    return regionNames.length > 0 ? regionNames.join(', ') : '지역 정보 없음';
  }, [regionNames]);

  const tagNames = useMemo(() => {
    return tagIds.map(
      (id: number) => TAG_ID_TO_NAME_MAP[id] || '알 수 없는 태그'
    );
  }, [tagIds]);

  // 날짜 포맷팅
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return `${date.getFullYear()}.${(date.getMonth() + 1)
      .toString()
      .padStart(2, '0')}.${date.getDate().toString().padStart(2, '0')}`;
  };

  // 일정 관련 상태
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
    if (availableDays.length === 0) {
      setSelectedDay(null);
      return;
    }

    setSelectedDay((prev) => {
      if (prev !== null && availableDays.includes(prev)) {
        return prev;
      }
      return availableDays[0];
    });
  }, [availableDays]);

  // 여행자용 참여 신청 처리
  const handleParticipation = useCallback(async () => {
    if (!id) return;

    Alert.alert('참여 신청', '이 여행에 참여 신청하시겠습니까?', [
      {
        text: '취소',
        style: 'cancel',
      },
      {
        text: '신청',
        onPress: async () => {
          try {
            setIsSubmitting(true);
            const result = await createParticipation(parseInt(id));

            if (result) {
              setIsParticipating(true);

              // 위시리스트에 있으면 자동으로 제거
              if (isInWishlist) {
                try {
                  const deleteSuccess = await deleteWishlist(parseInt(id));
                  if (deleteSuccess) {
                    setIsInWishlistLocal(false);
                    setIsInWishlist?.(false);
                  }
                } catch (wishlistError) {
                  console.error('위시리스트 제거 에러:', wishlistError);
                  // 위시리스트 제거 실패해도 참여 신청은 성공했으므로 계속 진행
                }
              }

              refetch(); // 세션 정보 새로고침
              Toast.show({
                type: 'success',
                text1: '참여 신청 완료',
                text2: '여행에 성공적으로 참여 신청되었습니다.',
              });
            }
          } catch (error) {
            console.error('참여 신청 에러:', error);
            Toast.show({
              type: 'error',
              text1: '참여 신청 실패',
              text2: '다른 날짜에 참여 중인 여행이 있는지 확인해 주세요.',
            });
          } finally {
            setIsSubmitting(false);
          }
        },
      },
    ]);
  }, [id, refetch, isInWishlist, setIsInWishlist]);

  // 여행자용 위시리스트 토글 처리
  const handleToggleWishlist = useCallback(async () => {
    if (!id || isWishlistSubmitting) return;

    try {
      setIsWishlistSubmitting(true);

      if (isInWishlist) {
        // 위시리스트에서 제거
        const success = await deleteWishlist(parseInt(id));
        if (success) {
          setIsInWishlistLocal(false);
          setIsInWishlist?.(false);
        } else {
          throw new Error('위시리스트 제거 실패');
        }
      } else {
        // 위시리스트에 추가
        const success = await addWishlist(parseInt(id));
        if (success) {
          setIsInWishlistLocal(true);
          setIsInWishlist?.(true);
        } else {
          throw new Error('위시리스트 추가 실패');
        }
      }
    } catch (error) {
      console.error('위시리스트 업데이트 에러:', error);
      Toast.show({
        type: 'error',
        text1: '위시리스트 업데이트 실패',
        text2: '잠시 후 다시 시도해주세요.',
      });
    } finally {
      setIsWishlistSubmitting(false);
    }
  }, [id, isInWishlist, isWishlistSubmitting, setIsInWishlist]);

  // 여행자용 참여 취소 처리
  const handleCancelParticipation = useCallback(async () => {
    if (!id) return;

    Alert.alert('참여 취소', '정말로 참여 신청을 취소하시겠습니까?', [
      {
        text: '취소',
        style: 'cancel',
      },
      {
        text: '확인',
        style: 'destructive',
        onPress: async () => {
          try {
            setIsSubmitting(true);
            const result = await cancelParticipation(parseInt(id));

            if (result) {
              setIsParticipating(false);
              refetch(); // 세션 정보 새로고침
              Toast.show({
                type: 'success',
                text1: '참여 취소 완료',
                text2: '여행 참여 신청이 취소되었습니다.',
              });
            }
          } catch (error) {
            console.error('참여 취소 에러:', error);
            Toast.show({
              type: 'error',
              text1: '참여 취소 실패',
              text2: '잠시 후 다시 시도해주세요.',
            });
          } finally {
            setIsSubmitting(false);
          }
        },
      },
    ]);
  }, [id, refetch]);

  // 가이드용 모집 마감 처리
  const handleCloseRecruitment = useCallback(async () => {
    if (!id) return;

    Alert.alert('모집 마감', '모집을 마감하시겠습니까?', [
      {
        text: '취소',
        style: 'cancel',
      },
      {
        text: '확인',
        onPress: async () => {
          try {
            const success = await closeSession(parseInt(id));
            if (success) {
              Toast.show({
                type: 'success',
                text1: '모집이 마감되었습니다.',
              });
              refetch();
            } else {
              Toast.show({
                type: 'error',
                text1: '모집 마감에 실패했습니다.',
              });
            }
          } catch (error) {
            console.error('세션 모집 마감 에러:', error);
            Toast.show({
              type: 'error',
              text1: '모집 마감 중 오류가 발생했습니다.',
              text2: '잠시 후 다시 시도해주세요.',
            });
          }
        },
      },
    ]);
  }, [id, refetch]);

  // 가이드용 세션 삭제 처리
  const handleDeleteSession = useCallback(async () => {
    if (!id) return;

    Alert.alert(
      '여행 기록 삭제',
      '이 여행을 목록에서 삭제하시겠습니까?\n삭제 후 복구가 불가능합니다.',
      [
        {
          text: '취소',
          style: 'cancel',
        },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            try {
              const success = await deleteSession(parseInt(id));
              if (success) {
                Toast.show({
                  type: 'success',
                  text1: '여행이 삭제되었습니다.',
                });
                // 공통 네비게이션 핸들러 사용
                const handled = handleNavigateBack();
                if (!handled) {
                  router.back();
                }
              } else {
                Toast.show({
                  type: 'error',
                  text1: '여행 삭제에 실패했습니다.',
                });
              }
            } catch (error) {
              console.error('여행 삭제 에러:', error);
              Toast.show({
                type: 'error',
                text1: '여행 삭제 중 오류가 발생했습니다.',
                text2: '잠시 후 다시 시도해주세요.',
              });
            }
          },
        },
      ]
    );
  }, [id, router, handleNavigateBack]);

  // 섹션으로 스크롤
  const scrollToSection = useCallback(
    (sectionName: keyof typeof sectionRefs) => {
      const sectionRef = sectionRefs[sectionName].current;
      const scrollView = mainScrollViewRef.current;

      if (!sectionRef || !scrollView) return;

      sectionRef.measureLayout(
        scrollView as any,
        (_x: number, y: number) => {
          scrollView.scrollTo({
            y: Math.max(0, y - 20), // 상단 여백 고려
            animated: true,
          });
        },
        () => {
          // measureLayout 실패 시 기본 스크롤 시도
          console.warn(`Failed to measure layout for section: ${sectionName}`);
        }
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [] // sectionRefs는 ref 객체이므로 안정적이어서 의존성 배열에 포함할 필요 없음
  );

  // 맨 위로 스크롤
  const scrollToTop = useCallback(() => {
    if (mainScrollViewRef.current) {
      mainScrollViewRef.current.scrollTo({
        y: 0,
        animated: true,
      });
    }
  }, []);

  // 이미지 관련 함수들
  const openImageViewer = (index: number) => {
    setSelectedImageIndex(index);
    setIsImageViewerVisible(true);
  };

  const closeImageViewer = () => {
    setIsImageViewerVisible(false);
  };

  const handleMomentumScrollEnd = (event: any) => {
    if (imageUrls.length <= 1) return;
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / SCREEN_WIDTH);
    setCurrentImageIndex(index);
  };

  const handleImageViewerMomentumScrollEnd = (event: any) => {
    if (imageUrls.length <= 1) return;
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / SCREEN_WIDTH);
    setSelectedImageIndex(index);
  };

  const goToNextImage = () => {
    if (imageUrls.length <= 1) return;
    const nextIndex = (currentImageIndex + 1) % imageUrls.length;
    scrollViewRef?.scrollTo({ x: nextIndex * SCREEN_WIDTH, animated: true });
    setCurrentImageIndex(nextIndex);
  };

  const goToPreviousImage = () => {
    if (imageUrls.length <= 1) return;
    const prevIndex =
      currentImageIndex === 0 ? imageUrls.length - 1 : currentImageIndex - 1;
    scrollViewRef?.scrollTo({ x: prevIndex * SCREEN_WIDTH, animated: true });
    setCurrentImageIndex(prevIndex);
  };

  // 이미지 관련 useEffect
  useEffect(() => {
    if (imageUrls.length > 0) {
      setCurrentImageIndex(0);
    }
  }, [imageUrls]);

  // 로딩 중일 때
  if (isLoading) {
    return <FullScreenLoader />;
  }

  return (
    <View className='flex-1 bg-white'>
      <ScrollView
        ref={mainScrollViewRef}
        contentContainerClassName='pb-[100px]'
        refreshControl={
          userType === 'guide' ? (
            <RefreshControl refreshing={isLoading} onRefresh={refetch} />
          ) : undefined
        }
      >
        {/* 커버 이미지 */}
        <View className='w-[100%] h-[280px] bg-secondary'>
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
                  <Image
                    key={index}
                    source={{ uri: imageUrl }}
                    style={{ width: SCREEN_WIDTH, height: '100%' }}
                  />
                ))}
              </ScrollView>

              {/* 좌우 네비게이션 버튼 */}
              {imageUrls.length > 1 && (
                <>
                  <TouchableOpacity
                    className='absolute top-[50%] left-[16px] w-[40px] h-[40px] rounded-[20px] bg-[rgba(0,0,0,0.5)] items-center justify-center' style={{ transform: [{ translateY: -20 }] }}
                    onPress={goToPreviousImage}
                  >
                    <Ionicons name='chevron-back' size={24} color='#fff' />
                  </TouchableOpacity>
                  <TouchableOpacity
                    className='absolute top-[50%] w-[40px] h-[40px] rounded-[20px] bg-[rgba(0,0,0,0.5)] items-center justify-center right-[16px]' style={{ left: undefined, transform: [{ translateY: -20 }] }}
                    onPress={goToNextImage}
                  >
                    <Ionicons name='chevron-forward' size={24} color='#fff' />
                  </TouchableOpacity>
                </>
              )}
            </>
          ) : (
            <View className='w-[100%] h-[100%] bg-[#F3F4F6] items-center justify-center'>
              <Ionicons name='image-outline' size={48} color='#9CA3AF' />
              <Text className='mt-[8px] text-[16px] text-[#9CA3AF]'>대표 이미지 없음</Text>
            </View>
          )}

          {/* 페이지 인디케이터 */}
          {imageUrls.length > 1 && (
            <View className='absolute bottom-[16px] left-0 right-0 flex-row justify-center items-center'>
              {imageUrls.map((_, index) => (
                <View
                  key={index}
                  className={currentImageIndex === index ? 'w-[8px] h-[8px] rounded-[4px] bg-white mx-[4px]' : 'w-[8px] h-[8px] rounded-[4px] bg-[rgba(255,255,255,0.5)] mx-[4px]'}
                />
              ))}
            </View>
          )}
        </View>

        {/* 상단 바 */}
        <View
          className='absolute left-0 right-0 flex-row justify-between items-center px-[20px] z-[10]'
          style={{ paddingTop: insets.top + 10 }}
        >
          <TouchableOpacity
            className='w-[40px] h-[40px] rounded-[20px] bg-[rgba(255,255,255,0.9)] items-center justify-center'
            onPress={() => {
              const handled = handleNavigateBack();
              if (!handled) {
                // 기본 동작 (여행자 또는 일반 뒤로 가기)
                router.back();
              }
            }}
          >
            <Ionicons name='arrow-back' size={24} color='#000' />
          </TouchableOpacity>

          {/* 가이드용 우측 아이콘들 */}
          {userType === 'guide' && (
            <View className='flex-row items-center gap-[8px]'>
              <TouchableOpacity className='w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center'>
                <Ionicons name='share-outline' size={20} color='#000' />
              </TouchableOpacity>
              {status === 'RECRUITING' && (
                <TouchableOpacity
                  className='w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center'
                  onPress={() => {
                    router.push({
                      pathname: '/guide/session/[id]/edit-recruitment',
                      params: { id },
                    });
                  }}
                >
                  <Ionicons name='create-outline' size={20} color='#000' />
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* 여행자용 신고 */}
          {userType !== 'guide' && (
            <View className='flex-row items-center gap-[8px]'>
              <TouchableOpacity
                className='w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center'
                onPress={() => openReportMail(`[신고] 여행 #${id}`)}
              >
                <Ionicons name='flag-outline' size={20} color='#000' />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* 기본 정보 섹션 */}
        <View className='px-[20px] py-[20px]'>
          <Text className='text-[22px] font-bold text-black mb-[16px]'>{title?.trim() || '제목 없음'}</Text>

          {/* 가이드 정보 */}
          {(() => {
            const guide = participants.find((p) => p.role === 'GUIDE');
            // 여행자가 자신의 세션을 볼 때는 프로필 링크 제거
            const isMySessionAsTraveler =
              userType === 'traveler' && isMySession;
            const Container = isMySessionAsTraveler ? View : TouchableOpacity;

            return (
              <Container
                style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}
                {...(!isMySessionAsTraveler && {
                  onPress: () => {
                    if (guide && id && guideProfileId) {
                      // 현재 세션 스택 내에서 가이드 프로필 화면으로 이동
                      // userType과 현재 경로에 따라 올바른 스택 내 경로로 이동
                      // guideProfileId를 사용하여 프로필 조회
                      const profilePath =
                        userType === 'guide'
                          ? `/guide/session/${id}/${guideProfileId}`
                          : segments.join('/').includes('/trip/')
                          ? `/traveler/trip/${id}/${guideProfileId}`
                          : `/traveler/explore/${id}/${guideProfileId}`;
                      // Expo Router 타입 정의 제한으로 인한 타입 캐스팅
                      router.push(profilePath as any);
                    }
                  },
                  activeOpacity: 0.7,
                  disabled: !guide || !guideProfileId,
                })}
              >
                {guide ? (
                  <Image
                    source={{ uri: guide.profileImageUrl }}
                    style={{ width: 40, height: 40, borderRadius: 20, marginRight: 10 }}
                    contentFit='cover'
                  />
                ) : (
                  <View className='w-[40px] h-[40px] rounded-[20px] mr-[10px] bg-[#F3F4F6] items-center justify-center'>
                    <Ionicons name='person-outline' size={20} color='#9CA3AF' />
                  </View>
                )}
                <View className='flex-1 justify-center'>
                  <Text className='text-[12px] text-[#6B7280] mb-[2px]'>가이드</Text>
                  <Text className='text-[14px] font-semibold text-black'>
                    {guide
                      ? isMySessionAsTraveler
                        ? `${guide.nickname} (나)`
                        : guide.nickname
                      : '알 수 없음'}
                  </Text>
                </View>
                {guide && !isMySessionAsTraveler && (
                  <Ionicons
                    name='chevron-forward'
                    size={20}
                    color='#9CA3AF'
                    style={{ marginLeft: 'auto' }}
                  />
                )}
              </Container>
            );
          })()}

          {/* 상태 배지 */}
          <View className='mb-[16px]'>
            <View
              className={`self-start px-[12px] py-[6px] rounded-[16px] ${
                {
                  RECRUITING: 'bg-[#E6E9FF]',
                  RECRUITMENT_CLOSED: 'bg-[#FED7AA]',
                  IN_PROGRESS: 'bg-[#10B981]',
                  COMPLETED: 'bg-[#BBF7D0]',
                }[status] ?? ''
              }`}
            >
              <Text
                className={`text-[14px] font-semibold ${
                  {
                    RECRUITING: 'text-primary',
                    RECRUITMENT_CLOSED: 'text-[#C2410C]',
                    IN_PROGRESS: 'text-white',
                    COMPLETED: 'text-[#15803D]',
                  }[status] ?? ''
                }`}
              >
                {(status === 'RECRUITING' && '모집 중') ||
                  (status === 'RECRUITMENT_CLOSED' && '모집 마감') ||
                  (status === 'IN_PROGRESS' && '진행 중') ||
                  (status === 'COMPLETED' && '완료') ||
                  '알 수 없음'}
              </Text>
            </View>
          </View>

          {/* 정보 아이템들 */}
          <View className='flex-row gap-[20px] mb-[12px]'>
            <View className='flex-row items-center gap-[6px]'>
              <Ionicons name='calendar-outline' size={20} color='#6B7280' />
              <Text className='text-[16px] text-[#6B7280]'>
                {formatDate(startDate)} - {formatDate(endDate)}
              </Text>
            </View>
            <View className='flex-row items-center gap-[6px]'>
              <Ionicons name='people-outline' size={20} color='#6B7280' />
              <Text className='text-[16px] text-[#6B7280]'>
                {currentParticipants}/{maxParticipants}명
              </Text>
            </View>
          </View>

          <View className='flex-row items-center gap-[6px]'>
            <Ionicons name='location-outline' size={20} color='#6B7280' />
            <Text className='text-[16px] text-[#6B7280]'>{regionText}</Text>
          </View>

          {/* 태그 */}
          {tagNames.length > 0 && (
            <View className='flex-row flex-wrap mt-[16px]'>
              {tagNames.map((tag: string, index: number) => (
                <View key={index} className='border-lightgray border-[1px] rounded-[16px] px-[10px] py-[6px] mr-[8px] mb-[8px]'>
                  <Text className='text-[14px] text-black'>#{tag}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 구분선 */}
        <View className='h-[8px] bg-[#F4F4F4]' />

        {/* 섹션 네비게이션 */}
        <View className='bg-white border-b-[1px] border-b-[#E5E7EB]'>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName='px-[20px] py-[12px] gap-[8px]'
          >
            <TouchableOpacity
              className='px-[16px] py-[8px] rounded-[20px] bg-[#F3F4F6] mr-[8px]'
              onPress={() => scrollToSection('info')}
            >
              <Text className='text-[14px] font-semibold text-[#374151]'>여행 정보</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className='px-[16px] py-[8px] rounded-[20px] bg-[#F3F4F6] mr-[8px]'
              onPress={() => scrollToSection('itinerary')}
              disabled={availableDays.length === 0}
            >
              <Text
                className={availableDays.length === 0 ? 'text-[14px] font-semibold text-[#9CA3AF]' : 'text-[14px] font-semibold text-[#374151]'}
              >
                일정
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              className='px-[16px] py-[8px] rounded-[20px] bg-[#F3F4F6] mr-[8px]'
              onPress={() => scrollToSection('review')}
            >
              <Text className='text-[14px] font-semibold text-[#374151]'>리뷰</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className='px-[16px] py-[8px] rounded-[20px] bg-[#F3F4F6] mr-[8px]'
              onPress={() => scrollToSection('participants')}
            >
              <Text className='text-[14px] font-semibold text-[#374151]'>참여자 목록</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* 구분선 */}
        <View className='h-[8px] bg-[#F4F4F4]' />

        {/* 여행 소개 섹션 */}
        <View ref={sectionRefs.info} className='px-[20px] py-[20px]'>
          <Text className='text-[20px] font-bold'>여행 소개</Text>
          <Text className='text-[16px] leading-[22px] text-black mt-[10px]'>
            {content?.trim() || '내용 없음'}
          </Text>
        </View>

        {/* 구분선 */}
        <View className='h-[8px] bg-[#F4F4F4]' />

        {/* 사진 섹션 */}
        <View className='px-[20px] py-[20px]'>
          <Text className='text-[20px] font-bold'>사진</Text>

          {imageUrls.length > 0 ? (
            <View className='flex-row flex-wrap mt-[16px]'>
              {imageUrls.map((imageUrl, index) => (
                <TouchableOpacity
                  key={index}
                  className='w-[30%] aspect-[1] mr-[3.33%] mb-[16px] rounded-[8px] overflow-hidden'
                  onPress={() => openImageViewer(index)}
                >
                  <Image
                    source={{ uri: imageUrl }}
                    style={{ width: '100%', height: '100%', resizeMode: 'cover' }}
                  />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View className='items-center justify-center py-[40px]'>
              <Ionicons name='images-outline' size={48} color='#9CA3AF' />
              <Text className='mt-[12px] text-[16px] text-[#9CA3AF]'>사진이 없습니다</Text>
            </View>
          )}
        </View>

        {/* 구분선 */}
        <View className='h-[8px] bg-[#F4F4F4]' />

        {/* 일정 섹션 */}
        <View ref={sectionRefs.itinerary} className='px-[20px] py-[20px]'>
          <View className='flex-row items-center justify-between'>
            <Text className='text-[20px] font-bold'>일정</Text>
            {availableDays.length > 0 && userType === 'traveler' && (
              <TouchableOpacity
                onPress={() => {
                  const itineraryDetailsPath = segments
                    .join('/')
                    .includes('/trip/')
                    ? `/traveler/trip/${id}/itinerary-details`
                    : `/traveler/explore/${id}/itinerary-details`;
                  router.push(itineraryDetailsPath as any);
                }}
                className='flex-row items-center px-[12px] py-[8px] bg-[#E6E9FF] rounded-[16px]'
              >
                <Text className='text-[14px] font-semibold text-primary mr-[4px]'>상세보기</Text>
                <Ionicons name='chevron-forward' size={16} color='#5B67F5' />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {availableDays.length === 0 ? (
          <View className='items-center justify-center py-[48px] px-[24px] gap-[8px]'>
            <Ionicons name='calendar-clear-outline' size={40} color='#9CA3AF' />
            <Text className='text-[16px] font-semibold text-[#4B5563]'>등록된 일정이 없어요</Text>
            <Text className='text-[14px] text-[#9CA3AF] text-center'>
              {userType === 'guide'
                ? '편집 화면에서 일정을 추가해 보세요.'
                : '가이드가 일정을 추가하면 이곳에서 확인할 수 있어요.'}
            </Text>
          </View>
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName='flex-row pb-[10px] bg-white px-[20px]'
            >
              {availableDays.map((dayNumber) => (
                <TouchableOpacity
                  key={dayNumber}
                  className={selectedDay === dayNumber ? 'py-[10px] px-[20px] rounded-[25px] border-primary border-[1px] mx-[5px] bg-primary' : 'py-[10px] px-[20px] rounded-[25px] border-lightgray border-[1px] mx-[5px]'}
                  onPress={() => setSelectedDay(dayNumber)}
                >
                  <Text
                    className={`text-[16px] ${selectedDay === dayNumber ? 'text-white' : 'text-primary'}`}
                  >
                    {dayNumber}일차
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View className='px-[20px] pt-0 pb-[20px]'>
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
                      <Text className='text-[16px] font-semibold mb-[4px]'>{item.location}</Text>
                      {item.content ? (
                        <Text className='text-[14px] text-[#444] leading-[20px]'>{item.content}</Text>
                      ) : null}
                    </View>
                  </View>
                ))}
            </View>
          </>
        )}

        <View className='h-[8px] bg-[#F4F4F4]' />
        {/* 리뷰 섹션 */}
        <View ref={sectionRefs.review} className='px-[20px] py-[20px]'>
          <Text className='text-[20px] font-bold'>리뷰</Text>

          {isLoadingReviews ? (
            <View className='items-center justify-center py-[40px]'>
              <Text className='text-[16px] text-[#9CA3AF]'>
                리뷰를 불러오는 중...
              </Text>
            </View>
          ) : reviewData && reviewData.totalReviewCount > 0 ? (
            <>
              {/* 평균 평점 및 총 리뷰 수 */}
              <View className='flex-row items-center justify-between mt-[16px] py-[16px] px-[16px] bg-[#F9FAFB] rounded-[12px]'>
                <View className='flex-row items-center gap-[8px]'>
                  <Ionicons name='star' size={24} color='#FBBF24' />
                  <Text className='text-[20px] font-bold text-black'>
                    {reviewData.averageRating.toFixed(1)}
                  </Text>
                </View>
                <Text className='text-[14px] text-[#6B7280]'>
                  총 {reviewData.totalReviewCount}개의 리뷰
                </Text>
              </View>

              {/* 리뷰 목록 */}
              <View className='mt-[20px]'>
                {reviewData.review.map((review, index) => {
                  const hasValidProfile =
                    review.authorProfile &&
                    review.authorProfile.trim() !== '' &&
                    !imageLoadErrors.has(review.reviewId);

                  return (
                    <View key={review.reviewId} className='py-[16px]'>
                      <View className='flex-row items-center justify-between mb-[12px]'>
                        <View className='flex-row items-center gap-[8px] flex-1'>
                          {hasValidProfile ? (
                            <Image
                              source={{ uri: review.authorProfile }}
                              style={{ width: 32, height: 32, borderRadius: 16 }}
                              contentFit='cover'
                              onError={() => {
                                setImageLoadErrors((prev) =>
                                  new Set(prev).add(review.reviewId)
                                );
                              }}
                            />
                          ) : (
                            <View className='w-[32px] h-[32px] rounded-[16px] bg-[#F3F4F6] items-center justify-center'>
                              <Ionicons
                                name='person-outline'
                                size={16}
                                color='#9CA3AF'
                              />
                            </View>
                          )}
                          <Text className='text-[14px] font-semibold text-black'>
                            {review.authorNickname}
                          </Text>
                        </View>
                        <View className='flex-row gap-[2px]'>
                          {Array.from({ length: 5 }, (_, i) => (
                            <Ionicons
                              key={i}
                              name={i < review.rating ? 'star' : 'star-outline'}
                              size={16}
                              color={i < review.rating ? '#FBBF24' : '#D1D5DB'}
                            />
                          ))}
                        </View>
                      </View>
                      <Text className='text-[16px] leading-[22px] text-black mb-[8px]'>{review.content}</Text>
                      <Text className='text-[12px] text-[#9CA3AF]'>
                        {new Date(review.createdAt + 'Z').toLocaleDateString(
                          'ko-KR',
                          {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          }
                        )}
                      </Text>
                      {index < reviewData.review.length - 1 && (
                        <View className='h-[1px] bg-[#E5E7EB] mt-[16px]' />
                      )}
                    </View>
                  );
                })}
              </View>
            </>
          ) : (
            <View className='items-center justify-center py-[40px]'>
              <Ionicons name='chatbubbles-outline' size={48} color='#9CA3AF' />
              <Text className='mt-[12px] text-[16px] text-[#9CA3AF]'>
                아직 작성된 리뷰가 없습니다.
              </Text>
            </View>
          )}
        </View>

        {/* 구분선 */}
        <View className='h-[8px] bg-[#F4F4F4]' />

        {/* 참여자 목록 섹션 */}
        {(() => {
          // 가이드를 제외한 여행자만 필터링
          const travelers = participants.filter((p) => p.role === 'TRAVELER');

          return travelers.length > 0 ? (
            <>
              <View ref={sectionRefs.participants} className='px-[20px] py-[20px]'>
                <Text className='text-[20px] font-bold'>참여자 목록</Text>
                <View className='mt-[16px] gap-[8px]'>
                  {travelers.map((participant, index) => (
                    <View key={index} className='flex-row items-center py-[6px]'>
                      <Image
                        source={{ uri: participant.profileImageUrl }}
                        style={{ width: 36, height: 36, borderRadius: 18, marginRight: 10 }}
                        contentFit='cover'
                      />
                      <View className='flex-1 flex-row items-center justify-between'>
                        <Text className='text-[14px] font-medium text-black'>
                          {participant.nickname}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </>
          ) : participants.length > 0 ? (
            <>
              <View ref={sectionRefs.participants} className='px-[20px] py-[20px]'>
                <Text className='text-[20px] font-bold'>참여자 목록</Text>
                <View className='items-center justify-center py-[40px]'>
                  <Ionicons name='people-outline' size={48} color='#9CA3AF' />
                  <Text className='mt-[12px] text-[16px] text-[#9CA3AF]'>
                    아직 신청인원이 없습니다.
                  </Text>
                </View>
              </View>
            </>
          ) : null;
        })()}

        <View className='h-[40px]' />
      </ScrollView>

      {/* 맨 위로 스크롤 버튼 */}
      <TouchableOpacity
        className='absolute right-[20px] w-[48px] h-[48px] rounded-[24px] bg-primary items-center justify-center'
        style={{
          bottom: insets.bottom + 12, // 하단 액션 버튼 위에 위치
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.25,
          shadowRadius: 3.84,
          elevation: 5,
        }}
        onPress={scrollToTop}
        activeOpacity={0.8}
      >
        <Ionicons name='arrow-up' size={24} color='#FFFFFF' />
      </TouchableOpacity>

      {/* 하단 액션 버튼 */}
      <View
        className='absolute bottom-0 left-0 right-0 flex-row px-[20px] py-[16px] bg-white border-t-[1px] border-t-[#E5E7EB] gap-[12px]' style={{ paddingBottom: bottomActionPadding, bottom: -insets.bottom }}
      >
        {status === 'COMPLETED' ? (
          // 완료된 세션
          userType === 'guide' ? (
            // 가이드: 완료된 여행입니다 (비활성화)
            <TouchableOpacity
              className='flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] bg-[#F3F4F6] border-[1px] border-[#D1D5DB]'
              disabled={true}
            >
              <Text className='text-[#9CA3AF] text-[16px] font-semibold text-center'>완료된 여행입니다</Text>
            </TouchableOpacity>
          ) : (
            // 여행자: 세션 룸과 리뷰 작성 버튼
            <>
              <TouchableOpacity
                className='flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] bg-[#E6E9FF] border-[1px] border-[#C5CCFF]'
                onPress={() => {
                  const sessionRoomPath = segments.join('/').includes('/trip/')
                    ? `/traveler/trip/${id}/session-room`
                    : `/traveler/explore/${id}/session-room`;
                  router.push(sessionRoomPath as any);
                }}
              >
                <Text className='text-primary text-[16px] font-semibold text-center'>여행 룸</Text>
              </TouchableOpacity>
              <TouchableOpacity
                className='flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] bg-primary'
                onPress={() => {
                  router.push({
                    pathname: '/ReviewWriteScreen',
                    params: { sessionId: id },
                  } as any);
                }}
              >
                <Text className='text-white text-[16px] font-semibold text-center'>리뷰 작성</Text>
              </TouchableOpacity>
            </>
          )
        ) : status === 'IN_PROGRESS' ? (
          // 진행 중인 세션: 여행 삭제/참여 취소 불가
          <TouchableOpacity
            className='flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] bg-[#F3F4F6] border-[1px] border-[#D1D5DB]'
            disabled={true}
          >
            <Text className='text-[#9CA3AF] text-[16px] font-semibold text-center'>여행이 진행중입니다</Text>
          </TouchableOpacity>
        ) : userType === 'guide' ? (
          // 가이드: 일반 상태
          <>
            <TouchableOpacity
              className='flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] bg-[#E6E9FF] border-[1px] border-[#C5CCFF]'
              onPress={handleDeleteSession}
            >
              <Text className='text-primary text-[16px] font-semibold text-center'>여행 삭제</Text>
            </TouchableOpacity>
            {status === 'RECRUITING' && (
              <TouchableOpacity
                className='flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] bg-primary'
                onPress={handleCloseRecruitment}
              >
                <Text className='text-white text-[16px] font-semibold text-center'>모집 마감</Text>
              </TouchableOpacity>
            )}
          </>
        ) : isMySession ? (
          // 여행자: 자신이 개설한 세션
          <TouchableOpacity
            className='flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] bg-[#F3F4F6] border-[1px] border-[#D1D5DB]'
            disabled={true}
          >
            <Text className='text-[#9CA3AF] text-[16px] font-semibold text-center'>
              내가 개설한 여행입니다
            </Text>
          </TouchableOpacity>
        ) : isParticipating ? (
          // 여행자: 참여 중인 세션 (위시리스트 버튼 없음)
          <TouchableOpacity
            className={`flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] border-[1px] border-[#EF4444] ${isSubmitting ? 'bg-[#9CA3AF]' : 'bg-white'}`}
            onPress={handleCancelParticipation}
            disabled={isSubmitting}
          >
            <Text className='text-[#EF4444] text-[16px] font-semibold text-center'>
              {isSubmitting ? '취소 중...' : '참여 신청 취소'}
            </Text>
          </TouchableOpacity>
        ) : (
          // 여행자: 참여 신청 가능한 세션
          <>
            {/* 여행자용 하트 버튼 */}
            <TouchableOpacity
              className='w-[78px] h-[52px] rounded-[12px] bg-white border-[1px] border-[#E5E7EB] items-center justify-center'
              onPress={handleToggleWishlist}
              disabled={isWishlistSubmitting}
            >
              <Ionicons
                name={isInWishlist ? 'heart' : 'heart-outline'}
                size={24}
                color={isInWishlist ? '#5B67F5' : '#000'}
              />
            </TouchableOpacity>
            <TouchableOpacity
              className={`flex-1 py-[16px] rounded-[12px] items-center justify-center flex-row gap-[8px] ${isSubmitting ? 'bg-[#9CA3AF]' : 'bg-primary'}`}
              onPress={handleParticipation}
              disabled={isSubmitting}
            >
              <Text className='text-white text-[16px] font-semibold text-center'>
                {isSubmitting ? '신청 중...' : '여행에 참여 신청하기'}
              </Text>
            </TouchableOpacity>
          </>
        )}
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
            className='absolute top-[50px] right-[20px] z-[10] w-[40px] h-[40px] rounded-[20px] bg-[rgba(0,0,0,0.5)] items-center justify-center'
            onPress={closeImageViewer}
          >
            <Ionicons name='close' size={24} color='#fff' />
          </TouchableOpacity>

          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: selectedImageIndex * SCREEN_WIDTH, y: 0 }}
            className='flex-1 w-[100%]'
            onMomentumScrollEnd={handleImageViewerMomentumScrollEnd}
          >
            {imageUrls.map((imageUrl, index) => (
              <View
                key={index}
                className='h-[100%] justify-center items-center'
                style={{ width: SCREEN_WIDTH }}
              >
                <Image
                  source={{ uri: imageUrl }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit='contain'
                />
              </View>
            ))}
          </ScrollView>

          <View className='absolute bottom-[50px] left-0 right-0 items-center'>
            <Text className='text-white text-[16px] bg-[rgba(0,0,0,0.5)] px-[12px] py-[6px] rounded-[16px]'>
              {selectedImageIndex + 1} / {imageUrls.length}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const SessionDetailScreen: React.FC<SessionDetailScreenProps> = ({
  userType,
}) => {
  const { id } = useLocalSearchParams<{ id: string }>();

  if (!id) {
    return (
      <View className='flex-1 items-center justify-center bg-white'>
        <Text className='text-[16px] text-[#6B7280]'>세션 ID가 없습니다.</Text>
      </View>
    );
  }

  return (
    <SessionDetailsProvider id={id}>
      <SessionDetailContent userType={userType} />
    </SessionDetailsProvider>
  );
};


export default SessionDetailScreen;
