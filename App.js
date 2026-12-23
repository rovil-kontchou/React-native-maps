import React, { useRef, useState } from 'react';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { MaterialIcons } from '@expo/vector-icons';
import { ActivityIndicator, Alert, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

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
  const [locating, setLocating] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const handleSearch = async () => {
    const address = query.trim();
    if (searching) return;
    if (!address) {
      Alert.alert('Recherche', 'Saisis une adresse ou un lieu à rechercher.');
      return;
    }
    setSearching(true);
    Keyboard.dismiss();
    try {
      if (Platform.OS === 'android') {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          Alert.alert('Localisation refusée', 'La recherche nécessite l’autorisation de localisation sur Android. Tu peux l’activer dans les paramètres.');
          return;
        }
      }
      const results = await Location.geocodeAsync(address);
      if (!results.length) {
        Alert.alert('Aucun résultat', 'Essaie une adresse plus précise, avec la ville ou le pays.');
        return;
      }
      const { latitude, longitude } = results[0];
      const coordinate = { latitude, longitude };
      setPlace({ name: address, coordinate });
      setDetailsVisible(true);
      mapRef.current?.animateToRegion({ ...coordinate, latitudeDelta: 0.005, longitudeDelta: 0.005 });
    } catch {
      Alert.alert('Recherche indisponible', 'Vérifie ta connexion et réessaie.');
    } finally {
      setSearching(false);
    }
  };

  const handleLocate = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Localisation refusée', 'Autorise la localisation dans les paramètres pour utiliser cette fonction.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({});
      const coordinate = { latitude: coords.latitude, longitude: coords.longitude };
      setPlace({ name: 'Ma position', coordinate });
      setDetailsVisible(false);
      mapRef.current?.animateToRegion({
        ...coordinate,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      });
    } catch {
      Alert.alert('Localisation indisponible', 'Vérifie que la localisation est activée, puis réessaie.');
    } finally {
      setLocating(false);
    }
  };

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
      <View style={styles.searchBar}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher une adresse"
          accessibilityLabel="Adresse ou lieu à rechercher"
          returnKeyType="search"
          onSubmitEditing={handleSearch}
        />
        {query.length > 0 && (
          <Pressable
            style={styles.clearButton}
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Effacer la recherche"
          >
            <MaterialIcons name="close" size={22} color="#64748b" />
          </Pressable>
        )}
        <Pressable
          style={styles.searchButton}
          onPress={handleSearch}
          disabled={searching}
          accessibilityRole="button"
          accessibilityLabel="Rechercher"
          accessibilityState={{ disabled: searching }}
        >
          {searching ? <ActivityIndicator color="#2563eb" /> : <MaterialIcons name="search" size={24} color="#2563eb" />}
        </Pressable>
      </View>
      <Pressable
        style={[styles.locateButton, detailsVisible && styles.locateButtonAboveCard]}
        onPress={handleLocate}
        disabled={locating}
        accessibilityRole="button"
        accessibilityLabel="Centrer sur ma position"
        accessibilityState={{ disabled: locating }}
      >
        {locating ? (
          <ActivityIndicator color="#2563eb" size="small" />
        ) : (
          <MaterialIcons name="my-location" size={24} color="#2563eb" />
        )}
      </Pressable>
      {detailsVisible && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.title}>{place.name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer les détails" hitSlop={12} onPress={() => setDetailsVisible(false)}>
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
  searchBar: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 12,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  searchButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButton: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locateButton: {
    position: 'absolute',
    bottom: 32,
    right: 16,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: 'white',
    elevation: 4,
  },
  locateButtonAboveCard: {
    bottom: 160,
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
