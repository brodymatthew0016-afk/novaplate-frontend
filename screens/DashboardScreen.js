import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert,
  RefreshControl, Dimensions, Animated, Modal, Easing,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMealLogs, getDailyTotals, deleteMealLog, getUserCalorieGoal } from '../services/api';
import Svg, { Circle } from 'react-native-svg';
import { Swipeable, GestureHandlerRootView } from 'react-native-gesture-handler';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const toLocalDateString = (date) => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

// ─── Swipeable meal log row ───────────────────────────────────────────────────
const CONFIRM_THRESHOLD = SCREEN_WIDTH * 0.45;

function SwipeableLogItem({ log, onDelete }) {
  const swipeableRef = useRef(null);
  const [pastThreshold, setPastThreshold] = useState(false);

  const renderRightActions = (progress, dragX) => {
    const translateX = dragX.interpolate({
      inputRange: [-SCREEN_WIDTH, -CONFIRM_THRESHOLD, -CONFIRM_THRESHOLD + 1, 0],
      outputRange: [-SCREEN_WIDTH + 60, 24, SCREEN_WIDTH - 60, SCREEN_WIDTH - 60],
      extrapolate: 'clamp',
    });

    return (
      <View style={styles.deleteAction}>
        <Animated.Text style={[styles.deleteActionText, { transform: [{ translateX }] }]}>
          Delete
        </Animated.Text>
      </View>
    );
  };

  const getServingLabel = () => {
    const portion = log.portion;
    const servings = parseFloat(log.servings) || 1;
    const base = portion && portion !== 'Standard' ? portion : '1 serving';
    const match = base.match(/^(\d+)\s+(.+)$/);
    if (!match) return base;
    const count = parseFloat(match[1]) * servings;
    const displayCount = Number.isInteger(count) ? count : parseFloat(count.toFixed(1));
    return `${displayCount} ${match[2]}`;
  };

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
      onSwipeableWillOpen={() => {
        onDelete(log.id);
      }}
    >
      <View style={styles.logItem}>
        <View style={styles.logInfo}>
          <View style={styles.logTopRow}>
            <Text style={styles.logName}>
              {log.custom_name || log.menu_item_name}
              {log.options_text ? <Text style={styles.logOptionsText}> ({log.options_text})</Text> : null}
            </Text>
            <Text style={styles.logCalorieRight}>{log.calories}</Text>
          </View>
          {(log.dining_hall_name) && (
            <Text style={styles.logSubtext}>
              {[log.dining_hall_name, log.category].filter(Boolean).join(', ')}, {getServingLabel()}
            </Text>
          )}
        </View>
      </View>
    </Swipeable>
  );
}

// ─── Date Selector Bar ────────────────────────────────────────────────────────
function DateSelector({ selectedDate, onDateChange }) {
  const today = new Date();

  const isSameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);

  const goBack = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    onDateChange(d);
  };

  const goForward = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    onDateChange(d);
  };

  const labelText = isSameDay(selectedDate, today)
    ? 'Today'
    : isSameDay(selectedDate, tomorrow)
    ? 'Tomorrow'
    : isSameDay(selectedDate, yesterday)
    ? 'Yesterday'
    : selectedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <>
      <View style={styles.dateSelectorBar}>
        <TouchableOpacity onPress={goBack} style={styles.dateArrowBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={styles.dateArrowText}>‹</Text>
        </TouchableOpacity>

        <Text style={styles.dateLabelText}>{labelText}</Text>

        <TouchableOpacity onPress={goForward} style={styles.dateArrowBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={styles.dateArrowText}>›</Text>
        </TouchableOpacity>
      </View>

    </>
  );
}

// ─── Circular Progress ────────────────────────────────────────────────────────
const CircularProgress = React.memo(({ percentage, size, strokeWidth, color, imageSource }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;
  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke="#F0F0F0" strokeWidth={strokeWidth} fill="white" />
        <Circle
          cx={size / 2} cy={size / 2} r={radius}
          stroke={color} strokeWidth={strokeWidth} fill="none"
          strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.progressEmoji}>
        <Image source={imageSource} style={styles.progressImage} contentFit="contain" transition={0} />
      </View>
    </View>
  );
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function DashboardScreen({ navigation, route }) {
  const [selectedDate, setSelectedDate] = useState(new Date());

  const date = toLocalDateString(selectedDate);
  const [mealLogs, setMealLogs] = useState([]);
  const [totals, setTotals] = useState({ total_calories: 0, total_protein: 0, total_carbs: 0, total_fat: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [calorieGoal, setCalorieGoal] = useState(2000);
  const [macros, setMacros] = useState({ protein: 30, carbs: 40, fat: 30 });
  const { setIsAuthenticated } = route.params || {};
  const [mealPickerVisible, setMealPickerVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(400)).current;

  const caloriesLeft = calorieGoal - Math.round(totals.total_calories);
  const caloriesPercentage = Math.min((totals.total_calories / calorieGoal) * 100, 100);

  useEffect(() => { 
    navigation.setOptions({ gestureEnabled: false });
    loadData(); loadCalorieGoal(); loadMacros(); 
  }, []);
  useEffect(() => { loadData(); }, [selectedDate]);
  
  useFocusEffect(React.useCallback(() => { loadData(); loadMacros(); loadCalorieGoal(); }, [selectedDate]));

  const loadData = async () => {
      try {
        const currentDate = toLocalDateString(selectedDate);
        const [logsResponse, totalsResponse] = await Promise.all([
          getMealLogs(currentDate),
          getDailyTotals(currentDate),
        ]);
        setMealLogs(logsResponse.data);
        setTotals(totalsResponse.data);
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load meal data');
    }
  };

  const loadCalorieGoal = async () => {
    try {
      const cached = await AsyncStorage.getItem('calorieGoal');
      if (cached) setCalorieGoal(Number(cached));
      const response = await getUserCalorieGoal();
      const goal = response.data.daily_calorie_goal;
      setCalorieGoal(goal);
      await AsyncStorage.setItem('calorieGoal', String(goal));
    } catch (error) {
      setCalorieGoal(2000);
    }
  };

  const loadMacros = async () => {
    try {
      const savedMacros = await AsyncStorage.getItem('macros');
      if (savedMacros) setMacros(JSON.parse(savedMacros));
      else setMacros({ protein: 30, carbs: 40, fat: 30 });
    } catch {
      setMacros({ protein: 30, carbs: 40, fat: 30 });
    }
  };

  const onRefresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  const handleDeleteLog = async (logId) => {
    try {
      await deleteMealLog(logId);
      await loadData();
    } catch {
      Alert.alert('Error', 'Failed to delete meal');
    }
  };

  const navigateToMenuSelection = (mealType) => {
    navigation.navigate('MenuSelection', { date, mealType });
  };

  const openMealPicker = () => {
    setMealPickerVisible(true);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const closeMealPicker = () => {
    Animated.timing(slideAnim, {
      toValue: 400,
      duration: 250,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => setMealPickerVisible(false));
  };

  const proteinGoal = Math.round(calorieGoal * (macros.protein / 100) / 4);
  const proteinLeft = proteinGoal - Math.round(totals.total_protein);
  const carbsGoal = Math.round(calorieGoal * (macros.carbs / 100) / 4);
  const carbsLeft = carbsGoal - Math.round(totals.total_carbs);
  const fatGoal = Math.round(calorieGoal * (macros.fat / 100) / 9);
  const fatLeft = fatGoal - Math.round(totals.total_fat);

  const breakfastLogs = mealLogs.filter(log => log.meal_type === 'Breakfast');
  const lunchLogs = mealLogs.filter(log => log.meal_type === 'Lunch');
  const dinnerLogs = mealLogs.filter(log => log.meal_type === 'Dinner');
  const snacksLogs = mealLogs.filter(log => log.meal_type === 'Snacks');
  const lateNightLogs = mealLogs.filter(log => log.meal_type === 'Late Night');

  const getMealCalories = (logs) => logs.reduce((sum, log) => sum + Number(log.calories), 0);

  const renderMealSection = (title, logs, mealType) => (
    <View style={styles.mealSection}>
      <View style={styles.mealSectionHeader}>
        <Text style={styles.mealSectionTitle}>{title}</Text>
        {logs.length > 0 && (
          <Text style={styles.mealSectionCalories}>{Math.round(getMealCalories(logs))} cal</Text>
        )}
      </View>
      {logs.length > 0 && (
        <View style={styles.mealLogsList}>
          {logs.map((log) => (
            <SwipeableLogItem key={log.id} log={log} onDelete={handleDeleteLog} />
          ))}
        </View>
      )}
      <TouchableOpacity style={styles.addFoodBar} onPress={() => navigateToMenuSelection(mealType)}>
        <Text style={styles.addFoodBarText}>Add Food</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <GestureHandlerRootView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Image source={require('../assets/novaplate-logo.jpg')} style={styles.headerLogo} contentFit="contain" />
        <Text style={styles.headerTitle}>NovaPlate</Text>
      </View>

      {/* Date Selector */}
      <DateSelector selectedDate={selectedDate} onDateChange={setSelectedDate} />

      <View style={styles.backgroundView}>
        <ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Stats - vertical stack */}
          <View style={styles.cardPadding}>
            <View style={styles.mainCard}>
                <View style={styles.calorieInfo}>
                  <Text style={styles.caloriesNumber}>
                    {caloriesLeft < 0 ? Math.abs(caloriesLeft).toLocaleString() : caloriesLeft.toLocaleString()}
                  </Text>
                  <Text style={styles.caloriesLabel}>
                    {caloriesLeft < 0 ? 'Over' : 'Calories left'}
                  </Text>
                </View>
                <CircularProgress
                  percentage={caloriesPercentage} size={120} strokeWidth={12}
                  color="#000000" imageSource={require('../assets/calorie-flame.png')}
                />
              </View>

            <View style={styles.macrosContainer}>
                <View style={styles.macroCard}>
                  <View style={styles.macroInfo}>
                    <Text style={styles.macroNumber}>{proteinLeft} g</Text>
                    <Text style={styles.macroLabel}>Protein left</Text>
                  </View>
                  <CircularProgress
                    percentage={Math.min(((proteinGoal - proteinLeft) / proteinGoal) * 100, 100)}
                    size={80} strokeWidth={8} color="#FF6EB4"
                    imageSource={require('../assets/protein-icon.png')}
                  />
                </View>
                <View style={styles.macroCard}>
                  <View style={styles.macroInfo}>
                    <Text style={styles.macroNumber}>{carbsLeft} g</Text>
                    <Text style={styles.macroLabel}>Carbs left</Text>
                  </View>
                  <CircularProgress
                    percentage={Math.min(((carbsGoal - carbsLeft) / carbsGoal) * 100, 100)}
                    size={80} strokeWidth={8} color="#FF6B00"
                    imageSource={require('../assets/wheat.png')}
                  />
                </View>
                <View style={styles.macroCard}>
                  <View style={styles.macroInfo}>
                    <Text style={styles.macroNumber}>{fatLeft} g</Text>
                    <Text style={styles.macroLabel}>Fat left</Text>
                  </View>
                  <CircularProgress
                    percentage={Math.min(((fatGoal - fatLeft) / fatGoal) * 100, 100)}
                    size={80} strokeWidth={8} color="#3AA0FF"
                    imageSource={require('../assets/avocado.png')}
                  />
                </View>
            </View>
          </View>

          {/* Today's Meals */}
          <View style={styles.todaysMealsContainer}>
            {renderMealSection('Breakfast', breakfastLogs, 'Breakfast')}
            <View style={styles.mealDivider} />
            {renderMealSection('Lunch', lunchLogs, 'Lunch')}
            <View style={styles.mealDivider} />
            {renderMealSection('Dinner', dinnerLogs, 'Dinner')}
            <View style={styles.mealDivider} />
            {renderMealSection('Late Night', lateNightLogs, 'Late Night')}
            <View style={styles.mealDivider} />
            {renderMealSection('Snacks', snacksLogs, 'Snacks')}
          </View>
        </ScrollView>
      </View>

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem}>
          <Image source={require('../assets/home.png')} style={styles.navIconImage} contentFit="contain" />
          <Text style={styles.navLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navFab} onPress={openMealPicker}>
          <Text style={styles.navFabIcon}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Settings')}>
          <Image source={require('../assets/gear.png')} style={styles.navIconImage} contentFit="contain" />
          <Text style={styles.navLabel}>Settings</Text>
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
                  onPress={() => {
                    closeMealPicker();
                    setTimeout(() => navigateToMenuSelection(mt), 250);
                  }}
                >
                  <Text style={styles.mealPickerOptionText}>{mt}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.mealPickerOption, styles.mealPickerOptionFull]}
                onPress={() => {
                  closeMealPicker();
                  setTimeout(() => navigateToMenuSelection('Snacks'), 250);
                }}
              >
                <Text style={styles.mealPickerOptionText}>Snacks</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </TouchableOpacity>
      </Modal>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  backgroundView: { flex: 1, backgroundColor: '#F5F5F5' },

  // ─── Header ───────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 20, paddingTop: 60, paddingBottom: 0, backgroundColor: '#fff',
  },
  headerLogo: { width: 60, height: 60, marginRight: 6 },
  headerTitle: { fontSize: 32, fontWeight: 'bold', color: '#003D7A' },

  // ─── Date Selector Bar ────────────────────────────────────────────────────
  dateSelectorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 0,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  dateArrowBtn: {
    width: 28,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateArrowText: {
    fontSize: 28,
    color: '#003D7A',
    fontWeight: '400',
    lineHeight: 32,
  },
  dateLabelText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#000',
    marginHorizontal: 12,
  },

  // ─── Cards ────────────────────────────────────────────────────────────────
  scrollContent: { paddingBottom: 120 },
  cardPadding: { paddingHorizontal: 20, paddingTop: 20 },
  mainCard: {
    backgroundColor: '#fff', borderRadius: 24, padding: 30,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 20, shadowColor: '#003D7A', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12, shadowRadius: 16, elevation: 8,
  },
  calorieInfo: { flex: 1 },
  caloriesNumber: { fontSize: 56, fontWeight: 'bold', color: '#000' },
  caloriesLabel: { fontSize: 16, color: '#666', marginTop: 5 },
  progressEmoji: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center', alignItems: 'center',
  },
  progressImage: { width: 35, height: 35 },
  macrosContainer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  macroCard: {
    backgroundColor: '#fff', borderRadius: 20, padding: 20, flex: 1,
    marginHorizontal: 5, alignItems: 'center', shadowColor: '#003D7A',
    shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 14, elevation: 6,
  },
  macroInfo: { alignItems: 'center', marginBottom: 15 },
  macroNumber: { fontSize: 25, fontWeight: 'bold', color: '#000', marginBottom: 2, textAlign: 'center' },
  macroLabel: { fontSize: 11, color: '#666', textAlign: 'center' },

  // ─── Meals ────────────────────────────────────────────────────────────────
  todaysMealsContainer: {
    backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F0F0F0', marginBottom: 8,
  },
  mealSection: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 0 },
  mealSectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  mealSectionTitle: { fontSize: 17, fontWeight: '700', color: '#000' },
  mealSectionCalories: { fontSize: 15, fontWeight: '700', color: '#000' },
  addFoodBar: {
    marginTop: 0,
    marginHorizontal: -20,
    marginBottom: -1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: '#F0F4FA',
    alignItems: 'flex-start',
  },
  addFoodBarText: { color: '#003D7A', fontWeight: '700', fontSize: 17 },
  mealLogsList: { marginTop: 6, marginHorizontal: -20 },
  mealDivider: { height: 24, backgroundColor: '#F5F5F5' },

  // ─── Swipe-to-delete ──────────────────────────────────────────────────────
  deleteAction: {
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 24,
    flex: 1,
  },
  deleteActionText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  logItem: {
    paddingVertical: 12, paddingHorizontal: 20,
    backgroundColor: '#fff',
  },
  logInfo: { flex: 1 },
  logTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logName: { fontSize: 15, fontWeight: '500', color: '#000', flex: 1, paddingRight: 12 },
  logOptionsText: { fontSize: 13, fontWeight: '400', color: '#999' },
  logCalorieRight: { fontSize: 15, fontWeight: '500', color: '#000' },
  logSubtext: { fontSize: 13, color: '#999', marginTop: 2 },

  // ─── Bottom Nav ───────────────────────────────────────────────────────────
  bottomNav: {
    flexDirection: 'row', backgroundColor: '#fff', paddingTop: 14, paddingBottom: 28,
    borderTopWidth: 1, borderTopColor: '#F0F0F0', position: 'absolute', bottom: 0, left: 0, right: 0,
    justifyContent: 'center', gap: 64,
  },
  navItem: { alignItems: 'center', paddingVertical: 2 },
  navIconImage: { width: 44, height: 44, marginBottom: 4 },
  navLabel: { fontSize: 12, color: '#27364B' },
  navFab: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -20,
  },
  navFabIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#003D7A',
    color: '#fff',
    fontSize: 42,
    fontWeight: '300',
    textAlign: 'center',
    lineHeight: 72,
    overflow: 'hidden',
  },

  // ─── Meal Picker Modal ────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  mealPickerSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48,
    width: '100%',
  },
  mealPickerTitle: {
    fontSize: 16, fontWeight: '700', color: '#000',
    marginBottom: 16, textAlign: 'center',
  },
  mealPickerGrid: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between',
  },
  mealPickerOption: {
    backgroundColor: '#F0F4FA', borderRadius: 16,
    paddingVertical: 28,
    alignItems: 'center', justifyContent: 'center',
    width: '48.5%', marginBottom: 12,
  },
  mealPickerOptionFull: {
    width: '100%',
  },
  mealPickerOptionText: {
    color: '#003D7A', fontWeight: '600', fontSize: 17,
  },
});