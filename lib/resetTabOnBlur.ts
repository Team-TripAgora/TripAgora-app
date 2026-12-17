/**
 * 탭을 떠날 때 그 탭의 화면 쌓임을 첫 화면(목록)으로 되돌리는 Tabs `screenListeners`.
 * (돌아왔을 때 예전 편집 화면이 남아 있지 않게)
 *
 * react-navigation 의 `popToTopOnBlur` 옵션은 탭 전환 애니메이션이 중간에 끊기면
 * 실행되지 않아서(finished=false) 직접 처리한다.
 */
export const resetTabOnBlur = ({
  navigation,
  route,
}: {
  navigation: any;
  route: { key: string };
}) => ({
  blur: () => {
    const tab = navigation
      .getState()
      .routes.find((r: any) => r.key === route.key);
    const stack = tab?.state;
    if (stack?.type === 'stack' && stack.key && (stack.index ?? 0) > 0) {
      navigation.dispatch({ type: 'POP_TO_TOP', target: stack.key });
    }
  },
});
