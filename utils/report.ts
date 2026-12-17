import { Alert, Linking } from 'react-native';

const SUPPORT_EMAIL = 'support@tripagora.kr';

/**
 * 운영팀(support@tripagora.kr)에게 보낼 메일 작성 화면을 엽니다. 메일 앱이 없으면 주소를 안내합니다.
 * @param subject 메일 제목 (예: `[문의] Trip Agora`)
 * @param body 본문에 미리 채울 내용
 */
export const openSupportMail = async (subject: string, body = '') => {
  const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('메일 앱을 열지 못했어요', `${SUPPORT_EMAIL} 로 제목 "${subject}"을 적어 보내 주세요.`);
  }
};

/**
 * 신고 메일 작성 화면을 엽니다.
 * @param subject 메일 제목 (예: `[신고] 여행 #12`)
 */
export const openReportMail = (subject: string) => openSupportMail(subject, '사유:\n');
