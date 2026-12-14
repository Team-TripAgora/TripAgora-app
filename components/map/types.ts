// 지도 컴포넌트에서 쓰는 타입. 네이버 지도 라이브러리에서 쓰던 이름과 모양을 그대로 유지한다.

export interface Coord {
  latitude: number;
  longitude: number;
}

/** zoom 은 네이버 기준(클수록 가까움, 16 ≈ 거리 수준) */
export interface Camera extends Coord {
  zoom?: number;
}

export interface ClusterMarkerProp extends Coord {
  identifier: string;
  image?: { symbol?: 'blue' | 'red'; size?: number } | { httpUri: string };
  width?: number;
  height?: number;
  caption?: string;
  captionSize?: number;
  captionColor?: string;
}

/** 장소 검색 결과 */
export interface Place extends Coord {
  name: string;
  address: string;
}

/** 일정 순서를 잇는 경로 선 */
export interface MapPath {
  coords: Coord[];
  width: number;
  color: string;
  outlineWidth: number;
  outlineColor: string;
}
