import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AutoCompleteElement } from '../search-bar/AutoComplete';
import SearchWithAutoComplete from '../search-bar/SearchWithAutoComplete';
import { MapOverlayOptions } from './InteractiveMapView';
import { Place } from './types';

// --- Component Props ---

interface MapOverlayOptionProps {
  options?: MapOverlayOptions;
  onCenterToCurrentLocation?: () => void;
  searchQuery: string;
  onSearchChange: (text: string) => void;
  onSearch: (query: string) => void;
  searchPlaces: (query: string) => Promise<Place[]>;
}

// --- Sub-components ---

const CurrentLocationButton = ({ onPress }: { onPress: () => void }) => (
  <TouchableOpacity className='bg-white w-[50px] h-[50px] rounded-[25px] justify-center items-center' style={{ elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4 }} onPress={onPress}>
    <Ionicons name="locate" size={24} color="#333" />
  </TouchableOpacity>
);

/**
 * MapOverlay is a component that displays UI elements on top of a map view.
 * It uses absolute positioning to place content.
 * Use SafeAreaView to avoid system UI like notches.
 */
export const MapOverlay = ({
  options,
  onCenterToCurrentLocation,
  searchQuery,
  onSearchChange,
  onSearch,
  searchPlaces,
}: MapOverlayOptionProps) => {
  const fetchPlaceSuggestions = async (
    query: string
  ): Promise<AutoCompleteElement[]> => {
    try {
      const places = await searchPlaces(query);
      return places.map((place) => ({
        title: place.name,
        description: place.address,
      }));
    } catch (error) {
      console.error('장소 검색 중 에러 발생', error);
      return [];
    }
  };

  return (
    <View className='absolute inset-0' pointerEvents="box-none">
      <SafeAreaView style={{ flex: 1, justifyContent: 'space-between' }} pointerEvents="box-none">
        {/* Top-aligned elements */}
        <View>
          {options?.searchBar && (
            <SearchWithAutoComplete
              query={searchQuery}
              onQueryChange={onSearchChange}
              fetchSuggestions={fetchPlaceSuggestions}
              onSearch={onSearch}
              placeholder="장소 검색..."
            />
          )}
        </View>

        {/* Bottom-aligned elements */}
        <View className='p-[16px] items-end'>
          {options?.currentLocationButton && onCenterToCurrentLocation && (
            <CurrentLocationButton onPress={onCenterToCurrentLocation} />
          )}
        </View>
      </SafeAreaView>
    </View>
  );
};

// --- Styles ---
