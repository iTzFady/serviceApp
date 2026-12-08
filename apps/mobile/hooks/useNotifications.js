import { isRunningInExpoGo } from "expo";
import { useEffect } from "react";
import { Platform } from "react-native";

export function useNotifications() {
  useEffect(() => {
    if (Platform.OS === "web" || isRunningInExpoGo()) return;

    const notifications = require("expo-notifications");
    notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    return () => notifications.setNotificationHandler(null);
  }, []);
}
