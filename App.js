import React, { useRef, useState } from 'react';
import MapView, { Marker } from 'react-native-maps';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const INITIAL_REGION = {
  latitude: 37.78825,
  longitude: -122.4324,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

export default function App() {
  const mapRef = useRef(null);
  const [place, setPlace] = useState({
    name: 'Emplacement sélectionné',
    coordinate: {
      latitude: INITIAL_REGION.latitude,
      longitude: INITIAL_REGION.longitude,
    },
  });
  const [detailsVisible, setDetailsVisible] = useState(false);

  const handleMapPress = (event) => {
    const { coordinate, name } = event.nativeEvent;
    setPlace({ name: name || 'Emplacement sélectionné', coordinate });
    setDetailsVisible(true);
    mapRef.current?.animateCamera({ center: coordinate });
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={INITIAL_REGION}
        onPress={handleMapPress}
        onPoiClick={handleMapPress}
      >
        <Marker
          coordinate={place.coordinate}
          onPress={(event) => {
            event.stopPropagation();
            setDetailsVisible(true);
          }}
        />
      </MapView>
      {detailsVisible && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.title}>{place.name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer les détails" onPress={() => setDetailsVisible(false)}>
              <Text style={styles.close}>Fermer</Text>
            </Pressable>
          </View>
          <Text>Latitude : {place.coordinate.latitude.toFixed(6)}</Text>
          <Text>Longitude : {place.coordinate.longitude.toFixed(6)}</Text>
        </View>
      )}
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
  card: {
    position: 'absolute',
    bottom: 32,
    left: 16,
    right: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'white',
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 12,
  },
  close: {
    color: '#2563eb',
  },
});
