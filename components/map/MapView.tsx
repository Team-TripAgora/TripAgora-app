import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, Text, View, ViewProps } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { buildKakaoMapHtml } from './kakaoMapHtml';
import { Camera, ClusterMarkerProp, Coord, MapPath } from './types';

// 카카오 콘솔에 Web 플랫폼으로 등록된 도메인. JS 키는 이 출처에서만 동작한다.
const KAKAO_MAP_BASE_URL = 'https://tripagora.kr';
// 보여 줄 점이 없을 때 지도를 둘 곳 (홍대)
const DEFAULT_FOCUS: Coord = { latitude: 37.551567, longitude: 126.925168 };

interface MapViewProps {
  style?: ViewProps['style'];
  cameraPosition: Camera;
  clusterMarkers?: ClusterMarkerProp[];
  path?: MapPath;
  onMarkerClick?: (markerIdentifier: string) => void;
}

export interface MapViewRef {
  animateCameraTo: (camera: Camera) => void;
  /** 점이 0~1개면 그 곳(없으면 기본 위치)으로 확대, 2개 이상이면 모두 보이게 맞춘다 */
  fitPoints: (points: Coord[]) => void;
}

export const MapView = forwardRef<MapViewRef, MapViewProps>(
  ({ style, cameraPosition, clusterMarkers, path, onMarkerClick }, ref) => {
    const webViewRef = useRef<WebView>(null);
    const isReadyRef = useRef(false);
    const pendingRef = useRef<object[]>([]);
    const [hasError, setHasError] = useState(false);

    // 처음 카메라 위치로만 지도를 만든다 (네이버 initialCamera 와 같은 동작)
    const html = useMemo(
      () => buildKakaoMapHtml(process.env.EXPO_PUBLIC_KAKAO_JS_KEY ?? '', cameraPosition),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      []
    );

    // 지도가 준비되기 전 명령은 모아 두었다가 준비되면 보낸다
    const send = useCallback((cmd: object) => {
      if (!isReadyRef.current) {
        pendingRef.current.push(cmd);
        return;
      }
      webViewRef.current?.injectJavaScript(`window.__cmd(${JSON.stringify(cmd)}); true;`);
    }, []);

    useImperativeHandle(ref, () => ({
      animateCameraTo: (camera) => send({ type: 'moveTo', ...camera }),
      fitPoints: (points) => {
        const coords = points.map(({ latitude, longitude }) => ({ latitude, longitude }));
        if (coords.length >= 2) send({ type: 'fitPoints', points: coords });
        else send({ type: 'moveTo', ...(coords[0] ?? DEFAULT_FOCUS), zoom: 16 });
      },
    }));

    useEffect(() => {
      send({ type: 'setMarkers', markers: clusterMarkers ?? [] });
    }, [clusterMarkers, send]);

    useEffect(() => {
      send({ type: 'setPath', path: path ?? null });
    }, [path, send]);

    const handleMessage = (event: WebViewMessageEvent) => {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') {
        isReadyRef.current = true;
        const pending = pendingRef.current;
        pendingRef.current = [];
        pending.forEach(send);
      } else if (msg.type === 'markerClick') {
        onMarkerClick?.(msg.identifier);
      } else if (msg.type === 'error') {
        console.error('카카오 지도 오류:', msg.message);
        if (!isReadyRef.current) setHasError(true);
      }
    };

    return (
      <View style={style ?? StyleSheet.absoluteFill}>
        <WebView
          ref={webViewRef}
          source={{ html, baseUrl: KAKAO_MAP_BASE_URL }}
          originWhitelist={['*']}
          onMessage={handleMessage}
          scrollEnabled={false}
          bounces={false}
          overScrollMode='never'
          nestedScrollEnabled
          style={styles.webView}
        />
        {hasError && (
          <View style={styles.errorOverlay}>
            <Text style={styles.errorText}>지도를 불러오지 못했습니다</Text>
          </View>
        )}
      </View>
    );
  }
);

MapView.displayName = 'MapView';

const styles = StyleSheet.create({
  webView: { flex: 1, backgroundColor: '#F3F4F6' },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  errorText: { color: '#6B7280', fontSize: 14 },
});
