import { ViewProps } from "react-native";
import { Edge, SafeAreaView } from "react-native-safe-area-context";

interface SafeViewProps {
  children: React.ReactNode;
  style?: ViewProps['style'];
  edges?: Edge[];
}

// 아래쪽은 기본으로 비운다: 탭 화면은 탭바가 이미 하단 안전 영역을 차지하므로,
// 여기서 또 넣으면 내용과 탭바 사이에 빈 띠가 생긴다. 탭바가 없는 화면만 'bottom' 을 넘긴다.
const DEFAULT_EDGES: Edge[] = ['top', 'left', 'right'];

const CustomSafeAreaView = ({ children, style, edges = DEFAULT_EDGES } : SafeViewProps) => {
  return (
    <SafeAreaView
      style={[{ flex: 1, backgroundColor: '#FFFFFF' }, style]}
      edges={edges}
    >
      { children }
    </SafeAreaView>
  )
}


export default CustomSafeAreaView;