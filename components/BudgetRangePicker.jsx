import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export const BUDGET_VALUES = [
    2_000_000,
    3_000_000,
    4_000_000,
    5_000_000,
    6_000_000,
    8_000_000,
    10_000_000,
    12_500_000,
    15_000_000,
    17_500_000,
    20_000_000,
    25_000_000,
    30_000_000,
];

export const BUDGET_MIN = BUDGET_VALUES[0];
export const BUDGET_MAX = BUDGET_VALUES[BUDGET_VALUES.length - 1];
export const DEFAULT_BUDGET_RANGE = [BUDGET_MIN, BUDGET_MAX];

const POPULAR_RANGES = [
    { label: "₹20L - ₹40L", range: [2_000_000, 4_000_000] },
    { label: "₹40L - ₹60L", range: [4_000_000, 6_000_000] },
    { label: "₹60L - ₹1Cr", range: [6_000_000, 10_000_000] },
    { label: "₹1Cr - ₹2Cr", range: [10_000_000, 20_000_000] },
    { label: "₹2Cr - ₹3Cr", range: [20_000_000, 30_000_000] },
];

const SCALE_LABEL_INDICES = [0, 2, 4, 6, 8, 10, 12];
const THUMB_SIZE = 30;
const THUMB_TOUCH_SIZE = 44;
const TRACK_INSET = THUMB_TOUCH_SIZE / 2;
const TRACK_HEIGHT = 14;
const TRACK_TOP = 18;
const SCALE_LABEL_WIDTH = 56;

const getNearestIndex = (value) => BUDGET_VALUES.reduce((nearestIndex, step, index) => (
    Math.abs(step - Number(value)) < Math.abs(BUDGET_VALUES[nearestIndex] - Number(value))
        ? index
        : nearestIndex
), 0);

export const normalizeBudgetRange = (range = DEFAULT_BUDGET_RANGE) => {
    let minIndex = getNearestIndex(range?.[0] ?? BUDGET_MIN);
    let maxIndex = getNearestIndex(range?.[1] ?? BUDGET_MAX);
    if (minIndex > maxIndex) [minIndex, maxIndex] = [maxIndex, minIndex];
    if (minIndex === maxIndex) {
        if (maxIndex < BUDGET_VALUES.length - 1) maxIndex += 1;
        else minIndex -= 1;
    }
    return [BUDGET_VALUES[minIndex], BUDGET_VALUES[maxIndex]];
};

export const formatBudget = (value) => {
    if (value >= 10_000_000) {
        const crores = value / 10_000_000;
        return `₹${Number.isInteger(crores) ? crores.toFixed(0) : crores.toFixed(2).replace(/0$/, "")}Cr`;
    }
    return `₹${Math.round(value / 100_000).toLocaleString("en-IN")}L`;
};

export default function BudgetRangePicker({ values, onChange, onDragStart, onDragEnd }) {
    const normalizedValues = normalizeBudgetRange(values);
    const indices = normalizedValues.map(getNearestIndex);
    const normalizedMin = normalizedValues[0];
    const normalizedMax = normalizedValues[1];
    const indicesRef = useRef(indices);
    const startIndexRef = useRef(0);
    const startPageXRef = useRef(0);
    const [trackAreaWidth, setTrackAreaWidth] = useState(0);

    useEffect(() => {
        indicesRef.current = [getNearestIndex(normalizedMin), getNearestIndex(normalizedMax)];
    }, [normalizedMin, normalizedMax]);

    const updateThumb = (thumb, nextIndex) => {
        const current = indicesRef.current;
        const next = [...current];
        next[thumb] = thumb === 0
            ? Math.max(0, Math.min(nextIndex, current[1] - 1))
            : Math.max(current[0] + 1, Math.min(nextIndex, BUDGET_VALUES.length - 1));
        if (next[thumb] === current[thumb]) return;

        indicesRef.current = next;
        onChange?.(next.map((index) => BUDGET_VALUES[index]));
    };

    const selectedValues = indices.map((index) => BUDGET_VALUES[index]);
    const minIndex = indices[0];
    const maxIndex = indices[1];
    const stepWidth = Math.max(1, (trackAreaWidth - THUMB_TOUCH_SIZE) / (BUDGET_VALUES.length - 1));
    const minPosition = TRACK_INSET + minIndex * stepWidth;
    const maxPosition = TRACK_INSET + maxIndex * stepWidth;

    const selectPreset = (range) => {
        const next = range.map(getNearestIndex);
        indicesRef.current = next;
        onChange?.(range);
    };

    return (
        <View style={styles.container}>
            <Text style={styles.heading}>Budget</Text>
            <Text style={styles.selectedRange}>
                {formatBudget(selectedValues[0])} - {formatBudget(selectedValues[1])}
            </Text>

            <View style={styles.scale}>
                <View
                    style={styles.trackArea}
                    onLayout={(event) => {
                        const nextWidth = event.nativeEvent.layout.width;
                        if (nextWidth !== trackAreaWidth) setTrackAreaWidth(nextWidth);
                    }}
                >
                    <View style={styles.track} />
                    <View style={[
                        styles.selectedTrack,
                        { left: minPosition, width: Math.max(0, maxPosition - minPosition) },
                    ]} />
                    {BUDGET_VALUES.map((value, index) => (
                        <View
                            key={value}
                            style={[styles.trackTick, {
                                left: TRACK_INSET + index * stepWidth - 1,
                                backgroundColor: index >= minIndex && index <= maxIndex ? "#FFFFFF" : "#C5CDDA",
                            }]}
                        />
                    ))}
                    {[minIndex, maxIndex].map((index, thumb) => (
                        <View
                            key={thumb}
                            accessible
                            accessibilityRole="adjustable"
                            accessibilityLabel={thumb === 0 ? "Minimum budget" : "Maximum budget"}
                            accessibilityValue={{
                                min: BUDGET_MIN,
                                max: BUDGET_MAX,
                                now: selectedValues[thumb],
                                text: formatBudget(selectedValues[thumb]),
                            }}
                            accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
                            onAccessibilityAction={({ nativeEvent }) => {
                                updateThumb(thumb, indices[thumb] + (nativeEvent.actionName === "increment" ? 1 : -1));
                            }}
                            onStartShouldSetResponderCapture={() => true}
                            onMoveShouldSetResponderCapture={() => true}
                            onStartShouldSetResponder={() => true}
                            onMoveShouldSetResponder={() => true}
                            onResponderTerminationRequest={() => false}
                            onResponderGrant={(event) => {
                                startIndexRef.current = indicesRef.current[thumb];
                                startPageXRef.current = event.nativeEvent.pageX;
                                onDragStart?.();
                            }}
                            onResponderMove={(event) => {
                                const deltaX = event.nativeEvent.pageX - startPageXRef.current;
                                updateThumb(thumb, Math.round(startIndexRef.current + deltaX / stepWidth));
                            }}
                            onResponderRelease={() => onDragEnd?.()}
                            onResponderTerminate={() => onDragEnd?.()}
                            style={[styles.thumb, { left: index * stepWidth }]}
                        >
                            <View style={styles.thumbCircle}>
                                <View style={styles.thumbMark}>
                                    <View style={styles.thumbMarkBar} />
                                    <View style={styles.thumbMarkBar} />
                                </View>
                            </View>
                        </View>
                    ))}
                </View>
                <View style={styles.scaleLabels}>
                    {SCALE_LABEL_INDICES.map((index) => {
                        const center = TRACK_INSET + index * stepWidth;
                        const left = Math.max(0, Math.min(trackAreaWidth - SCALE_LABEL_WIDTH, center - SCALE_LABEL_WIDTH / 2));
                        const isSelected = index >= minIndex && index <= maxIndex;
                        return (
                            <Text
                                key={index}
                                style={[styles.scaleLabel, { left }, isSelected && styles.selectedScaleLabel]}
                                numberOfLines={1}
                            >
                                {formatBudget(BUDGET_VALUES[index])}
                            </Text>
                        );
                    })}
                </View>
            </View>

            <Text style={styles.popularHeading}>Popular budget ranges</Text>
            <View style={styles.presets}>
                {POPULAR_RANGES.map(({ label, range }) => {
                    const selected = selectedValues[0] === range[0] && selectedValues[1] === range[1];
                    return (
                        <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => selectPreset(range)}
                            style={[styles.preset, selected && styles.selectedPreset]}
                        >
                            <Text style={[styles.presetText, selected && styles.selectedPresetText]}>{label}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingVertical: 6,
    },
    heading: {
        color: "#171923",
        fontFamily: "Lato-Bold",
        fontSize: 14,
        fontWeight: "700",
    },
    selectedRange: {
        marginTop: 2,
        marginBottom: 4,
        color: "#4A43EC",
        fontSize: 19,
        fontWeight: "700",
    },
    scale: {
        width: "100%",
        marginBottom: 18,
    },
    trackArea: {
        position: "relative",
        width: "100%",
        height: 58,
    },
    track: {
        position: "absolute",
        top: TRACK_TOP,
        left: TRACK_INSET,
        right: TRACK_INSET,
        height: TRACK_HEIGHT,
        borderRadius: TRACK_HEIGHT / 2,
        backgroundColor: "#EEF1F7",
    },
    selectedTrack: {
        position: "absolute",
        top: TRACK_TOP,
        height: TRACK_HEIGHT,
        borderRadius: TRACK_HEIGHT / 2,
        backgroundColor: "#4A43EC",
    },
    trackTick: {
        position: "absolute",
        top: 48,
        width: 2,
        height: 8,
        borderRadius: 1,
    },
    scaleLabels: {
        position: "relative",
        height: 22,
        marginTop: 5,
    },
    scaleLabel: {
        position: "absolute",
        width: SCALE_LABEL_WIDTH,
        color: "#929CAE",
        fontSize: 10,
        fontWeight: "600",
        textAlign: "center",
    },
    selectedScaleLabel: {
        color: "#20263A",
    },
    thumb: {
        position: "absolute",
        top: TRACK_TOP + (TRACK_HEIGHT - THUMB_TOUCH_SIZE) / 2,
        zIndex: 2,
        width: THUMB_TOUCH_SIZE,
        height: THUMB_TOUCH_SIZE,
        alignItems: "center",
        justifyContent: "center",
    },
    thumbCircle: {
        width: THUMB_SIZE,
        height: THUMB_SIZE,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1.5,
        borderColor: "#4A43EC",
        borderRadius: THUMB_SIZE / 2,
        backgroundColor: "#FFFFFF",
        shadowColor: "#4A43EC",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.18,
        shadowRadius: 4,
        elevation: 3,
    },
    thumbMark: {
        flexDirection: "row",
        gap: 2,
    },
    thumbMarkBar: {
        width: 1.5,
        height: 10,
        borderRadius: 1,
        backgroundColor: "#4A43EC",
    },
    popularHeading: {
        marginBottom: 8,
        color: "#171923",
        fontSize: 15,
        fontWeight: "700",
    },
    presets: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    preset: {
        minHeight: 36,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: "#A7AFBD",
        borderRadius: 22,
        backgroundColor: "#FFFFFF",
    },
    selectedPreset: {
        borderColor: "#4A43EC",
        backgroundColor: "#F1EFFF",
    },
    presetText: {
        color: "#222633",
        fontSize: 12,
        fontWeight: "600",
    },
    selectedPresetText: {
        color: "#4A43EC",
    },
});
