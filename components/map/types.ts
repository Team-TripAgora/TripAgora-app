// 지도 컴포넌트에서 쓰는 타입. 네이버 지도 라이브러리에서 쓰던 이름과 모양을 그대로 유지한다.

export interface Coord {
  latitude: number;
  longitude: number;
}

/** zoom 은 네이버 기준(클수록 가까움, 16 ≈ 거리 수준) */
export interface Camera extends Coord {
  zoom?: number;
}

/** latitude/longitude 는 영역의 남서쪽(최소) 모서리 */
export interface Region extends Coord {
  latitudeDelta: number;
  longitudeDelta: number;
}

export type CameraAnimationEasing = 'EaseIn' | 'EaseOut' | 'Linear' | 'Fly' | 'None';

export interface CameraMoveBaseParams {
  duration?: number;
  easing?: CameraAnimationEasing;
}

export type MarkerSymbol = 'blue' | 'red';

export interface ClusterMarkerProp extends Coord {
  identifier: string;
  image?: { symbol?: MarkerSymbol; size?: number } | { httpUri: string };
  width?: number;
  height?: number;
  caption?: string;
  captionSize?: number;
  captionColor?: string;
}

/** 일정 순서를 잇는 경로 선 */
export interface MapPath {
  coords: Coord[];
  width: number;
  color: string;
  outlineWidth: number;
  outlineColor: string;
}
