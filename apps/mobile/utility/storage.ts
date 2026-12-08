import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const key = "userToken";
let webToken: string | null = null;

export async function setToken(token: string) {
  if (Platform.OS === "web") {
    webToken = token;
    try {
      globalThis.sessionStorage?.setItem(key, token);
    } catch {
      // Browsers can disable tab storage. Keep the current page signed in.
    }
    return;
  }
  await SecureStore.setItemAsync(key, token);
}

export async function getToken() {
  if (Platform.OS === "web") {
    void AsyncStorage.removeItem(key).catch(() => {});
    try {
      return globalThis.sessionStorage?.getItem(key) ?? webToken;
    } catch {
      return webToken;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function removeToken() {
  if (Platform.OS === "web") {
    webToken = null;
    try {
      globalThis.sessionStorage?.removeItem(key);
    } finally {
      await AsyncStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
