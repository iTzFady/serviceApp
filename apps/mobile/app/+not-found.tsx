import ScreenState from "@/components/ScreenState";
import { useRouter } from "expo-router";

export default function NotFound() {
  const router = useRouter();
  return (
    <ScreenState
      icon="compass-outline"
      title="الصفحة غير موجودة"
      description="قد يكون الرابط قديمًا أو غير صحيح."
      action={{ label: "العودة إلى الرئيسية", onPress: () => router.replace("/") }}
    />
  );
}
