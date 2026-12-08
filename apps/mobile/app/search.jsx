import { Regions } from "@/data/regions";
import { Speciality } from "@/data/speciality";
import ScreenState from "@/components/ScreenState";
import FilterSection from "@/components/FilterSection";
import WorkerCard from "@/components/WorkerCard";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { centerContainer } from "@/theme/styles";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function SearchResultsScreen() {
  const api = useApi();
  const router = useRouter();
  const { query } = useLocalSearchParams();
  const [workers, setWorkers] = useState([]);
  const [selectedChip, setSelectedChip] = useState(null);
  const [currentRegion, setCurrentRegion] = useState(null);
  const [currentQuery, setCurrentQuery] = useState(typeof query === "string" ? query : query?.[0] ?? "");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    api.get("/api/user/workers?allWorkers=true", { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setWorkers(data); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, attempt]);
  const handlePress = useCallback(
    (id, name, job, rating, profilePicture) => {
      router.push({
        pathname: `/requestWorker/${id}`,
        params: { name, job, rating, profilePicture },
      });
    },
    [router]
  );
  const keyExtractor = useCallback((item) => item.id.toString(), []);
  const renderItem = useCallback(
    ({ item }) => {
      const pressHandler = () => {
        handlePress(
          item.id,
          item.name,
          item.workerSpecialty,
          item.averageRating,
          item.profilePictureUrl
        );
      };
      return (
        <WorkerCard
          key={item.id}
          id={item.id}
          {...item}
          onPress={pressHandler}
        />
      );
    },
    [handlePress]
  );
  const filteredWorkers = useMemo(() => {
    let result = workers;
    if (selectedChip)
      result = result.filter((w) => w.workerSpecialty === selectedChip);
    if (currentRegion)
      result = result.filter((w) => w.region === currentRegion);
    const queryText = currentQuery.trim().toLowerCase();
    if (queryText) {
      result = result.filter((worker) => {
        const trade = Speciality.find((item) => item.value === worker.workerSpecialty);
        const district = Regions.find((item) => item.value === worker.region);
        return [worker.name, worker.workerSpecialty, worker.region, trade?.label, district?.label]
          .some((field) => field?.toLowerCase().includes(queryText));
      });
    }
    return result;
  }, [workers, currentQuery, selectedChip, currentRegion]);
  return (
    <View style={styles.container}>
      <View style={styles.topStyle}>
        <View style={styles.topElement}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <MaterialIcons
              name="arrow-back-ios"
              size={20}
              color="rgba(0,0,0,1)"
            />
          </TouchableOpacity>
          <Text style={styles.topText}>البحث</Text>
        </View>
      </View>
      <View style={styles.searchContainer}>
        <TextInput
          accessibilityLabel="البحث عن فني"
          value={currentQuery}
          onChangeText={setCurrentQuery}
          placeholder="ابحث هنا..."
          style={styles.input}
        />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="مسح البحث"
          style={styles.clearButton}
          onPress={() => setCurrentQuery("")}
        >
          <MaterialIcons name="clear" size={24} color="black" />
        </TouchableOpacity>
      </View>
      <View style={{ paddingHorizontal: 8 }}>
        <FilterSection
          setSelectedChip={setSelectedChip}
          setCurrentRegion={setCurrentRegion}
          selectedChip={selectedChip}
          currentRegion={currentRegion}
        />
        <Text style={styles.text}>نتائج البحث</Text>
      </View>
      {loading ? (
        <View style={centerContainer}>
          <ActivityIndicator />
        </View>
      ) : failed ? (
        <ScreenState icon="cloud-offline-outline" title="تعذر تحميل نتائج البحث"
          action={{ label: "حاول مرة أخرى", onPress: () => setAttempt((value) => value + 1) }} />
      ) : filteredWorkers.length ? (
        <FlatList
          data={filteredWorkers}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 10 }}
        />
      ) : (
        <ScreenState icon="search-outline" title="لا توجد نتائج مطابقة" description="جرّب كلمة بحث أخرى أو غيّر المنطقة أو التخصص." />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1 },
  topStyle: {
    backgroundColor: "rgba(127, 186, 78, 1)",
    height: 100,
    borderTopWidth: 1,
  },
  topElement: {
    flexDirection: "row-reverse",
    alignItems: "center",
    width: "100%",
    position: "absolute",
    bottom: 0,
  },
  topText: {
    marginRight: 20,
    fontSize: 24,
    fontFamily: fonts.light,
  },
  backButton: {
    position: "absolute",
    left: 15,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 5,
    padding: 10,
    textAlign: "right",
    fontSize: 14,
    writingDirection: "rtl",
    width: "100%",
    fontFamily: fonts.light,
  },
  text: {
    textAlign: "right",
    fontSize: 15,
    fontFamily: fonts.semiBold,
    color: "rgba(34, 71, 3, 1)",
    marginTop: 5,
  },
  searchContainer: {
    flexDirection: "row-reverse",
    padding: 10,
    alignContent: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  clearButton: {
    position: "absolute",
    left: 15,
    top: 22,
  },
});
