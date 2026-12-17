import { isAxiosError } from 'axios';

const RETRY_HINT = '잠시 후 다시 시도해 주세요.';

/**
 * 실패 토스트의 두 번째 줄에 쓸 이유.
 * 서버가 응답에 실패 이유(message)를 주면 그 문장을, 없으면(네트워크 끊김, 앱 내부 오류 등) 다시 시도 안내를 돌려준다.
 * services/ 의 함수들은 axios 오류를 그대로 던져야 이 이유가 살아남는다.
 */
export const errorReason = (error: unknown): string => {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    return typeof message === 'string' && message.trim() ? message : RETRY_HINT;
  }
  return RETRY_HINT;
};
