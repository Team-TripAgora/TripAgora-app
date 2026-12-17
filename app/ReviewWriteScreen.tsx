import { reviewsApi } from '@/api/reviews';
import CustomKeyboardAvoidingView from '@/components/CustomKeyboardAvoidingView';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import { useAuth } from '@/hooks/useAuth';
import { getSession } from '@/services/sessions';
import { ReviewData } from '@/types/reviews';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';
import ScreenHeader from '@/components/common/ScreenHeader';
import BottomCTA from '@/components/common/BottomCTA';

/**
 * 리뷰 작성 화면입니다.
 * 여행 후 가이드에 대한 별점과 리뷰를 작성할 수 있습니다.
 */
const ReviewWriteScreen: React.FC = () => {
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { user } = useAuth();

  const [rating, setRating] = useState(0);
  // 입력 확인은 토스트 대신 해당 칸 아래 빨간 글씨로
  const [fieldError, setFieldError] = useState<{ rating?: string; text?: string }>({});
  const [reviewText, setReviewText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionImageUrl, setSessionImageUrl] = useState('');
  const [guideNickname, setGuideNickname] = useState('');
  const [guideProfileImageUrl, setGuideProfileImageUrl] = useState('');
  const [hasWrittenReview, setHasWrittenReview] = useState(false);
  const [reviewId, setReviewId] = useState<number | null>(null);

  // 세션 정보 로드
  useEffect(() => {
    const loadSessionData = async () => {
      if (!sessionId) {
        setIsLoading(false);
        return;
      }

      try {
        const sessionData = await getSession(parseInt(sessionId));
        if (sessionData) {
          setSessionTitle(sessionData.title);
          setSessionImageUrl(sessionData.imageUrls?.[0] || '');
          setHasWrittenReview(sessionData.hasWrittenReview ?? false);

          // 가이드 정보 찾기
          const guide = sessionData.participants.find(
            (p) => p.role === 'GUIDE'
          );
          if (guide) {
            setGuideNickname(guide.nickname);
            setGuideProfileImageUrl(guide.profileImageUrl);
          }

          // 이미 작성한 리뷰가 있는 경우 리뷰 ID 조회
          if (sessionData.hasWrittenReview && sessionData.templateId && user) {
            try {
              const reviewsResponse = await reviewsApi.getReviewsByTemplate(
                sessionData.templateId
              );
              // 서버는 목록을 reviews 로 준다 (다른 리뷰 화면과 같은 방식으로 둘 다 받음)
              const reviewList: ReviewData[] =
                (reviewsResponse.data as any)?.reviews ??
                reviewsResponse.data?.review;
              if (reviewList) {
                // 현재 사용자가 작성한 리뷰 찾기 (닉네임으로 비교)
                const myReview = reviewList.find(
                  (review) => review.authorNickname === user.nickname
                );
                if (myReview) {
                  setReviewId(myReview.reviewId);
                  // 기존 리뷰 내용 불러오기
                  setRating(myReview.rating);
                  setReviewText(myReview.content);
                }
              }
            } catch (error) {
              console.error('리뷰 조회 실패:', error);
            }
          }
        }
      } catch (error) {
        console.error('세션 정보 로드 실패:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadSessionData();
  }, [sessionId, user]);

  // 별점 설정 (1-5개만 가능)
  const handleStarPress = (starCount: number) => {
    setRating(starCount);
    setFieldError((e) => ({ ...e, rating: undefined }));
  };

  // 리뷰 제출
  const handleSubmitReview = async () => {
    const nextError = {
      rating: rating === 0 ? '별점을 골라 주세요' : undefined,
      text: reviewText.trim() ? undefined : '한줄평을 입력해 주세요',
    };
    setFieldError(nextError);
    if (nextError.rating || nextError.text) {
      return;
    }

    const alertTitle = hasWrittenReview ? '리뷰 수정' : '리뷰 작성';
    const alertMessage = hasWrittenReview
      ? '리뷰를 수정하시겠습니까?'
      : '리뷰를 작성하시겠습니까?';
    const confirmText = hasWrittenReview ? '수정' : '작성';

    Alert.alert(alertTitle, alertMessage, [
      {
        text: '취소',
        style: 'cancel',
      },
      {
        text: confirmText,
        onPress: async () => {
          if (!sessionId) {
            Toast.show({
              type: 'error',
              text1: '여행 정보를 불러오지 못했어요',
            });
            return;
          }

          try {
            setIsSubmitting(true);
            let response;

            if (hasWrittenReview && reviewId) {
              // 리뷰 수정
              response = await reviewsApi.updateReview(
                reviewId,
                reviewText,
                rating
              );
            } else {
              // 리뷰 생성
              response = await reviewsApi.createReview(
                parseInt(sessionId),
                reviewText,
                rating
              );
            }

            if (response.code === 201 || response.code === 0) {
              Toast.show({
                type: 'success',
                text1: hasWrittenReview
                  ? '리뷰를 고쳤어요'
                  : '리뷰를 남겼어요',
                text2: '소중한 리뷰 고마워요.',
              });
              router.back();
            }
          } catch (error) {
            console.error('리뷰 처리 에러:', error);
            Toast.show({
              type: 'error',
              text1: hasWrittenReview
                ? '리뷰를 고치지 못했어요'
                : '리뷰를 남기지 못했어요',
              text2: errorReason(error),
            });
          } finally {
            setIsSubmitting(false);
          }
        },
      },
    ]);
  };

  return (
    <CustomSafeAreaView edges={['top', 'left', 'right', 'bottom']}>
      <CustomKeyboardAvoidingView>
        <View className='flex-1 bg-white'>
          <ScreenHeader title={hasWrittenReview ? '리뷰 고치기' : '리뷰 남기기'} />

          <ScrollView
            className='flex-1'
            contentContainerClassName='px-5 pt-4 pb-6'
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps='handled'
          >
            {/* 어떤 여행에 대한 후기인지: 목록 한 줄과 같은 모양 */}
            <View className='flex-row items-center'>
              <View className='w-[64px] h-[64px] rounded-[10px] bg-[#F3F4F6] overflow-hidden items-center justify-center mr-3'>
                {isLoading ? (
                  <ActivityIndicator size='small' color='#5B67F5' />
                ) : sessionImageUrl ? (
                  <Image
                    source={{ uri: sessionImageUrl }}
                    style={{ width: 64, height: 64 }}
                    contentFit='cover'
                  />
                ) : (
                  <Ionicons name='image-outline' size={24} color='#9CA3AF' />
                )}
              </View>
              <View className='flex-1'>
                <Text className='text-[15px] font-semibold text-gray-900' numberOfLines={2}>
                  {isLoading ? '불러오는 중…' : sessionTitle || '제목 없음'}
                </Text>
                <View className='flex-row items-center mt-1'>
                  {guideProfileImageUrl ? (
                    <Image
                      source={{ uri: guideProfileImageUrl }}
                      style={{ width: 18, height: 18, borderRadius: 9 }}
                      contentFit='cover'
                    />
                  ) : (
                    <Ionicons name='person-circle' size={18} color='#D1D5DB' />
                  )}
                  <Text className='text-[13px] text-gray-500 ml-[6px]'>
                    {guideNickname ? `${guideNickname} 가이드` : '가이드'}
                  </Text>
                </View>
              </View>
            </View>

            <View className='h-[8px] bg-[#F3F4F6] -mx-5 my-5' />

            {/* 별점 */}
            <Text className='text-[17px] font-bold text-gray-900'>여행은 어떠셨나요?</Text>
            <View className='flex-row justify-center items-center mt-3'>
              {[1, 2, 3, 4, 5].map((starCount) => (
                <TouchableOpacity
                  key={starCount}
                  className='p-[6px]'
                  onPress={() => handleStarPress(starCount)}
                  activeOpacity={0.7}
                  accessibilityLabel={`별점 ${starCount}점`}
                >
                  <Ionicons
                    name={starCount <= rating ? 'star' : 'star-outline'}
                    size={36}
                    color={starCount <= rating ? '#FF9E30' : '#D1D5DB'}
                  />
                </TouchableOpacity>
              ))}
            </View>
            {fieldError.rating && (
              <Text className='text-[12px] text-red-500 text-center mt-[4px]'>{fieldError.rating}</Text>
            )}

            {/* 한줄평 */}
            <Text className='text-[17px] font-bold text-gray-900 mt-7'>한줄평</Text>
            <Text className='text-[13px] text-gray-500 mt-1'>
              가이드 프로필에서 다른 여행객도 볼 수 있어요
            </Text>
            <View
              className={`bg-gray-50 rounded-xl p-[14px] min-h-[120px] relative mt-3 border ${fieldError.text ? 'border-red-500' : 'border-transparent'}`}
            >
              <TextInput
                className='text-[15px] leading-[22px] text-gray-900 flex-1 min-h-[80px]'
                value={reviewText}
                onChangeText={(text) => {
                  setReviewText(text);
                  if (fieldError.text) setFieldError((e) => ({ ...e, text: undefined }));
                }}
                placeholder='여행은 어땠는지 짧게 남겨 주세요'
                placeholderTextColor='#9CA3AF'
                multiline
                textAlignVertical='top'
                maxLength={200}
              />
              <Text className='absolute bottom-[8px] right-[12px] text-[12px] text-gray-400'>
                {reviewText.length}/200
              </Text>
            </View>
            {fieldError.text && (
              <Text className='text-[12px] text-red-500 mt-[6px]'>{fieldError.text}</Text>
            )}
          </ScrollView>

          <BottomCTA
            label={hasWrittenReview ? '수정 완료' : '리뷰 남기기'}
            onPress={handleSubmitReview}
            loading={isSubmitting}
          />
        </View>
      </CustomKeyboardAvoidingView>
    </CustomSafeAreaView>
  );
};

export default ReviewWriteScreen;
