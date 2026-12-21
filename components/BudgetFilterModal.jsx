import { useEffect, useState } from "react";
import { ScrollView, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { SettledBackdrop, SettledModal } from "./SettledModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { closeBudgetFilter, setBudgetRange } from "../store/slices/filterSlice";
import BudgetRangePicker, {
    DEFAULT_BUDGET_RANGE,
    normalizeBudgetRange,
} from "./BudgetRangePicker";

export default function BudgetFilterModal() {
    const dispatch = useDispatch();
    const insets = useSafeAreaInsets();
    const { budgetFilterOpen, budgetRange } = useSelector((s) => s.filter);
    const { height } = useWindowDimensions();

    const [liveBudget, setLiveBudget] = useState(() => normalizeBudgetRange(budgetRange));
    const [budgetDragging, setBudgetDragging] = useState(false);

    useEffect(() => {
        if (budgetFilterOpen) {
            setLiveBudget(normalizeBudgetRange(budgetRange));
        }
    }, [budgetFilterOpen, budgetRange]);

    const handleClear = () => {
        setLiveBudget(DEFAULT_BUDGET_RANGE);
        dispatch(setBudgetRange(DEFAULT_BUDGET_RANGE));
    };

    const handleApply = () => {
        dispatch(setBudgetRange(liveBudget));
        dispatch(closeBudgetFilter());
    };

    return (
        <SettledModal
            visible={budgetFilterOpen}
            transparent
            animationType="slide"
            statusBarTranslucent
            onRequestClose={() => dispatch(closeBudgetFilter())}
        >
            <View style={{ flex: 1, justifyContent: "flex-end" }}>
                <SettledBackdrop
                    onPress={() => dispatch(closeBudgetFilter())}
                    style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.35)" }}
                />
                <View style={{ backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 28 }}>
                    <View style={{ alignItems: "center", marginBottom: 16 }}>
                        <View style={{ width: 40, height: 4, borderRadius: 999, backgroundColor: "#D1D5DB" }} />
                    </View>

                    <ScrollView
                        style={{ maxHeight: height * 0.66 }}
                        showsVerticalScrollIndicator={false}
                        scrollEnabled={!budgetDragging}
                    >
                        <BudgetRangePicker
                            values={liveBudget}
                            onChange={setLiveBudget}
                            onDragStart={() => setBudgetDragging(true)}
                            onDragEnd={() => setBudgetDragging(false)}
                        />
                    </ScrollView>

                    <View className="flex-row gap-3">
                        <TouchableOpacity
                            onPress={handleClear}
                            className="flex-1 py-4 rounded-2xl border-[1.5px] border-indigo-600 items-center"
                        >
                            <Text className="text-[15px] font-semibold text-indigo-600">Clear All</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleApply}
                            className="flex-1 py-4 rounded-2xl bg-indigo-600 items-center"
                        >
                            <Text className="text-[15px] font-semibold text-white">Apply</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </SettledModal>
    );
}
