import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, Modal, Animated
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { logMeal, getItemOptions } from '../services/api';

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

export default function FoodDetailScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { item, hallName, date, initialMealType, prefetchedOptions: prefetchedData } = route.params || {};

  const [servings, setServings] = useState('1');
  const [selectedMeal, setSelectedMeal] = useState(initialMealType || 'Breakfast');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [optionGroups, setOptionGroups] = useState([]);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [optionsLoading, setOptionsLoading] = useState(true);

  const toggleGroup = (groupId) => {
    setCollapsedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };
  const toastOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const itemId = item.id || item.menu_item_id;
    if (!itemId) { setOptionsLoading(false); return; }

    const applyOptions = (data) => {
      setOptionGroups(data);
      const defaults = {};
      data.forEach(group => {
        const defaultOption = group.options.find(o => o.is_default);
        if (group.required === false) {
          // Pre-select the marked default if one exists, otherwise start empty
          defaults[group.id] = defaultOption ? defaultOption : [];
        } else {
          const selected = defaultOption || group.options[0];
          if (selected) defaults[group.id] = selected;
        }
      });
      setSelectedOptions(defaults);
      setOptionsLoading(false);
    };

    // Use prefetched data if available — no API call needed
    if (prefetchedData) {
      applyOptions(prefetchedData);
      return;
    }

    getItemOptions(itemId)
      .then(res => applyOptions(res.data))
      .catch((err) => {
        console.error('Failed to fetch options:', err);
        setOptionGroups([]);
        setOptionsLoading(false);
      });
  }, []);

  const numServings = parseFloat(servings) || 0;

  const basePortionLabel = item.serving_size || item.portion || '1 serving';
  const portionLabel = (() => {
    if (numServings <= 0) return basePortionLabel;
    const match = basePortionLabel.match(/^(\d+)\s+(.+)$/);
    if (!match) return basePortionLabel;
    const count = parseFloat(match[1]) * numServings;
    const displayCount = Number.isInteger(count) ? count : parseFloat(count.toFixed(1));
    const unit = match[2];
    return `${displayCount} ${unit}`;
  })();

  const flatOptions = Object.values(selectedOptions).flatMap(o => Array.isArray(o) ? o : [o]).filter(Boolean);
  const optionDeltaCalories = flatOptions.reduce((sum, o) => sum + (o?.calories_delta || 0), 0);
  const optionDeltaProtein  = flatOptions.reduce((sum, o) => sum + (o?.protein_delta  || 0), 0);
  const optionDeltaCarbs    = flatOptions.reduce((sum, o) => sum + (o?.carbs_delta    || 0), 0);
  const optionDeltaFat      = flatOptions.reduce((sum, o) => sum + (o?.fat_delta      || 0), 0);

  const baseCalories = item.calories || 0;
  const baseProtein  = item.protein  || 0;
  const baseCarbs    = item.carbs    || 0;
  const baseFat      = item.fat      || 0;

  const calories = Math.round((baseCalories + optionDeltaCalories) * numServings);
  const protein  = Math.round((baseProtein  + optionDeltaProtein)  * numServings);
  const carbs    = Math.round((baseCarbs    + optionDeltaCarbs)    * numServings);
  const fat      = Math.round((baseFat      + optionDeltaFat)      * numServings);

  const handleLog = async () => {
    if (numServings <= 0) {
      Alert.alert('Invalid', 'Please enter a valid number of servings.');
      return;
    }
    const optionsText = Object.values(selectedOptions)
      .flatMap(o => Array.isArray(o) ? o.map(x => x.name) : [o?.name])
      .filter(Boolean)
      .join(', ');

    try {
      await logMeal({
        menuItemId: item.id || item.menu_item_id || null,
        mealType: selectedMeal,
        logDate: date,
        servings: numServings,
        calories,
        protein,
        carbs,
        fat,
        optionsText: optionsText || null,
      });
      navigation.goBack();
      if (route.params?.onShowToast) route.params.onShowToast();
    } catch (error) {
      console.error('Error logging meal:', error);
      Alert.alert('Error', 'Failed to log meal.');
    }
  };

  const station = item.category || item.sub_station || null;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Food</Text>
        <TouchableOpacity onPress={handleLog} style={styles.logButton}>
          <Text style={styles.logButtonText}>Log</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Food name & location */}
        <Text style={styles.foodName}>{item.name || item.menu_item_name}</Text>
        <Text style={styles.foodLocation}>
          {[hallName, station].filter(Boolean).join(', ')}
        </Text>

        <View style={styles.divider} />

        {/* Serving size */}
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Serving Size</Text>
          <Text style={styles.rowValue}>{portionLabel}</Text>
        </View>

        {/* Number of servings */}
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Number of Servings</Text>
          <TextInput
            style={styles.servingsInput}
            value={servings}
            onChangeText={setServings}
            keyboardType="decimal-pad"
            selectTextOnFocus
          />
        </View>

        {/* Meal selector */}
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Meal</Text>
          <TouchableOpacity
            style={styles.mealDropdownTrigger}
            onPress={() => setDropdownOpen(true)}
          >
            <Text style={styles.mealDropdownText}>{selectedMeal}</Text>
            <Text style={styles.mealDropdownChevron}>▾</Text>
          </TouchableOpacity>
        </View>

        {/* Meal dropdown modal */}
        <Modal
          visible={dropdownOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setDropdownOpen(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setDropdownOpen(false)}
          >
            <View style={styles.dropdownMenu}>
              {MEAL_TYPES.map((mt) => (
                <TouchableOpacity
                  key={mt}
                  style={[styles.dropdownItem, selectedMeal === mt && styles.dropdownItemActive]}
                  onPress={() => { setSelectedMeal(mt); setDropdownOpen(false); }}
                >
                  <Text style={[styles.dropdownItemText, selectedMeal === mt && styles.dropdownItemTextActive]}>
                    {mt}
                  </Text>
                  {selectedMeal === mt && <Text style={styles.dropdownCheckmark}>✓</Text>}
                </TouchableOpacity>
              ))}
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Customization options */}
        {optionGroups.length > 0 && optionGroups.map((group) => {
          const isMulti = group.name === 'Customize';
          return (
            <View key={group.id}>
              <View style={styles.divider} />
              <TouchableOpacity style={styles.optionGroupHeader} onPress={() => toggleGroup(group.id)} activeOpacity={0.7}>
                <View>
                  <Text style={styles.optionGroupLabel}>{group.name}</Text>
                  <Text style={styles.optionGroupSubLabel}>{isMulti ? 'Select all that apply' : 'Select one (Required)'}</Text>
                </View>
                <Text style={styles.optionGroupChevron}>{collapsedGroups[group.id] ? '›' : '⌄'}</Text>
              </TouchableOpacity>
              {!collapsedGroups[group.id] && group.options.map((option, index) => {
                const isSelected = isMulti
                  ? (selectedOptions[group.id] || []).some(o => o.id === option.id)
                  : selectedOptions[group.id]?.id === option.id;
                const handlePress = () => {
                  if (isMulti) {
                    setSelectedOptions(prev => {
                      const current = prev[group.id] || [];
                      const exists = current.some(o => o.id === option.id);
                      return { ...prev, [group.id]: exists ? current.filter(o => o.id !== option.id) : [...current, option] };
                    });
                  } else {
                    setSelectedOptions(prev => ({ ...prev, [group.id]: option }));
                  }
                };
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[styles.radioRow, index === group.options.length - 1 && styles.radioRowLast]}
                    onPress={handlePress}
                    activeOpacity={0.6}
                  >
                    <Text style={styles.radioLabel}>{option.name}</Text>
                    {isMulti ? (
                      <View style={[styles.checkboxOuter, isSelected && styles.checkboxOuterSelected]}>
                        {isSelected && <Text style={styles.checkboxTick}>✓</Text>}
                      </View>
                    ) : (
                      <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                        {isSelected && <View style={styles.radioInner} />}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })}

        <View style={styles.divider} />

        {/* Macros */}
        {optionsLoading ? (
          <View style={styles.macrosRow}>
            {['Calories', 'Carbs', 'Fat', 'Protein'].map((label, i) => (
              <View key={label} style={styles.macroItem}>
                <View style={styles.macroSkeleton} />
                <Text style={styles.macroLabel}>{label}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.macrosRow}>
            <View style={styles.macroItem}>
              <Text style={styles.macroValue}>{calories}</Text>
              <Text style={styles.macroLabel}>Calories</Text>
            </View>
            <View style={styles.macroDivider} />
            <View style={styles.macroItem}>
              <Text style={styles.macroValue}>{carbs}g</Text>
              <Text style={styles.macroLabel}>Carbs</Text>
            </View>
            <View style={styles.macroDivider} />
            <View style={styles.macroItem}>
              <Text style={styles.macroValue}>{fat}g</Text>
              <Text style={styles.macroLabel}>Fat</Text>
            </View>
            <View style={styles.macroDivider} />
            <View style={styles.macroItem}>
              <Text style={styles.macroValue}>{protein}g</Text>
              <Text style={styles.macroLabel}>Protein</Text>
            </View>
          </View>
        )}
      </ScrollView>

      <Animated.View style={[styles.toast, { opacity: toastOpacity }]}>
        <Text style={styles.toastText}>Food Logged</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  // ─── Header ───────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  backButton: { width: 44 },
  backArrow: { fontSize: 26, color: '#003D7A', fontWeight: '300' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#003D7A' },
  logButton: { paddingHorizontal: 18, paddingVertical: 8 },
  logButtonText: { color: '#003D7A', fontWeight: '700', fontSize: 15 },

  // ─── Content ──────────────────────────────────────────────────────────────
  content: { padding: 24 },
  foodName: { fontSize: 22, fontWeight: '800', color: '#000', marginBottom: 4 },
  foodLocation: { fontSize: 14, color: '#999', marginBottom: 20 },
  divider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: 16 },

  // ─── Rows ─────────────────────────────────────────────────────────────────
  row: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 20,
  },
  rowLabel: { fontSize: 16, fontWeight: '500', color: '#000' },
  rowValue: { fontSize: 16, color: '#666' },
  servingsInput: {
    borderWidth: 1.5, borderColor: '#E8E8E8', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 8,
    fontSize: 16, color: '#000', minWidth: 70, textAlign: 'center',
  },

  // ─── Meal dropdown ────────────────────────────────────────────────────────
  mealDropdownTrigger: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mealDropdownText: { fontSize: 16, fontWeight: '700', color: '#003D7A' },
  mealDropdownChevron: { fontSize: 12, color: '#003D7A', marginTop: 1 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'flex-start', alignItems: 'center', paddingTop: 200,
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

  // ─── Customization options (radio) ───────────────────────────────────────
  optionGroupHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8,
  },
  optionGroupChevron: { fontSize: 20, color: '#999' },
  optionGroupSubLabel: { fontSize: 12, color: '#999', marginBottom: 8 },
  radioRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F7F7F7',
  },
  radioLabel: { fontSize: 15, fontWeight: '500', color: '#000' },
  radioRowLast: { borderBottomWidth: 0 },
  radioOuter: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 2, borderColor: '#D0D0D0',
    alignItems: 'center', justifyContent: 'center',
  },
  radioOuterSelected: { borderColor: '#003D7A' },
  radioInner: {
    width: 11, height: 11, borderRadius: 5.5,
    backgroundColor: '#003D7A',
  },

  // ─── Macros ───────────────────────────────────────────────────────────────
  macrosRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: 20,
  },
  macroItem: { flex: 1, alignItems: 'center' },
  macroValue: { fontSize: 20, fontWeight: '800', color: '#000', marginBottom: 4 },
  macroLabel: { fontSize: 12, color: '#999' },
  macroSkeleton: { width: 48, height: 24, borderRadius: 6, backgroundColor: '#F0F0F0', marginBottom: 4 },
  macroDivider: { width: 0 },

  // ─── Checkbox ─────────────────────────────────────────────────────────────
  checkboxOuter: {
    width: 22, height: 22, borderRadius: 5,
    borderWidth: 2, borderColor: '#D0D0D0',
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxOuterSelected: { borderColor: '#003D7A', backgroundColor: '#003D7A' },
  checkboxTick: { fontSize: 13, color: '#fff', fontWeight: '700', lineHeight: 16 },

  // ─── Toast ────────────────────────────────────────────────────────────────
  toast: {
    position: 'absolute', alignSelf: 'center', top: '50%',
    backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 12,
    paddingHorizontal: 24, paddingVertical: 12,
  },
  toastText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});