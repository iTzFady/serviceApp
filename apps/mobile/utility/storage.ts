import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const key = "userToken";
let webToken: string | null = null;

export async function setToken(token: string) {
  if (Platform.OS === "web") {
    webToken = token;
    return;
  }
  await SecureStore.setItemAsync(key, token);
}

export async function getToken() {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key);
    return webToken;
  }
  return SecureStore.getItemAsync(key);
}

export async function removeToken() {
  if (Platform.OS === "web") {
    webToken = null;
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
