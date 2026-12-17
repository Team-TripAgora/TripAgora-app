// 로그인하지 않은 채 공유 링크로 들어온 여행 화면 주소.
// 로그인(또는 가입)을 마치면 홈 대신 그 화면으로 보낸다. 앱을 끄면 사라지는 메모리 값이다.
let pending: string | null = null;

export const setPendingLink = (path: string) => {
  pending = path;
};
export const getPendingLink = () => pending;
export const clearPendingLink = () => {
  pending = null;
};
