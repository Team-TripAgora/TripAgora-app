// 화면 확인용 가짜 데이터. EXPO_PUBLIC_MOCK=1 일 때만 쓰인다 (mocks/adapter.ts).
import { ChatMessage } from '@/types/chat';
import { UserLocation } from '@/types/location-sharing';
import { NoticeGetDetailData } from '@/types/notices';
import { ReviewData } from '@/types/reviews';
import { Participant, SessionInfo, SessionStatus } from '@/types/sessions';
import { TemplateItinerary } from '@/types/templates';

const img = (seed: string, w = 800, h = 600) =>
  `https://picsum.photos/seed/tripagora-${seed}/${w}/${h}`;

const ymd = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// 서버처럼 UTC 시각을 'Z' 없이 보낸다 (앱이 'Z' 를 붙여서 읽음)
const isoAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60 * 1000).toISOString().slice(0, 19);

// --- 사람 ---

export const OTHER_USERS: Participant[] = [
  { userId: 9001, nickname: '민지', profileImageUrl: img('u1', 200, 200), role: 'TRAVELER' },
  { userId: 9002, nickname: '현우', profileImageUrl: '', role: 'TRAVELER' },
  { userId: 9003, nickname: '서연', profileImageUrl: img('u3', 200, 200), role: 'TRAVELER' },
  { userId: 9004, nickname: '도윤', profileImageUrl: img('u4', 200, 200), role: 'TRAVELER' },
];
export const OTHER_GUIDE: Participant = {
  userId: 9100,
  nickname: '[테스트] 서울토박이',
  profileImageUrl: img('g2', 200, 200),
  role: 'GUIDE',
};

export const ME = {
  nickname: '[테스트] 나',
  profileImageUrl: img('me', 200, 200),
  tagIds: [3, 6, 13],
  guideProfileId: 1,
  bio: '서울에서 나고 자란 가이드예요. 골목 맛집과 숨은 산책길을 좋아합니다.\n천천히 걸으며 동네 이야기를 들려 드릴게요.',
  guideImageUrl: img('banner', 1200, 600),
};

// --- 여행 계획(템플릿) ---

interface MockTemplate {
  templateId: number;
  title: string;
  content: string;
  regionIds: number[];
  tagIds: number[];
  imageUrls: string[];
  itineraries: TemplateItinerary[];
}

let itineraryId = 1;
const it = (
  day: number,
  startTime: string,
  location: string,
  content: string,
  latitude: number,
  longitude: number
): TemplateItinerary => ({
  id: itineraryId++,
  day,
  startTime,
  location,
  content,
  latitude,
  longitude,
});

export const TEMPLATES: MockTemplate[] = [
  {
    templateId: 1,
    title: '[테스트] 홍대·연남 골목 투어',
    content:
      '홍대입구역에서 시작해 연남동 골목과 경의선숲길을 걷고, 망원시장에서 간식으로 마무리하는 하루 코스예요.\n\n둘째 날에는 합정·상수의 카페 거리를 둘러봅니다.',
    regionIds: [113],
    tagIds: [6, 14, 10],
    imageUrls: [img('t1a'), img('t1b'), img('t1c')],
    itineraries: [
      it(1, '10:00', '홍대입구역 3번 출구', '모여서 인사하고 출발해요', 37.557192, 126.924395),
      it(1, '11:00', '경의선숲길 연남동 구간', '숲길 따라 산책', 37.560946, 126.922745),
      it(1, '13:00', '연남동 골목 식당', '점심', 37.563516, 126.925941),
      it(1, '15:30', '망원시장', '시장 간식 투어', 37.555963, 126.906206),
      it(2, '11:00', '합정역', '둘째 날 모임', 37.549463, 126.913739),
      it(2, '12:30', '상수동 카페 거리', '카페 두 곳 들르기', 37.547834, 126.922852),
    ],
  },
  {
    templateId: 2,
    title: '[테스트] 북촌 한옥마을과 경복궁 산책',
    content: '경복궁을 둘러본 뒤 북촌 한옥마을과 삼청동 길을 천천히 걷는 코스예요.',
    regionIds: [123],
    tagIds: [3, 1],
    imageUrls: [img('t2a'), img('t2b')],
    itineraries: [
      it(1, '09:30', '경복궁 광화문', '입장권은 미리 준비해 주세요', 37.575929, 126.976849),
      it(1, '12:00', '삼청동 수제비', '점심', 37.583373, 126.981552),
      it(1, '14:00', '북촌 한옥마을', '골목 사진 찍기 좋은 곳', 37.582604, 126.983998),
      it(1, '16:00', '인사동 쌈지길', '기념품 구경', 37.574013, 126.985112),
    ],
  },
  {
    templateId: 3,
    title: '[테스트] 한강 야경 자전거',
    content: '여의도 한강공원에서 자전거를 빌려 반포대교 달빛무지개분수까지 달려요.',
    regionIds: [120, 121],
    tagIds: [2, 13],
    imageUrls: [],
    itineraries: [
      it(1, '18:30', '여의나루역', '자전거 대여', 37.527098, 126.932901),
      it(1, '20:00', '반포 달빛무지개분수', '분수쇼 관람', 37.51169, 126.995969),
    ],
  },
];

export const findTemplate = (id: number) =>
  TEMPLATES.find((t) => t.templateId === id) ?? TEMPLATES[0];

// --- 여행 ---

export interface MockTrip extends SessionInfo {
  templateId: number;
  guide: 'ME' | 'OTHER';
  participants: Participant[];
  hasWrittenReview: boolean;
}

const trip = (
  tripId: number,
  templateId: number,
  status: SessionStatus,
  startOffset: number,
  guide: 'ME' | 'OTHER',
  participants: Participant[],
  maxParticipants: number,
  extra: Partial<MockTrip> = {}
): MockTrip => {
  const t = findTemplate(templateId);
  const days = Math.max(...t.itineraries.map((i) => i.day));
  return {
    tripId,
    templateId,
    title: t.title,
    firstImageUrl: t.imageUrls[0] ?? '',
    regionIds: t.regionIds,
    maxParticipants,
    currentParticipants: participants.length,
    startDate: ymd(startOffset),
    endDate: ymd(startOffset + days - 1),
    status,
    guide,
    participants,
    hasWrittenReview: false,
    roomId: status === 'RECRUITING' ? undefined : 500 + tripId,
    ...extra,
  };
};

export const TRIPS: MockTrip[] = [
  trip(11, 1, 'RECRUITING', 10, 'ME', OTHER_USERS.slice(0, 2), 6),
  trip(12, 2, 'IN_PROGRESS', 0, 'ME', OTHER_USERS, 5),
  trip(13, 3, 'RECRUITMENT_CLOSED', 3, 'ME', OTHER_USERS.slice(1, 4), 3),
  trip(14, 1, 'COMPLETED', -20, 'ME', OTHER_USERS.slice(0, 3), 4),
  trip(15, 2, 'COMPLETED', -40, 'OTHER', OTHER_USERS.slice(2), 4, { hasWrittenReview: true }),
  trip(16, 2, 'RECRUITING', 14, 'OTHER', OTHER_USERS.slice(3), 8),
  trip(17, 3, 'RECRUITING', 21, 'OTHER', [], 4),
];

export const findTrip = (id: number) => TRIPS.find((t) => t.tripId === id) ?? TRIPS[0];
export const findTripByRoom = (roomId: number) =>
  TRIPS.find((t) => t.roomId === roomId) ?? TRIPS[1];

// 여행자로 볼 때 참여 중인 여행 (가이드인 여행도 여행자 화면에서 보이도록 섞음)
export const PARTICIPATING_IDS = [12, 13, 16];
export const COMPLETED_IDS = [14, 15];
export const WISHLIST_IDS = [16, 17, 11];

// --- 여행 방 ---

export const chatMessages = (roomId: number, meId: number, meRole: 'GUIDE' | 'TRAVELER'): ChatMessage[] => {
  const trip = findTripByRoom(roomId);
  const guide = trip.guide === 'ME'
    ? { userId: meId, nickname: ME.nickname, profileImageUrl: ME.profileImageUrl, role: 'GUIDE' as const }
    : OTHER_GUIDE;
  const me = { userId: meId, nickname: ME.nickname, profileImageUrl: ME.profileImageUrl, role: meRole };
  const lines: [typeof guide, string][] = [
    [guide, '안녕하세요! 오늘 함께할 가이드예요. 9시 반에 광화문 앞에서 만나요 😊'],
    [OTHER_USERS[0], '네 좋아요! 조금 일찍 도착할 것 같아요'],
    [OTHER_USERS[1], '저는 지하철에서 내렸어요'],
    [me, '저도 거의 다 왔어요'],
    [OTHER_USERS[2], '혹시 우산 챙겨야 할까요?'],
    [guide, '오후에 비 소식은 없어서 괜찮을 것 같아요. 편한 신발만 챙겨 주세요!'],
    [OTHER_USERS[3], '광화문 앞 해치상 옆에 있어요'],
    [me, '보여요! 지금 가요'],
  ];
  return lines.map(([u, content], i) => ({
    chatMessageId: roomId * 100 + i,
    roomId,
    senderId: u.userId,
    senderNickname: u.nickname,
    senderImageUrl: u.profileImageUrl,
    content,
    sentAt: isoAgo((lines.length - i) * 4),
    senderRole: u.role,
  }));
};

export const NOTICES: NoticeGetDetailData[] = [
  { noticeId: 3, title: '[테스트] 점심 장소가 바뀌었어요', content: '삼청동 수제비 대신 바로 옆 칼국수집으로 갑니다.\n가격은 비슷해요.', createdAt: isoAgo(30) },
  { noticeId: 2, title: '[테스트] 모이는 곳 안내', content: '광화문 앞 해치상 옆에서 9시 30분에 모여요.', createdAt: isoAgo(60 * 20) },
  { noticeId: 1, title: '[테스트] 준비물', content: '편한 신발, 물, 보조배터리를 챙겨 주세요.', createdAt: isoAgo(60 * 48) },
];

export const locations = (meId: number): UserLocation[] => [
  { userId: meId, nickname: ME.nickname, profileImageUrl: ME.profileImageUrl, latitude: 37.5759, longitude: 126.9768, updatedAt: isoAgo(1) },
  { ...pick(OTHER_USERS[0]), latitude: 37.5766, longitude: 126.9772, updatedAt: isoAgo(2) },
  { ...pick(OTHER_USERS[1]), latitude: 37.5741, longitude: 126.9790, updatedAt: isoAgo(5) },
  { ...pick(OTHER_USERS[2]), latitude: 37.5802, longitude: 126.9801, updatedAt: isoAgo(12) },
  // 위치를 아직 공유하지 않은 사람
  { ...pick(OTHER_USERS[3]), latitude: 0, longitude: 0, updatedAt: isoAgo(60) },
];
function pick(u: Participant) {
  return { userId: u.userId, nickname: u.nickname, profileImageUrl: u.profileImageUrl };
}

// --- 리뷰 ---

export const REVIEWS: ReviewData[] = [
  { reviewId: 1, authorNickname: '민지', authorProfile: OTHER_USERS[0].profileImageUrl, content: '골목마다 이야기를 들려 주셔서 시간 가는 줄 몰랐어요. 다음에 또 신청할게요!', rating: 5, createdAt: isoAgo(60 * 24 * 3), templateTitle: TEMPLATES[0].title },
  { reviewId: 2, authorNickname: '현우', authorProfile: '', content: '코스는 좋았는데 조금 빠듯했어요.', rating: 4, createdAt: isoAgo(60 * 24 * 10), templateTitle: TEMPLATES[1].title },
  { reviewId: 3, authorNickname: '서연', authorProfile: OTHER_USERS[2].profileImageUrl, content: '사진 명소를 잘 알려 주셨어요 📸', rating: 5, createdAt: isoAgo(60 * 24 * 30), templateTitle: TEMPLATES[0].title },
];
