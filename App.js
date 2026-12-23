import React, { useState } from 'react';
import MapView, { Marker } from 'react-native-maps';
import { StyleSheet, View } from 'react-native';

const INITIAL_REGION = {
  latitude: 37.78825,
  longitude: -122.4324,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

export default function App() {
  const [markers, setMarkers] = useState([
    { latitude: INITIAL_REGION.latitude, longitude: INITIAL_REGION.longitude },
  ]);

  const handleMapPress = (event) => {
    const coordinate = event.nativeEvent.coordinate;
    setMarkers((currentMarkers) => [...currentMarkers, coordinate]);
  };

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={INITIAL_REGION}
        onPress={handleMapPress}
      >
        {markers.map((coordinate, index) => (
          <Marker key={index} coordinate={coordinate} title={`Marqueur ${index + 1}`} />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    width: '100%',
    height: '100%',
  },
});
