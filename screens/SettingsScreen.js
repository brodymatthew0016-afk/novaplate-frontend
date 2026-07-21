import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert,
  TextInput, Dimensions, Animated, Modal, Easing,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserCalorieGoal, updateUserCalorieGoal } from '../services/api';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function SettingsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const [calorieGoal, setCalorieGoal] = useState(2000);
  const [tempCalorieGoal, setTempCalorieGoal] = useState('2000');
  const [macros, setMacros] = useState({ protein: 25, carbs: 55, fat: 20 });
  const [tempMacros, setTempMacros] = useState({ protein: '25', carbs: '55', fat: '20' });

  const [macroFocused, setMacroFocused] = useState(false);
  const carbsRef = useRef(null);
  const proteinRef = useRef(null);
  const fatRef = useRef(null);
  const lastFocusedMacro = useRef(null);
  const [mealPickerVisible, setMealPickerVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(400)).current;

  const openMealPicker = () => {
    setMealPickerVisible(true);
    Animated.timing(slideAnim, {
      toValue: 0, duration: 350,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  };

  const closeMealPicker = () => {
    Animated.timing(slideAnim, {
      toValue: 400, duration: 250,
      easing: Easing.in(Easing.cubic), useNativeDriver: true,
    }).start(() => setMealPickerVisible(false));
  };

  const navigateToMenuSelection = (mealType) => {
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    navigation.navigate('MenuSelection', { date, mealType });
  };

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
    loadSettings();
  }, []);

  const loadSettings = async () => {
    // Load macros instantly from AsyncStorage
    try {
      const savedMacros = await AsyncStorage.getItem('macros');
      if (savedMacros) {
        const parsed = JSON.parse(savedMacros);
        setMacros(parsed);
        setTempMacros({
          protein: parsed.protein.toString(),
          carbs: parsed.carbs.toString(),
          fat: parsed.fat.toString(),
        });
      }
    } catch {}

    // Load calorie goal from cache first, then sync from API
    try {
      const cached = await AsyncStorage.getItem('calorieGoal');
      if (cached) {
        setCalorieGoal(Number(cached));
        setTempCalorieGoal(Number(cached).toLocaleString());
      }
      const response = await getUserCalorieGoal();
      const goal = response.data.daily_calorie_goal;
      setCalorieGoal(goal);
      setTempCalorieGoal(goal.toLocaleString());
      await AsyncStorage.setItem('calorieGoal', String(goal));
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const handleCalorieBlur = () => {
    const newGoal = parseInt(tempCalorieGoal.replace(/,/g, ''));
    if (!isNaN(newGoal) && newGoal >= 1200 && newGoal <= 5000) {
      updateUserCalorieGoal(newGoal).then(() => setCalorieGoal(newGoal)).catch(() => {});
      setTempCalorieGoal(newGoal.toLocaleString());
    } else {
      setTempCalorieGoal(calorieGoal.toLocaleString());
    }
  };

  const handleMacroBlur = async (macro) => {
    const p = parseInt(tempMacros.protein) || 0;
    const c = parseInt(tempMacros.carbs) || 0;
    const f = parseInt(tempMacros.fat) || 0;
    const total = p + c + f;

    if (total !== 100) {
      const refMap = { carbs: carbsRef, protein: proteinRef, fat: fatRef };
      setTimeout(() => refMap[lastFocusedMacro.current]?.current?.focus(), 50);
      return;
    }

    try {
      const newMacros = { protein: p, carbs: c, fat: f };
      await AsyncStorage.setItem('macros', JSON.stringify(newMacros));
      setMacros(newMacros);
    } catch {
      setTempMacros({
        protein: macros.protein.toString(),
        carbs: macros.carbs.toString(),
        fat: macros.fat.toString(),
      });
    }
  };

  const p = parseInt(tempMacros.protein) || 0;
  const c = parseInt(tempMacros.carbs) || 0;
  const f = parseInt(tempMacros.fat) || 0;
  const tempTotal = p + c + f;

  const carbsG = Math.round(calorieGoal * (macros.carbs / 100) / 4);
  const proteinG = Math.round(calorieGoal * (macros.protein / 100) / 4);
  const fatG = Math.round(calorieGoal * (macros.fat / 100) / 9);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await AsyncStorage.removeItem('authToken');
            if (setIsAuthenticated) setIsAuthenticated(false);
          } catch {
            Alert.alert('Error', 'Failed to logout. Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Header — matches MenuSelectionScreen style */}
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Image source={require('../assets/novaplate-logo.jpg')} style={styles.headerLogo} contentFit="contain" />
          <Text style={styles.headerTitle}>Settings</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>

        <Text style={styles.sectionLabel}>Nutrition Goals</Text>
        <View style={styles.sectionBlock}>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Calories</Text>
            <TextInput
              style={styles.inlineInput}
              value={tempCalorieGoal}
              onFocus={() => setTempCalorieGoal(tempCalorieGoal.replace(/,/g, ''))}
              onChangeText={(v) => setTempCalorieGoal(v.replace(/,/g, ''))}
              onBlur={handleCalorieBlur}
              keyboardType="number-pad"
              maxLength={5}
            />
          </View>
          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.rowLabel}>Carbohydrates</Text>
              <Text style={styles.rowValue}>{carbsG} g</Text>
            </View>
            <View style={styles.rowRight}>
              <TextInput
                ref={carbsRef}
                style={styles.inlineInput}
                value={tempMacros.carbs}
                onFocus={() => { setMacroFocused(true); lastFocusedMacro.current = 'carbs'; }}
                onChangeText={(v) => setTempMacros(prev => ({ ...prev, carbs: v }))}
                onBlur={() => { setMacroFocused(false); handleMacroBlur('carbs'); }}
                keyboardType="number-pad"
                maxLength={3}
              />
              <Text style={styles.rowLabel}>%</Text>
            </View>
          </View>
          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.rowLabel}>Protein</Text>
              <Text style={styles.rowValue}>{proteinG} g</Text>
            </View>
            <View style={styles.rowRight}>
              <TextInput
                ref={proteinRef}
                style={styles.inlineInput}
                value={tempMacros.protein}
                onFocus={() => { setMacroFocused(true); lastFocusedMacro.current = 'protein'; }}
                onChangeText={(v) => setTempMacros(prev => ({ ...prev, protein: v }))}
                onBlur={() => { setMacroFocused(false); handleMacroBlur('protein'); }}
                keyboardType="number-pad"
                maxLength={3}
              />
              <Text style={styles.rowLabel}>%</Text>
            </View>
          </View>
          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.rowLabel}>Fat</Text>
              <Text style={styles.rowValue}>{fatG} g</Text>
            </View>
            <View style={styles.rowRight}>
              <TextInput
                ref={fatRef}
                style={styles.inlineInput}
                value={tempMacros.fat}
                onFocus={() => { setMacroFocused(true); lastFocusedMacro.current = 'fat'; }}
                onChangeText={(v) => setTempMacros(prev => ({ ...prev, fat: v }))}
                onBlur={() => { setMacroFocused(false); handleMacroBlur('fat'); }}
                keyboardType="number-pad"
                maxLength={3}
              />
              <Text style={styles.rowLabel}>%</Text>
            </View>
          </View>

          {macroFocused && (
            <>
              <View style={styles.divider} />
              <View style={styles.totalRow}>
                <Text style={styles.totalRowLabel}>
                  % Total: <Text style={[styles.totalRowValue, tempTotal !== 100 && { color: '#C0736A' }]}>{tempTotal}%</Text>
                </Text>
                <Text style={styles.totalRowSubtitle}>Macronutrients must equal 100%</Text>
              </View>
            </>
          )}
        </View>

        <Text style={styles.sectionLabel}>Account</Text>
        <View style={styles.sectionBlock}>
          <TouchableOpacity style={styles.row} onPress={handleLogout}>
            <Text style={styles.rowLabel}>Logout</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Dashboard')}>
          <Image source={require('../assets/home.png')} style={styles.navIconImage} contentFit="contain" />
          <Text style={styles.navLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navFab} onPress={openMealPicker}>
          <Text style={styles.navFabIcon}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <Image source={require('../assets/gear.png')} style={styles.navIconImage} contentFit="contain" />
          <Text style={styles.navLabelActive}>Settings</Text>
        </TouchableOpacity>
      </View>
      <Modal
        visible={mealPickerVisible}
        transparent
        animationType="none"
        onRequestClose={closeMealPicker}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={closeMealPicker}
        >
          <Animated.View style={[styles.mealPickerSheet, { transform: [{ translateY: slideAnim }] }]}>
            <Text style={styles.mealPickerTitle}>What meal is this for?</Text>
            <View style={styles.mealPickerGrid}>
              {['Breakfast', 'Lunch', 'Dinner', 'Late Night'].map((mt) => (
                <TouchableOpacity
                  key={mt}
                  style={styles.mealPickerOption}
                  onPress={() => { closeMealPicker(); setTimeout(() => navigateToMenuSelection(mt), 250); }}
                >
                  <Text style={styles.mealPickerOptionText}>{mt}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.mealPickerOption, styles.mealPickerOptionFull]}
                onPress={() => { closeMealPicker(); setTimeout(() => navigateToMenuSelection('Snacks'), 250); }}
              >
                <Text style={styles.mealPickerOptionText}>Snacks</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },

  // ─── Header — matches MenuSelectionScreen ─────────────────────────────────
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  headerLogo: { width: 60, height: 60, marginRight: 6 },
  backButton: { width: 44, paddingLeft: 8 },
  backArrow: { fontSize: 32, color: '#003D7A', fontWeight: '300' },
  headerTitle: { fontSize: 32, fontWeight: 'bold', color: '#003D7A' },

  scrollView: { flex: 1 },
  sectionLabel: {
    fontSize: 12, fontWeight: '600', color: '#888',
    letterSpacing: 0.6,
    paddingHorizontal: 20, paddingTop: 28, paddingBottom: 8,
  },
  sectionBlock: {
    backgroundColor: '#fff',
    borderTopWidth: 1, borderBottomWidth: 1,
    borderColor: '#F0F0F0',
  },
  row: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingHorizontal: 20, paddingVertical: 18,
  },
  rowLabel: { fontSize: 16, fontWeight: '500', color: '#000' },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowValue: { fontSize: 16, color: '#444', fontWeight: '500' },
  divider: { height: 1, backgroundColor: '#F0F0F0' },
  inlineInput: {
    fontSize: 16, fontWeight: '500', color: '#444',
    textAlign: 'right', minWidth: 40,
    paddingVertical: 2,
  },
  totalWarning: { paddingHorizontal: 20, paddingBottom: 12 },
  totalWarningText: { fontSize: 12, color: '#C0736A', fontWeight: '500' },
  totalRow: { paddingHorizontal: 20, paddingVertical: 14 },
  totalRowLabel: { fontSize: 16, fontWeight: '600', color: '#000', marginBottom: 4 },
  totalRowValue: { fontWeight: '700' },
  totalRowSubtitle: { fontSize: 12, color: '#888', fontWeight: '400' },

  // ─── Meal Picker Modal ────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end',
  },
  mealPickerSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, width: '100%',
  },
  mealPickerTitle: {
    fontSize: 16, fontWeight: '700', color: '#000', marginBottom: 16, textAlign: 'center',
  },
  mealPickerGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  mealPickerOption: {
    backgroundColor: '#F0F4FA', borderRadius: 16, paddingVertical: 28,
    alignItems: 'center', justifyContent: 'center', width: '48.5%', marginBottom: 12,
  },
  mealPickerOptionFull: { width: '100%' },
  mealPickerOptionText: { color: '#003D7A', fontWeight: '600', fontSize: 17 },

  bottomNav: {
    flexDirection: 'row', backgroundColor: '#fff', paddingTop: 14, paddingBottom: 28,
    borderTopWidth: 1, borderTopColor: '#F0F0F0',
    position: 'absolute', bottom: 0, left: 0, right: 0,
    justifyContent: 'center', gap: 64,
  },
  navItem: { alignItems: 'center', paddingVertical: 2 },
  navIconImage: { width: 44, height: 44, marginBottom: 4 },
  navLabel: { fontSize: 12, color: '#27364B' },
  navLabelActive: { fontSize: 12, color: '#003D7A', fontWeight: '600' },
  navFab: {
    width: 72, height: 72, borderRadius: 36,
    alignItems: 'center', justifyContent: 'center',
    marginTop: -20,
  },
  navFabIcon: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: '#003D7A',
    color: '#fff', fontSize: 42, fontWeight: '300',
    textAlign: 'center', lineHeight: 72, overflow: 'hidden',
  },
});