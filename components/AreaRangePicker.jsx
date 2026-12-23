import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

export const AREA_VALUES = [0, 100, 200, 300, 500, 1000, 2000, 3000, 5000];
export const DEFAULT_AREA_VALUES = [0, 5000];

const getNearestIndex = (value, values) => values.reduce((nearestIndex, step, index) => (
    Math.abs(step - Number(value)) < Math.abs(values[nearestIndex] - Number(value))
        ? index
        : nearestIndex
), 0);

export default function AreaRangePicker({
    values,
    unit,
    factor = 1,
    onChange,
    onDragStart,
    onDragEnd,
}) {
    const unitValues = AREA_VALUES;
    const normalizedValues = [0, 5000].map((value, index) => {
        const sourceUnitValue = (values[index] ?? value) / factor;
        return unitValues[getNearestIndex(sourceUnitValue, unitValues)];
    });
    const indices = normalizedValues.map((value) => getNearestIndex(value, unitValues));
    const indicesRef = useRef(indices);
    const startIndexRef = useRef(0);
    const startPageXRef = useRef(0);
    const [trackAreaWidth, setTrackAreaWidth] = useState(0);

    useEffect(() => {
        const nextNormalized = [0, 5000].map((value, index) => {
            const sourceUnitValue = (values[index] ?? value) / factor;
            return AREA_VALUES[getNearestIndex(sourceUnitValue, AREA_VALUES)];
        });
        indicesRef.current = nextNormalized.map((value) => getNearestIndex(value, AREA_VALUES));
    }, [factor, unit, values]);

    const updateThumb = (thumb, nextIndex) => {
        const current = indicesRef.current;
        const next = [...current];
        next[thumb] = thumb === 0
            ? Math.max(0, Math.min(nextIndex, current[1] - 1))
            : Math.max(current[0] + 1, Math.min(nextIndex, unitValues.length - 1));
        if (next[thumb] === current[thumb]) return;
        indicesRef.current = next;
        onChange?.([unitValues[next[0]] * factor, unitValues[next[1]] * factor]);
    };

    const thumbSize = 44;
    const trackInset = thumbSize / 2;
    const stepWidth = Math.max(1, (trackAreaWidth - thumbSize) / (unitValues.length - 1));
    const minPosition = trackInset + indices[0] * stepWidth;
    const maxPosition = trackInset + indices[1] * stepWidth;

    return (
        <View style={styles.container}>
            <View style={styles.trackArea} onLayout={(event) => setTrackAreaWidth(event.nativeEvent.layout.width)}>
                <View style={styles.track} />
                <View style={[styles.selectedTrack, { left: minPosition, width: Math.max(0, maxPosition - minPosition) }]} />
                {unitValues.map((value, index) => (
                    <View key={value} style={[styles.tick, {
                        left: trackInset + index * stepWidth - 1,
                        backgroundColor: index >= indices[0] && index <= indices[1] ? "#FFFFFF" : "#C5CDDA",
                    }]} />
                ))}
                {[indices[0], indices[1]].map((index, thumb) => (
                    <View
                        key={thumb}
                        accessible
                        accessibilityRole="adjustable"
                        accessibilityLabel={thumb === 0 ? "Minimum build-up area" : "Maximum build-up area"}
                        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
                        onAccessibilityAction={({ nativeEvent }) => updateThumb(thumb, indices[thumb] + (nativeEvent.actionName === "increment" ? 1 : -1))}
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
                            <View style={styles.thumbMark}><View style={styles.thumbMarkBar} /><View style={styles.thumbMarkBar} /></View>
                        </View>
                    </View>
                ))}
            </View>
            <View style={styles.scaleLabels}>
                {[0, 2, 4, 6, 8].map((index) => (
                    <Text key={index} style={styles.scaleLabel}>
                        {AREA_VALUES[index]}{index === 8 ? "+" : ""}
                    </Text>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { width: "100%", marginBottom: 18 },
    trackArea: { position: "relative", width: "100%", height: 58 },
    track: { position: "absolute", left: 22, right: 22, top: 18, height: 14, borderRadius: 7, backgroundColor: "#EEF1F7" },
    selectedTrack: { position: "absolute", top: 18, height: 14, borderRadius: 7, backgroundColor: "#4A43EC" },
    tick: { position: "absolute", top: 48, width: 2, height: 8, borderRadius: 1, backgroundColor: "#C5CDDA" },
    thumb: { position: "absolute", top: 3, zIndex: 2, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    thumbCircle: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#4A43EC", alignItems: "center", justifyContent: "center" },
    thumbMark: { flexDirection: "row", gap: 3 },
    thumbMarkBar: { width: 1.5, height: 10, borderRadius: 1, backgroundColor: "#4A43EC" },
    scaleLabels: { position: "relative", height: 22, marginTop: 5, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8 },
    scaleLabel: { color: "#929CAE", fontSize: 10, fontWeight: "600" },
});
