// EXPO_PUBLIC_MOCK=1 일 때 서버 대신 응답하는 axios adapter.
// 조회는 mocks/data.ts 의 가짜 데이터를 돌려주고, 저장·수정·삭제는 성공한 척만 한다 (아무것도 바뀌지 않음).
import { getTokens } from '@/lib/tokenStorage';
import { AuthDecodedToken } from '@/types/auth';
import { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { jwtDecode } from 'jwt-decode';
import {
  chatMessages,
  COMPLETED_IDS,
  findTemplate,
  findTrip,
  locations,
  ME,
  MockTrip,
  NOTICES,
  OTHER_GUIDE,
  PARTICIPATING_IDS,
  REVIEWS,
  TEMPLATES,
  TRIPS,
  WISHLIST_IDS,
} from './data';

export const IS_MOCK = process.env.EXPO_PUBLIC_MOCK === '1';

// 역할 전환은 서버 대신 여기서만 바꾼다
let role: 'GUIDE' | 'TRAVELER' = 'GUIDE';

// 로그아웃 상태에서 mock 으로 로그인할 때 쓰는 서명 없는 토큰 (jwtDecode 는 서명을 확인하지 않음)
const FAKE_TOKEN = `e30.${btoa(JSON.stringify({ userId: 1, role: 'GUIDE' }))}.mock`;

const myId = async () => {
  const { accessToken } = await getTokens();
  try {
    return accessToken ? jwtDecode<AuthDecodedToken>(accessToken).userId : 1;
  } catch {
    return 1;
  }
};

const summary = ({ guide, participants, templateId, hasWrittenReview, ...info }: MockTrip) => info;

const tripDetail = async (t: MockTrip) => {
  const id = await myId();
  const tpl = findTemplate(t.templateId);
  const guide =
    t.guide === 'ME'
      ? { userId: id, nickname: ME.nickname, profileImageUrl: ME.profileImageUrl, role: 'GUIDE' as const }
      : OTHER_GUIDE;
  const isMyTrip = role === 'GUIDE' && t.guide === 'ME';
  return {
    templateId: t.templateId,
    title: t.title,
    content: tpl.content,
    regionIds: tpl.regionIds,
    tagIds: tpl.tagIds,
    imageUrls: tpl.imageUrls,
    maxParticipants: t.maxParticipants,
    currentParticipants: t.currentParticipants,
    startDate: t.startDate,
    endDate: t.endDate,
    status: t.status,
    participants: [guide, ...t.participants],
    isParticipating: role === 'TRAVELER' && PARTICIPATING_IDS.concat(COMPLETED_IDS).includes(t.tripId),
    hasWrittenReview: t.hasWrittenReview,
    guideProfileId: t.guide === 'ME' ? ME.guideProfileId : 2,
    isMyTrip,
    isInWishlist: WISHLIST_IDS.includes(t.tripId),
    roomId: t.roomId ?? 0,
  };
};

const byStatus = (trips: MockTrip[], statuses?: string[] | string) => {
  const list = statuses ? ([] as string[]).concat(statuses) : [];
  return list.length ? trips.filter((t) => list.includes(t.status)) : trips;
};

// 이어 불러오기를 확인할 수 있게 실제(10개)보다 작게 나눈다
const PAGE_SIZE = 2;
const pageOf = <T,>(list: T[], c: InternalAxiosRequestConfig) => {
  const page = Number(c.params?.page ?? 0);
  return { items: list.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), hasNext: (page + 1) * PAGE_SIZE < list.length, page };
};
const tripPage = (list: MockTrip[], c: InternalAxiosRequestConfig) => {
  const { items, hasNext } = pageOf(list, c);
  return { trips: items.map(summary), hasNext };
};

type Handler = (m: RegExpMatchArray, config: InternalAxiosRequestConfig) => unknown;

// [method, path 정규식, 응답 data, 응답 code]
const routes: [string, RegExp, Handler, number?][] = [
  // 인증
  ['post', /^\/auth\/login\/KAKAO$/, () => ({ accessToken: FAKE_TOKEN, refreshToken: FAKE_TOKEN, isNewUser: false })],
  ['post', /^\/auth\/reissue$/, async () => {
    const { accessToken, refreshToken } = await getTokens();
    return { accessToken: accessToken ?? FAKE_TOKEN, refreshToken: refreshToken ?? FAKE_TOKEN };
  }],

  // 사용자
  ['get', /^\/users\/me$/, () => ({ nickname: ME.nickname, role, profileImageUrl: ME.profileImageUrl, tagIds: ME.tagIds })],
  ['post', /^\/users\/me\/switch-to-(guide|traveler)$/, async (m) => {
    role = m[1] === 'guide' ? 'GUIDE' : 'TRAVELER';
    // 지금 토큰을 그대로 돌려준다 (mock 을 꺼도 다시 로그인할 필요 없게)
    const { accessToken, refreshToken } = await getTokens();
    return { accessToken: accessToken ?? FAKE_TOKEN, refreshToken: refreshToken ?? FAKE_TOKEN };
  }],
  ['patch', /^\/users\/me\/profile-image$/, () => ({ profileImageUrl: ME.profileImageUrl })],

  // 여행
  ['get', /^\/trips\/me$/, (_, c) => tripPage(byStatus(TRIPS.filter((t) => t.guide === 'ME'), c.params?.statuses), c)],
  ['get', /^\/trips\/participating$/, (_, c) => tripPage(byStatus(TRIPS.filter((t) => PARTICIPATING_IDS.includes(t.tripId)), c.params?.statuses), c)],
  ['get', /^\/trips\/completed$/, (_, c) => {
    const { items, hasNext } = pageOf(TRIPS.filter((t) => COMPLETED_IDS.includes(t.tripId)), c);
    return { trips: items.map((t) => ({ ...summary(t), hasWrittenReview: t.hasWrittenReview })), hasNext };
  }],
  ['get', /^\/trips\/search$/, (_, c) => {
    const keyword = (c.params?.keyword ?? '').trim();
    return tripPage(TRIPS.filter((t) => t.status === 'RECRUITING' && (!keyword || t.title.includes(keyword))), c);
  }],
  ['get', /^\/trips\/(\d+)$/, (m) => tripDetail(findTrip(+m[1]))],
  ['get', /^\/trips\/(\d+)\/itineraries$/, (m) => {
    const t = findTrip(+m[1]);
    return { itineraries: findTemplate(t.templateId).itineraries.map((i) => ({ ...i, startDate: t.startDate })) };
  }],
  ['post', /^\/trips$/, () => ({ tripId: 11 }), 201],
  ['post', /^\/participation\/trips\/(\d+)$/, (m) => ({ participationId: 1, tripId: +m[1], currentParticipants: findTrip(+m[1]).currentParticipants + 1 }), 201],

  // 여행 계획
  ['get', /^\/templates\/me$/, (_, c) => {
    const { items, hasNext } = pageOf(TEMPLATES, c);
    return {
      templates: items.map((t) => ({ templateId: t.templateId, title: t.title, firstImageUrl: t.imageUrls[0] ?? '', regionIds: t.regionIds })),
      hasNext,
    };
  }],
  ['get', /^\/templates\/(\d+)$/, (m) => {
    const { itineraries, templateId, ...detail } = findTemplate(+m[1]);
    return detail;
  }],
  ['get', /^\/templates\/(\d+)\/itineraries$/, (m) => ({ itineraries: findTemplate(+m[1]).itineraries })],
  ['post', /^\/templates$/, () => {
    const { templateId, title, content, imageUrls } = TEMPLATES[0];
    return { templateId, title, content, imageUrls };
  }, 201],

  // 가이드 프로필
  ['get', /^\/guide-profiles\/(me|\d+)$/, (m, c) => {
    const other = m[1] !== 'me' && +m[1] !== ME.guideProfileId;
    return {
      nickname: other ? OTHER_GUIDE.nickname : ME.nickname,
      userImageUrl: other ? OTHER_GUIDE.profileImageUrl : ME.profileImageUrl,
      guideImageUrl: other ? undefined : ME.guideImageUrl,
      bio: other ? '[테스트] 다른 가이드의 소개예요.' : ME.bio,
      tags: other ? [3, 13] : ME.tagIds,
      portfolios: other ? [] : [
        { type: 'INSTAGRAM', url: 'https://instagram.com/' },
        { type: 'YOUTUBE', url: 'https://youtube.com/' },
      ],
      trips: tripPage(TRIPS.filter((t) => (t.guide === 'ME') !== other), c),
    };
  }],

  // 리뷰
  ['get', /^\/reviews\/(guide|template)\/(\d+)$/, () => ({
    averageRating: 4.7,
    totalReviewCount: REVIEWS.length,
    review: REVIEWS,
  })],
  ['post', /^\/reviews$/, () => REVIEWS[0], 201],
  ['put', /^\/reviews\/(\d+)$/, () => REVIEWS[0]],

  // 여행 방
  ['get', /^\/rooms\/(\d+)\/messages$/, async (m) => ({
    messages: chatMessages(+m[1], await myId(), role).reverse(),
    hasNext: false,
  })],
  ['get', /^\/rooms\/(\d+)\/notices$/, (_, c) => {
    const { items, page } = pageOf(NOTICES, c);
    return {
      notices: items.map(({ content, ...n }) => n),
      totalPages: Math.ceil(NOTICES.length / PAGE_SIZE),
      currentPage: page,
      totalElements: NOTICES.length,
    };
  }],
  ['get', /^\/rooms\/(\d+)\/notices\/(\d+)$/, (m) => NOTICES.find((n) => n.noticeId === +m[2]) ?? NOTICES[0]],
  ['post', /^\/rooms\/(\d+)\/notices$/, () => NOTICES[0], 201],
  ['patch', /^\/rooms\/(\d+)\/notices\/(\d+)$/, () => NOTICES[0]],
  ['get', /^\/rooms\/(\d+)\/locations$/, async () => locations(await myId())],

  // 위시리스트
  ['get', /^\/wishlist$/, (_, c) => tripPage(TRIPS.filter((t) => WISHLIST_IDS.includes(t.tripId)), c)],
  ['post', /^\/wishlist\/(\d+)$/, () => ({}), 201],
];

export const mockAdapter: AxiosAdapter = async (config) => {
  const method = (config.method ?? 'get').toLowerCase();
  const path = (config.url ?? '').split('?')[0];
  const route = routes.find(([m, re]) => m === method && re.test(path));

  // 목록에 없는 저장·수정·삭제는 성공한 척만 한다
  const data = route ? await route[2](path.match(route[1])!, config) : method === 'get' ? undefined : {};
  const code = route?.[3] ?? 200;
  if (data === undefined) console.warn('[mock] 응답이 없는 요청:', method, path);

  // 화면 전환이 너무 순간적이지 않게 약간 기다림
  await new Promise((r) => setTimeout(r, 150));

  const status = data === undefined ? 404 : code;
  const response: AxiosResponse = {
    data: { code: status, message: 'mock', data },
    status,
    statusText: 'mock',
    headers: {},
    config,
  };
  if (status >= 400) {
    const error = Object.assign(new Error(`[mock] ${method} ${path}`), { isAxiosError: true, response, config });
    throw error;
  }
  return response;
};
