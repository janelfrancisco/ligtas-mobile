import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSessionStorage } from './sessionStorage';

export const loginSession = createSessionStorage(AsyncStorage);
