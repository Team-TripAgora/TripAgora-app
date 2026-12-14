import { Alert, Linking } from 'react-native';

const SUPPORT_EMAIL = 'support@tripagora.kr';

/**
 * 신고 메일 작성 화면을 엽니다. 메일 앱이 없으면 주소를 안내합니다.
 * @param subject 메일 제목 (예: `[신고] 여행 #12`)
 */
export const openReportMail = async (subject: string) => {
  const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent('사유:\n')}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('신고하기', `${SUPPORT_EMAIL} 로 제목 "${subject}"와 사유를 적어 보내 주세요.`);
  }
};
