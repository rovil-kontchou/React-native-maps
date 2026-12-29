import React, { useRef, useState } from 'react';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { MaterialIcons } from '@expo/vector-icons';
import { ActivityIndicator, Alert, Keyboard, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

const INITIAL_REGION = {
  latitude: 37.78825,
  longitude: -122.4324,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

const CATEGORIES = [
  { label: 'Cafés', tag: 'amenity', value: 'cafe' },
  { label: 'Restaurants', tag: 'amenity', value: 'restaurant' },
  { label: 'Parcs', tag: 'leisure', value: 'park' },
];

const distanceInMeters = (a, b) => {
  const radians = (degrees) => degrees * Math.PI / 180;
  const lat = radians(b.latitude - a.latitude);
  const lon = radians(b.longitude - a.longitude);
  const h = Math.sin(lat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(lon / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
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
  const [nearby, setNearby] = useState(null);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  const discoverNearby = async (category) => {
    if (nearbyLoading) return;
    setNearbyLoading(true);
    setNearby(null);
    Keyboard.dismiss();
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Localisation refusée', 'Autorise la localisation dans les paramètres pour découvrir les lieux à proximité.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({});
      const origin = { latitude: coords.latitude, longitude: coords.longitude };
      const overpassQuery = `[out:json][timeout:20];nwr["${category.tag}"="${category.value}"]["name"](around:2000,${origin.latitude},${origin.longitude});out center;`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      let response;
      try {
        response = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(overpassQuery)}`,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      if (!response.ok) throw new Error('Service indisponible');
      const data = await response.json();
      if (!Array.isArray(data.elements)) throw new Error('Réponse invalide');
      const places = data.elements.map((item) => {
        const latitude = item.lat ?? item.center?.lat;
        const longitude = item.lon ?? item.center?.lon;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !item.tags?.name) return null;
        const coordinate = { latitude, longitude };
        return { id: `${item.type}/${item.id}`, name: item.tags.name, coordinate, distance: distanceInMeters(origin, coordinate) };
      }).filter(Boolean).sort((a, b) => a.distance - b.distance).slice(0, 20);
      setDetailsVisible(false);
      setNearby({ category: category.label, places });
    } catch {
      Alert.alert('Découverte indisponible', 'Vérifie la localisation et la connexion Internet, puis réessaie.');
    } finally {
      setNearbyLoading(false);
    }
  };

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
    mapRef.current?.animateToRegion({
      ...coordinate,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    });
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
      <View style={styles.categories}>
        {CATEGORIES.map((category) => (
          <Pressable key={category.value} style={styles.category} onPress={() => discoverNearby(category)} disabled={nearbyLoading} accessibilityRole="button" accessibilityLabel={`${category.label} à proximité`} accessibilityState={{ disabled: nearbyLoading }}>
            <Text style={styles.categoryText}>{category.label}</Text>
          </Pressable>
        ))}
        {nearbyLoading && <ActivityIndicator color="#2563eb" />}
      </View>
      {nearby && (
        <View style={styles.nearbyPanel}>
          <View style={styles.cardHeader}>
            <Text style={styles.title}>{nearby.category} à moins de 2 km</Text>
            <Pressable onPress={() => setNearby(null)} accessibilityRole="button" accessibilityLabel="Fermer les lieux à proximité" hitSlop={12}>
              <Text style={styles.close}>Fermer</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
            {nearby.places.length === 0 && <Text>Aucun lieu trouvé à proximité.</Text>}
            {nearby.places.map((result) => (
              <Pressable key={result.id} style={styles.result} accessibilityRole="button" accessibilityLabel={`${result.name}, à ${Math.round(result.distance)} mètres`} onPress={() => {
                setPlace({ name: result.name, coordinate: result.coordinate });
                setNearby(null);
                setDetailsVisible(true);
                mapRef.current?.animateToRegion({ ...result.coordinate, latitudeDelta: 0.005, longitudeDelta: 0.005 });
              }}>
                <Text style={styles.resultName}>{result.name}</Text>
                <Text>{result.distance < 1000 ? `${Math.round(result.distance)} m` : `${(result.distance / 1000).toFixed(1)} km`}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={styles.attribution} onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}>© contributeurs OpenStreetMap</Text>
        </View>
      )}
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
  categories: {
    position: 'absolute', top: 120, left: 16, right: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  category: { backgroundColor: 'white', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 10, elevation: 3 },
  categoryText: { color: '#1e40af', fontWeight: '600' },
  nearbyPanel: { position: 'absolute', top: 172, left: 16, right: 16, maxHeight: '45%', padding: 16, borderRadius: 12, backgroundColor: 'white', elevation: 5 },
  results: { flexGrow: 0 },
  result: { minHeight: 48, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#cbd5e1' },
  resultName: { flex: 1, marginRight: 8 },
  attribution: { fontSize: 12, color: '#475569', marginTop: 8 },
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
