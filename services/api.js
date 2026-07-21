import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://novaplate-backend-production.up.railway.app/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
});

// Add auth token to requests
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Auth
export const signup = (email, password) => 
  api.post('/auth/signup', { email, password });

export const login = (email, password) => 
  api.post('/auth/login', { email, password });

// Dining Halls
export const getDiningHalls = () => 
  api.get('/dining-halls');

// Menus
export const getMenu = (diningHallId, date) => 
  api.get(`/menu/${diningHallId}`, { params: { date } });

// Meal Logs
export const logMeal = (mealData) => 
  api.post('/meal-logs', mealData);

export const getMealLogs = (date) => 
  api.get('/meal-logs', { params: { date } });

export const deleteMealLog = (logId) => 
  api.delete(`/meal-logs/${logId}`);

export const getDailyTotals = (date) => 
  api.get('/meal-logs/totals', { params: { date } });


export const getUserCalorieGoal = () => api.get('/user/goal');
export const updateUserCalorieGoal = (goal) => api.put('/user/goal', { daily_calorie_goal: goal });

export const getItemOptions = (menuItemId) =>
  api.get(`/menu-items/${menuItemId}/options`);

export default api;