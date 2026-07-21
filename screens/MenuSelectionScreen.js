import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Modal } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Image } from 'expo-image';
import { getDiningHalls, getMenu } from '../services/api';

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Late Night', 'Snacks'];

export default function MenuSelectionScreen({ navigation, route }) {
  const [diningHalls, setDiningHalls] = useState([]);
  const [menuData, setMenuData] = useState({});
  const [loading, setLoading] = useState({});
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const { date, mealType: initialMealType } = route.params || {};
  const [selectedMealType, setSelectedMealType] = useState(initialMealType || 'Breakfast');

  useEffect(() => {
    loadDiningHalls();
  }, []);

  const loadDiningHalls = async () => {
    try {
      const response = await getDiningHalls();
      setDiningHalls(response.data);
      response.data.forEach(hall => loadMenu(hall.id));
    } catch (error) {
      console.error('Error loading dining halls:', error);
      Alert.alert('Error', 'Failed to load dining halls');
    }
  };

  const loadMenu = async (hallId) => {
    setLoading(prev => ({ ...prev, [hallId]: true }));
    try {
      const response = await getMenu(hallId, date);
      setMenuData(prev => ({ ...prev, [hallId]: response.data }));
    } catch (error) {
      console.error('Error loading menu:', error);
    } finally {
      setLoading(prev => ({ ...prev, [hallId]: false }));
    }
  };

  // Count how many menu items are currently available for a given hall
  const getHallItemCount = (hallId) => {
    const items = menuData[hallId] || [];
    return items.filter(item => !item.meal_type || item.meal_type === 'all' || item.meal_type.toLowerCase() === selectedMealType.toLowerCase()).length;
  };

  const openHall = (hall) => {
    navigation.navigate('HallMenu', {
      hallId: hall.id,
      hallName: hall.name,
      date,
      mealType: selectedMealType,
    });
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      {/* Header — matches DashboardScreen's header exactly, with a back button overlaid */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackButton} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={styles.headerBackArrow}>‹</Text>
          <Text style={styles.headerBackLabel}>Back</Text>
        </TouchableOpacity>
        <Image source={require('../assets/novaplate-logo.jpg')} style={styles.headerLogo} contentFit="contain" />
        <Text style={styles.headerTitle}>NovaPlate</Text>
      </View>

      {/* Meal type selector row */}
      <View style={styles.mealTypeBar}>
        <TouchableOpacity style={styles.mealDropdownTrigger} onPress={() => setDropdownOpen(true)}>
          <Text style={styles.mealDropdownText}>{selectedMealType}</Text>
          <Text style={styles.mealDropdownChevron}>▾</Text>
        </TouchableOpacity>
      </View>

      {/* Meal type dropdown modal */}
      <Modal visible={dropdownOpen} transparent animationType="fade" onRequestClose={() => setDropdownOpen(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setDropdownOpen(false)}>
          <View style={styles.dropdownMenu}>
            {MEAL_TYPES.map((mt) => (
              <TouchableOpacity
                key={mt}
                style={[styles.dropdownItem, selectedMealType === mt && styles.dropdownItemActive]}
                onPress={() => { setSelectedMealType(mt); setDropdownOpen(false); }}
              >
                <Text style={[styles.dropdownItemText, selectedMealType === mt && styles.dropdownItemTextActive]}>{mt}</Text>
                {selectedMealType === mt && <Text style={styles.dropdownCheckmark}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      <ScrollView style={styles.menuContainer} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={true}>
        <View style={styles.hallList}>
          {diningHalls.map((hall) => {
            const itemCount = getHallItemCount(hall.id);
            return (
              <TouchableOpacity
                key={hall.id}
                style={styles.hallCard}
                activeOpacity={0.8}
                onPress={() => openHall(hall)}
              >
                <View style={styles.hallCardPhotoPlaceholder} />
                <View style={styles.hallCardBanner}>
                  <Text style={styles.hallCardName}>{hall.name}</Text>
                  <View style={styles.hallCardStatusRow}>
                    <View style={[styles.hallCardDot, itemCount > 0 && styles.hallCardDotActive]} />
                    <Text style={styles.hallCardStatusText}>
                      {loading[hall.id] ? 'Loading…' : `${itemCount} items`}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 20, paddingTop: 60, paddingBottom: 0, backgroundColor: '#fff',
  },
  headerLogo: { width: 60, height: 60, marginRight: 6 },
  headerTitle: { fontSize: 32, fontWeight: 'bold', color: '#003D7A' },
  headerBackButton: {
    position: 'absolute', left: 20, top: 60, zIndex: 1,
    flexDirection: 'row', alignItems: 'center', height: 30,
  },
headerBackArrow: {
  fontSize: 28,
  color: '#003D7A',
  fontWeight: '300',
  lineHeight: 28,
},
headerBackLabel: {
  fontSize: 17,
  color: '#003D7A',
  fontWeight: '500',
  marginLeft: 2,
  marginTop: -2,
},

headerBackButton: {
  position: 'absolute',
  left: 20,
  top: 60,
  zIndex: 1,
  flexDirection: 'row',
  alignItems: 'center',
},

  mealTypeBar: {
    backgroundColor: '#fff', alignItems: 'center', paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  mealDropdownTrigger: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mealDropdownText: { fontSize: 17, fontWeight: '700', color: '#003D7A' },
  mealDropdownChevron: { fontSize: 12, color: '#003D7A', marginTop: 1 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'flex-start', alignItems: 'center', paddingTop: 100,
  },
  dropdownMenu: {
    backgroundColor: '#fff', borderRadius: 14, width: 220,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12, shadowRadius: 16, elevation: 8, overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 16, paddingHorizontal: 20,
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  dropdownItemActive: { backgroundColor: '#F0F4FA' },
  dropdownItemText: { fontSize: 17, fontWeight: '500', color: '#000' },
  dropdownItemTextActive: { color: '#003D7A', fontWeight: '700' },
  dropdownCheckmark: { fontSize: 16, color: '#003D7A', fontWeight: '700' },

  menuContainer: { flex: 1, paddingBottom: 100 },

  hallList: { padding: 16, paddingBottom: 8, gap: 16 },
  hallCard: {
    borderRadius: 16, overflow: 'hidden', backgroundColor: '#DCEBFB',
    borderWidth: 2, borderColor: 'transparent',
    shadowColor: '#003D7A', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1, shadowRadius: 8, elevation: 3,
  },
  hallCardPhotoPlaceholder: {
    width: '100%', height: 130, backgroundColor: '#C3DDF6',
  },
  hallCardBanner: {
    backgroundColor: '#B8D9F5', paddingHorizontal: 18, paddingVertical: 14,
  },
  hallCardName: { fontSize: 19, fontWeight: '700', color: '#003D7A', marginBottom: 6 },
  hallCardStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hallCardDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#C00' },
  hallCardDotActive: { backgroundColor: '#1E8E3E' },
  hallCardStatusText: { fontSize: 13, color: '#0A3D6B', fontWeight: '500' },
});