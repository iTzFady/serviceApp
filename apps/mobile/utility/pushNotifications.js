import axios from "axios";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";
export async function registerForPushNotificationsAsync(apiUrl, token) {
  if (Platform.OS === "web" || isRunningInExpoGo()) {
    return null;
  }
  if (!Device.isDevice) {
    if (__DEV__) console.warn("Push notifications require a physical device");
    return null;
  }
  const Notifications = await import("expo-notifications");
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") {
    if (__DEV__) console.warn("Failed to get push token for push notification!");
    return null;
  }

  const expoToken = (
    await Notifications.getExpoPushTokenAsync({
      projectId:
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId ??
        Constants.expoConfig?.extra?.projectId,
    })
  ).data;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      sound: "default",
    });
  }
  try {
    await axios({
      method: "post",
      url: `${apiUrl}/api/user/pushToken`,
      headers: {
        Authorization: `Bearer ${token}`,
      },
      data: { token: expoToken },
    });
  } catch (err) {
    if (__DEV__) console.warn("Application action failed.");
  }
  return expoToken;
}
