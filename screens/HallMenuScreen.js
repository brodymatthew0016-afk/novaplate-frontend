import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Modal, Animated } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Image } from 'expo-image';
import { getMenu, logMeal, getItemOptions } from '../services/api';

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Late Night', 'Snacks'];

export default function HallMenuScreen({ navigation, route }) {
  const { hallId, hallName, date, mealType: initialMealType } = route.params || {};
  const [selectedMealType, setSelectedMealType] = useState(initialMealType || 'Breakfast');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState({});
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const prefetchedOptions = useRef({});

  useEffect(() => {
    loadMenu();
  }, []);

  const loadMenu = async () => {
    setLoading(true);
    try {
      const response = await getMenu(hallId, date);
      setItems(response.data);
      prefetchOptions(response.data);
    } catch (error) {
      console.error('Error loading menu:', error);
      Alert.alert('Error', 'Failed to load menu');
    } finally {
      setLoading(false);
    }
  };

  const prefetchOptions = (list) => {
    list.filter(item => item.has_options).forEach(item => {
      const itemId = item.id || item.menu_item_id;
      if (itemId && !prefetchedOptions.current[itemId]) {
        getItemOptions(itemId).then(res => {
          prefetchedOptions.current[itemId] = res.data;
        }).catch(() => {});
      }
    });
  };

  const toggleSection = (key) => {
    setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const showToast = () => {
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(1000),
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  };

  const handleAddMeal = async (item) => {
    try {
      const logData = {
        menuItemId: item.menu_item_id || item.id || null,
        mealType: selectedMealType,
        logDate: date,
      };
      await logMeal(logData);
      showToast();
    } catch (error) {
      console.error('Error logging meal:', error);
      Alert.alert('Error', 'Failed to log meal');
    }
  };

  const renderFoodItem = (item) => {
    const basePortion = item.serving_size || item.portion || '1 serving';
    const portion = (() => {
      const servings = parseFloat(item.servings) || 1;
      if (servings === 1) return basePortion;
      const match = basePortion.match(/^(\d+)\s+(.+)$/);
      if (!match) return basePortion;
      const count = parseFloat(match[1]) * servings;
      const displayCount = Number.isInteger(count) ? count : parseFloat(count.toFixed(1));
      return `${displayCount} ${match[2]}`;
    })();

    return (
      <TouchableOpacity
        key={`${item.id || item.menu_item_id}-${item.name || item.menu_item_name}`}
        style={styles.foodItem}
        onPress={() => navigation.navigate('FoodDetail', {
          item, hallName, date,
          initialMealType: selectedMealType,
          onShowToast: showToast,
          prefetchedOptions: prefetchedOptions.current[item.id || item.menu_item_id] || null,
        })}
      >
        <View style={styles.foodItemInfo}>
          <Text style={styles.foodItemName}>{item.name || item.menu_item_name}</Text>
          <Text style={styles.foodItemSubtext}>
            {[item.calories > 0 ? `${item.calories} cal` : null, portion || null, item.category || null].filter(Boolean).join(', ')}
          </Text>
        </View>
        <TouchableOpacity
          style={item.has_options ? styles.foodItemChevronCircle : styles.foodItemAddCircle}
          onPress={(e) => {
            e.stopPropagation();
            if (item.has_options) {
              navigation.navigate('FoodDetail', {
                item, hallName, date,
                initialMealType: selectedMealType,
                onShowToast: showToast,
                prefetchedOptions: prefetchedOptions.current[item.id || item.menu_item_id] || null,
              });
            } else {
              handleAddMeal(item);
            }
          }}
        >
          <Text style={item.has_options ? styles.foodItemChevron : styles.foodItemAdd}>
            {item.has_options ? '›' : '+'}
          </Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const hasAnyItemsToday = items.length > 0;

  const filtered = items.filter(item => !item.meal_type || item.meal_type === 'all' || item.meal_type.toLowerCase() === selectedMealType.toLowerCase());
  const seen = new Set();
  const deduped = filtered.filter(item => {
    if (seen.has(item.name)) return false;
    seen.add(item.name);
    return true;
  });

  const groups = {};
  deduped.forEach(item => {
    const key = item.station_name || 'Other';
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });

  const sortedKeys = Object.keys(groups).sort((a, b) => {
    if (a === 'Other') return 1;
    if (b === 'Other') return -1;
    return a.localeCompare(b);
  });

  return (
    <GestureHandlerRootView style={styles.container}>
      {/* Header — identical to MenuSelectionScreen / DashboardScreen */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackButton} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={styles.headerBackArrow}>‹</Text>
          <Text style={styles.headerBackLabel}>Back</Text>
        </TouchableOpacity>
        <Image source={require('../assets/novaplate-logo.jpg')} style={styles.headerLogo} contentFit="contain" />
        <Text style={styles.headerTitle}>NovaPlate</Text>
      </View>

      {/* Dining hall name — big, same weight/color as the NovaPlate wordmark */}
      <View style={styles.hallNameBar}>
        <Text style={styles.hallNameText}>{hallName}</Text>
      </View>

      {/* Meal type dropdown — only shown if the hall actually has items today */}
      {!loading && hasAnyItemsToday && (
        <View style={styles.mealTypeBar}>
          <TouchableOpacity style={styles.mealDropdownTrigger} onPress={() => setDropdownOpen(true)}>
            <Text style={styles.mealDropdownText}>{selectedMealType}</Text>
            <Text style={styles.mealDropdownChevron}>▾</Text>
          </TouchableOpacity>
        </View>
      )}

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
        {loading ? (
          <Text style={styles.loadingText}>Loading menu items...</Text>
        ) : !hasAnyItemsToday ? (
          <View style={styles.noticeContainer}>
            <Text style={styles.noticeTitle}>No Menu Posted</Text>
            <Text style={styles.noticeSubtitle}>
              {hallName} doesn't have any items available for this day yet. Check back later.
            </Text>
          </View>
        ) : deduped.length === 0 ? (
          <View style={styles.noticeContainer}>
            <Text style={styles.noticeTitle}>Nothing for {selectedMealType}</Text>
            <Text style={styles.noticeSubtitle}>Try a different meal above.</Text>
          </View>
        ) : (
          sortedKeys.map(category => {
            const isCollapsed = collapsedSections[category];
            return (
              <View key={category} style={styles.categorySection}>
                <TouchableOpacity
                  style={styles.categoryHeader}
                  onPress={() => toggleSection(category)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.categoryHeaderText}>{category}</Text>
                  <Text style={styles.categoryChevron}>{isCollapsed ? '›' : '⌄'}</Text>
                </TouchableOpacity>
                {!isCollapsed && (
                  <View>{groups[category].map(item => renderFoodItem(item))}</View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <Animated.View style={[styles.toast, { opacity: toastOpacity }]}>
        <Text style={styles.toastText}>Food Logged</Text>
      </Animated.View>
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

    hallNameBar: {
    backgroundColor: '#fff',
    alignItems: 'flex-start',
    paddingTop: 4,
    paddingBottom: 8,
    paddingHorizontal: 16,
    },

    hallNameText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#003D7A',
    textAlign: 'left',
    },

    mealTypeBar: {
    backgroundColor: '#fff',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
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
  loadingText: { textAlign: 'center', marginTop: 40, color: '#999', fontSize: 16 },

  noticeContainer: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40 },
  noticeTitle: { fontSize: 20, fontWeight: '700', color: '#003D7A', marginBottom: 12, textAlign: 'center' },
  noticeSubtitle: { fontSize: 15, color: '#999', textAlign: 'center', lineHeight: 22 },

  foodItem: {
    backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center',
    padding: 16, borderRadius: 12, marginBottom: 4, marginHorizontal: 0,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 3, elevation: 2,
  },
  foodItemInfo: { flex: 1 },
  foodItemName: { fontSize: 16, fontWeight: '600', color: '#000', marginBottom: 4 },
  foodItemSubtext: { fontSize: 13, color: '#999' },
  foodItemAddCircle: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#003D7A',
    alignItems: 'center', justifyContent: 'center', marginLeft: 12,
  },
  foodItemAdd: { fontSize: 26, color: '#fff', fontWeight: '400', lineHeight: 28 },
  foodItemChevronCircle: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#F0F4FA',
    alignItems: 'center', justifyContent: 'center', marginLeft: 12,
  },
  foodItemChevron: { fontSize: 26, color: '#003D7A', fontWeight: '400', lineHeight: 30 },

  toast: {
    position: 'absolute', alignSelf: 'center', top: '50%',
    backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 12,
    paddingHorizontal: 24, paddingVertical: 12,
  },
  toastText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  categorySection: { marginBottom: 8, paddingHorizontal: 16 },
  categoryHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 4, paddingVertical: 10, marginBottom: 4,
    borderBottomWidth: 1.5, borderBottomColor: '#003D7A',
  },
  categoryHeaderText: { fontSize: 14, fontWeight: '700', color: '#003D7A', textTransform: 'uppercase', letterSpacing: 0.8 },
  categoryChevron: { fontSize: 18, color: '#003D7A', fontWeight: '600' },
});