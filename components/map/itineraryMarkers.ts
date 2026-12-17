import { ClusterMarkerProp, Coord } from './types';

/** 일정 목록(순서대로) → 번호 마커. 선택한 일정은 빨간색에 조금 크게 */
export const toItineraryMarkers = (
  itineraries: (Coord & { id: number })[],
  selectedId?: number | null
): ClusterMarkerProp[] =>
  itineraries.map((itinerary, index) => {
    const isSelected = itinerary.id === selectedId;
    return {
      identifier: itinerary.id.toString(),
      latitude: itinerary.latitude,
      longitude: itinerary.longitude,
      image: { symbol: isSelected ? 'red' : 'blue', size: isSelected ? 24 : 20 },
      caption: (index + 1).toString(),
      captionSize: 12,
      captionColor: '#FFFFFF',
    };
  });
