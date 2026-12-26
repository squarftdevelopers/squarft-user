import { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from "react-native";
import Svg, { Circle, Defs, LinearGradient, Line, Path, Stop } from "react-native-svg";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { propertyApi } from "../../services/propertyApi";
import { projectApi } from "../../services/projectApi";

const PERIODS = ["1Y", "3Y", "5Y"];
const COLORS = {
    ink: "#172033",
    muted: "#718096",
    purple: "#5E45D8",
    green: "#16845B",
    red: "#C64747",
    border: "#E8EAF1",
};

function formatCompactPrice(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) return "";
    if (amount >= 10000000) {
        const crores = amount / 10000000;
        return `₹${Number.isInteger(crores) ? crores.toFixed(0) : crores.toFixed(1)} Cr`;
    }
    if (amount >= 100000) {
        const lakhs = amount / 100000;
        return `₹${Number.isInteger(lakhs) ? lakhs.toFixed(0) : lakhs.toFixed(1)} L`;
    }
    return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function formatDateLabel(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function getLocationLabel(project) {
    if (typeof project?.location === "string" && project.location.trim()) {
        return project.location.split(",")[0].trim();
    }
    if (project?.location && typeof project.location === "object") {
        return project.location.area || project.location.city || "Project location";
    }
    return project?.area || "Project location";
}

function getHistoryPoints(history) {
    if (!Array.isArray(history)) return [];
    return history
        .map((item) => ({
            value: Number(item?.price_per_sqft),
            label: formatDateLabel(item?.recorded_at || item?.date || item?.month),
        }))
        .filter((item) => Number.isFinite(item.value) && item.value > 0);
}

function PriceTrendChart({ history }) {
    const { width: screenWidth } = useWindowDimensions();
    const points = useMemo(() => getHistoryPoints(history), [history]);
    const chartWidth = Math.max(220, screenWidth - 64);
    const chartHeight = 166;
    const inset = 10;

    if (points.length === 0) {
        return (
            <View style={styles.chartEmpty}>
                <View style={styles.emptyIcon}>
                    <MaterialCommunityIcons name="chart-line-variant" size={22} color={COLORS.purple} />
                </View>
                <Text style={styles.emptyTitle}>Price history is building</Text>
                <Text style={styles.emptyDescription}>
                    A trend line will appear when historical price records are available.
                </Text>
            </View>
        );
    }

    const min = Math.min(...points.map((point) => point.value));
    const max = Math.max(...points.map((point) => point.value));
    const range = max - min || 1;
    const plottedPoints = points.map((point, index) => ({
        ...point,
        x: points.length === 1
            ? chartWidth / 2
            : inset + (index / (points.length - 1)) * (chartWidth - inset * 2),
        y: chartHeight - inset - ((point.value - min) / range) * (chartHeight - inset * 2),
    }));
    const linePath = plottedPoints
        .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
        .join(" ");
    const fillPath = points.length > 1
        ? `${linePath} L ${plottedPoints[plottedPoints.length - 1].x} ${chartHeight} L ${plottedPoints[0].x} ${chartHeight} Z`
        : "";
    const labelCount = Math.min(4, points.length);
    const labels = Array.from({ length: labelCount }, (_, index) => {
        const pointIndex = labelCount === 1
            ? 0
            : Math.round((index * (points.length - 1)) / (labelCount - 1));
        return { key: `${pointIndex}-${points[pointIndex].label}`, label: points[pointIndex].label };
    });
    const latest = points[points.length - 1].value;
    const latestLabel = formatCompactPrice(latest);

    return (
        <View>
            <View style={styles.chartMeta}>
                <Text style={styles.chartMetaLabel}>RECORDED PRICE / SQ.FT.</Text>
                <Text style={styles.chartMetaValue}>{latestLabel ? `${latestLabel} / sq.ft.` : "—"}</Text>
            </View>
            <Svg width={chartWidth} height={chartHeight} style={styles.chartSvg}>
                <Defs>
                    <LinearGradient id="propertyTourFill" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={COLORS.purple} stopOpacity="0.2" />
                        <Stop offset="1" stopColor={COLORS.purple} stopOpacity="0.01" />
                    </LinearGradient>
                </Defs>
                {[0.25, 0.5, 0.75].map((fraction) => (
                    <Line
                        key={fraction}
                        x1="0"
                        x2={chartWidth}
                        y1={chartHeight * fraction}
                        y2={chartHeight * fraction}
                        stroke="#EEF0F6"
                        strokeWidth="1"
                    />
                ))}
                {fillPath ? <Path d={fillPath} fill="url(#propertyTourFill)" /> : null}
                <Path
                    d={linePath}
                    stroke={COLORS.purple}
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <Circle
                    cx={plottedPoints[plottedPoints.length - 1].x}
                    cy={plottedPoints[plottedPoints.length - 1].y}
                    r="5"
                    fill={COLORS.purple}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                />
            </Svg>
            <View style={styles.chartLabels}>
                {labels.map((item, index) => (
                    <Text
                        key={item.key}
                        style={[
                            styles.chartLabel,
                            index === 0 && styles.chartLabelStart,
                            index === labels.length - 1 && styles.chartLabelEnd,
                        ]}
                        numberOfLines={1}
                    >
                        {item.label || "—"}
                    </Text>
                ))}
            </View>
        </View>
    );
}

function MetricTile({ icon, color, backgroundColor, label, value, loading }) {
    return (
        <View style={styles.metricTile}>
            <View style={[styles.metricIcon, { backgroundColor }]}>
                <Ionicons name={icon} size={19} color={color} />
            </View>
            {loading ? (
                <ActivityIndicator size="small" color={color} style={styles.metricLoading} />
            ) : (
                <Text style={styles.metricValue}>{value}</Text>
            )}
            <Text style={styles.metricLabel}>{label}</Text>
        </View>
    );
}

export default function PropertyTour({ project }) {
    const [period, setPeriod] = useState("3Y");
    const [trajectory, setTrajectory] = useState(null);
    const [trajectoryStatus, setTrajectoryStatus] = useState("loading");
    const [activityStats, setActivityStats] = useState(null);
    const [activityStatus, setActivityStatus] = useState("loading");
    const [trajectoryAttempt, setTrajectoryAttempt] = useState(0);
    const [activityAttempt, setActivityAttempt] = useState(0);
    const { token } = useSelector((state) => state.auth);

    useEffect(() => {
        let cancelled = false;

        const fetchTrajectory = async () => {
            if (!project?.id) {
                setTrajectory(null);
                setTrajectoryStatus("empty");
                return;
            }

            setTrajectory(null);
            setTrajectoryStatus("loading");
            try {
                const response = await propertyApi.getPriceTrajectory(token, project.id, { period });
                if (!response?.success || !response.data) {
                    throw new Error("Price history response was incomplete");
                }
                if (!cancelled) {
                    setTrajectory(response.data);
                    setTrajectoryStatus("ready");
                }
            } catch (error) {
                if (!cancelled) {
                    setTrajectory(null);
                    setTrajectoryStatus("error");
                    console.warn("Price trajectory unavailable:", error.message);
                }
            }
        };

        fetchTrajectory();
        return () => {
            cancelled = true;
        };
    }, [period, project?.id, token, trajectoryAttempt]);

    useEffect(() => {
        let cancelled = false;

        const fetchActivityStats = async () => {
            if (!project?.id) {
                setActivityStats(null);
                setActivityStatus("empty");
                return;
            }

            setActivityStats(null);
            setActivityStatus("loading");
            try {
                const response = await projectApi.getProjectActivityStats(project.id, token);
                const stats = response?.data;
                if (
                    !response?.success
                    || !Number.isInteger(stats?.unique_viewers_today)
                    || stats.unique_viewers_today < 0
                    || !Number.isInteger(stats?.site_visits_today)
                    || stats.site_visits_today < 0
                ) {
                    throw new Error("Project activity response was incomplete");
                }
                if (!cancelled) {
                    setActivityStats(stats);
                    setActivityStatus("ready");
                }
            } catch (error) {
                if (!cancelled) {
                    setActivityStats(null);
                    setActivityStatus("error");
                    console.warn("Project activity unavailable:", error.message);
                }
            }
        };

        fetchActivityStats();
        return () => {
            cancelled = true;
        };
    }, [project?.id, token, activityAttempt]);

    const locationLabel = getLocationLabel(project);
    const history = trajectory?.history || trajectory?.chart_data;
    const appreciation = trajectory?.appreciation_pct;
    const hasAppreciation = appreciation !== null
        && appreciation !== undefined
        && Number.isFinite(Number(appreciation));
    const appreciationValue = hasAppreciation ? Number(appreciation) : null;
    const appreciationColor = appreciationValue > 0
        ? COLORS.green
        : appreciationValue < 0 ? COLORS.red : COLORS.muted;
    const appreciationText = hasAppreciation
        ? `${appreciationValue > 0 ? "+" : ""}${appreciationValue.toFixed(1)}%`
        : "Not enough data";

    return (
        <View style={styles.container}>
            <View style={styles.intro}>
                <Text style={styles.eyebrow}>PROPERTY TOUR</Text>
                <Text style={styles.title}>Price & market activity</Text>
                <View style={styles.locationRow}>
                    <Ionicons name="location-outline" size={15} color={COLORS.muted} />
                    <Text style={styles.locationText} numberOfLines={1}>{locationLabel}</Text>
                </View>
            </View>

            <View style={styles.changeCard}>
                <View style={styles.changeRow}>
                    <View style={styles.changeCopy}>
                        <Text style={styles.changeTitle}>Price movement</Text>
                        <Text style={styles.changeSubtitle}>Over the selected period</Text>
                    </View>
                    <View style={[styles.changeBadge, { backgroundColor: `${appreciationColor}12` }]}>
                        {hasAppreciation ? (
                            <Ionicons
                                name={appreciationValue < 0 ? "trending-down" : "trending-up"}
                                size={16}
                                color={appreciationColor}
                            />
                        ) : null}
                        <Text style={[styles.changeValue, { color: appreciationColor }]}>{appreciationText}</Text>
                    </View>
                </View>
            </View>

            <View style={styles.sectionHeading}>
                <View>
                    <Text style={styles.sectionTitle}>Price history</Text>
                    <Text style={styles.sectionSubtitle}>Recorded price per square foot</Text>
                </View>
                {trajectoryStatus === "loading" ? (
                    <ActivityIndicator size="small" color={COLORS.purple} />
                ) : null}
            </View>

            <View style={styles.chartCard}>
                <View style={styles.periodSelector} accessibilityRole="tablist">
                    {PERIODS.map((item) => {
                        const selected = period === item;
                        return (
                            <TouchableOpacity
                                key={item}
                                onPress={() => setPeriod(item)}
                                style={[styles.periodButton, selected && styles.periodButtonSelected]}
                                accessibilityRole="tab"
                                accessibilityLabel={`Show ${item} price history`}
                                accessibilityState={{ selected }}
                                activeOpacity={0.8}
                            >
                                <Text style={[styles.periodText, selected && styles.periodTextSelected]}>{item}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {trajectoryStatus === "loading" ? (
                    <View style={styles.chartLoading}>
                        <ActivityIndicator size="large" color={COLORS.purple} />
                        <Text style={styles.loadingText}>Loading price history…</Text>
                    </View>
                ) : trajectoryStatus === "error" ? (
                    <View style={styles.chartEmpty}>
                        <View style={styles.emptyIcon}>
                            <MaterialCommunityIcons name="cloud-alert-outline" size={22} color={COLORS.purple} />
                        </View>
                        <Text style={styles.emptyTitle}>Price history couldn’t load</Text>
                        <Text style={styles.emptyDescription}>Check your connection and try again.</Text>
                        <TouchableOpacity
                            onPress={() => setTrajectoryAttempt((attempt) => attempt + 1)}
                            accessibilityRole="button"
                            style={styles.retryButton}
                        >
                            <Text style={styles.retryText}>Try again</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <PriceTrendChart history={history} />
                )}
            </View>

            <View style={styles.activityHeader}>
                <View style={styles.activityHeaderIcon}>
                    <Ionicons name="pulse-outline" size={20} color={COLORS.purple} />
                </View>
                <View style={styles.activityHeaderCopy}>
                    <Text style={styles.sectionTitle}>Market activity</Text>
                    <Text style={styles.sectionSubtitle}>Project interest today</Text>
                </View>
                {activityStatus === "loading" ? (
                    <ActivityIndicator size="small" color={COLORS.purple} />
                ) : null}
            </View>

            <View style={styles.activityCard}>
                <MetricTile
                    icon="eye-outline"
                    color="#5545C7"
                    backgroundColor="#F0EDFF"
                    label="Unique viewers"
                    value={activityStats?.unique_viewers_today?.toLocaleString("en-IN") ?? "—"}
                    loading={activityStatus === "loading"}
                />
                <View style={styles.metricDivider} />
                <MetricTile
                    icon="calendar-outline"
                    color="#C06A21"
                    backgroundColor="#FFF3E8"
                    label="Site visits booked"
                    value={activityStats?.site_visits_today?.toLocaleString("en-IN") ?? "—"}
                    loading={activityStatus === "loading"}
                />
            </View>
            {activityStatus === "error" ? (
                <View style={styles.activityError}>
                    <Text style={styles.activityErrorText}>Today’s activity is temporarily unavailable.</Text>
                    <TouchableOpacity
                        onPress={() => setActivityAttempt((attempt) => attempt + 1)}
                        accessibilityRole="button"
                    >
                        <Text style={styles.retryText}>Retry</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <Text style={styles.activityFootnote}>Counts reflect activity recorded today.</Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: "#F7F8FC",
        paddingTop: 8,
        paddingBottom: 28,
    },
    intro: {
        marginHorizontal: 16,
        marginBottom: 16,
    },
    eyebrow: {
        color: COLORS.purple,
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 1.4,
        marginBottom: 6,
    },
    title: {
        color: COLORS.ink,
        fontSize: 22,
        fontWeight: "800",
        letterSpacing: -0.5,
    },
    locationRow: {
        alignItems: "center",
        flexDirection: "row",
        marginTop: 7,
    },
    locationText: {
        color: COLORS.muted,
        flex: 1,
        fontSize: 13,
        marginLeft: 4,
    },
    changeCard: {
        backgroundColor: "#FFFFFF",
        borderColor: COLORS.border,
        borderRadius: 20,
        borderWidth: 1,
        marginHorizontal: 16,
        marginBottom: 22,
        padding: 18,
        shadowColor: "#202944",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 12,
        elevation: 2,
    },
    changeRow: {
        alignItems: "center",
        flexDirection: "row",
        justifyContent: "space-between",
    },
    changeCopy: {
        flex: 1,
    },
    changeTitle: {
        color: COLORS.ink,
        fontSize: 13,
        fontWeight: "700",
    },
    changeSubtitle: {
        color: COLORS.muted,
        fontSize: 11,
        marginTop: 3,
    },
    changeBadge: {
        alignItems: "center",
        borderRadius: 12,
        flexDirection: "row",
        gap: 5,
        marginLeft: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
    },
    changeValue: {
        fontSize: 12,
        fontWeight: "800",
    },
    sectionHeading: {
        alignItems: "center",
        flexDirection: "row",
        justifyContent: "space-between",
        marginHorizontal: 20,
        marginBottom: 10,
    },
    sectionTitle: {
        color: COLORS.ink,
        fontSize: 16,
        fontWeight: "800",
    },
    sectionSubtitle: {
        color: COLORS.muted,
        fontSize: 11,
        marginTop: 3,
    },
    chartCard: {
        backgroundColor: "#FFFFFF",
        borderColor: COLORS.border,
        borderRadius: 20,
        borderWidth: 1,
        marginHorizontal: 16,
        marginBottom: 24,
        padding: 16,
        shadowColor: "#202944",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 1,
    },
    periodSelector: {
        alignSelf: "flex-start",
        backgroundColor: "#F4F5F9",
        borderRadius: 12,
        flexDirection: "row",
        marginBottom: 14,
        padding: 4,
    },
    periodButton: {
        alignItems: "center",
        borderRadius: 9,
        justifyContent: "center",
        minWidth: 54,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    periodButtonSelected: {
        backgroundColor: "#FFFFFF",
        shadowColor: "#343B56",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.12,
        shadowRadius: 3,
        elevation: 1,
    },
    periodText: {
        color: COLORS.muted,
        fontSize: 12,
        fontWeight: "700",
    },
    periodTextSelected: {
        color: COLORS.purple,
    },
    chartMeta: {
        alignItems: "center",
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 8,
    },
    chartMetaLabel: {
        color: "#929BAD",
        fontSize: 9,
        fontWeight: "700",
        letterSpacing: 0.6,
    },
    chartMetaValue: {
        color: COLORS.ink,
        fontSize: 10,
        fontWeight: "700",
    },
    chartSvg: {
        alignSelf: "center",
    },
    chartLabels: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 4,
    },
    chartLabel: {
        color: "#8B93A4",
        flex: 1,
        fontSize: 9,
        textAlign: "center",
    },
    chartLabelStart: {
        textAlign: "left",
    },
    chartLabelEnd: {
        textAlign: "right",
    },
    chartLoading: {
        alignItems: "center",
        height: 218,
        justifyContent: "center",
    },
    loadingText: {
        color: COLORS.muted,
        fontSize: 12,
        marginTop: 10,
    },
    chartEmpty: {
        alignItems: "center",
        justifyContent: "center",
        minHeight: 208,
        paddingHorizontal: 16,
    },
    emptyIcon: {
        alignItems: "center",
        backgroundColor: "#F0EDFF",
        borderRadius: 24,
        height: 44,
        justifyContent: "center",
        marginBottom: 10,
        width: 44,
    },
    emptyTitle: {
        color: COLORS.ink,
        fontSize: 13,
        fontWeight: "700",
        textAlign: "center",
    },
    emptyDescription: {
        color: COLORS.muted,
        fontSize: 11,
        lineHeight: 17,
        marginTop: 5,
        maxWidth: 240,
        textAlign: "center",
    },
    retryButton: {
        backgroundColor: "#F0EDFF",
        borderRadius: 10,
        marginTop: 12,
        paddingHorizontal: 14,
        paddingVertical: 8,
    },
    retryText: {
        color: COLORS.purple,
        fontSize: 12,
        fontWeight: "700",
    },
    activityHeader: {
        alignItems: "center",
        flexDirection: "row",
        marginHorizontal: 20,
        marginBottom: 10,
    },
    activityHeaderIcon: {
        alignItems: "center",
        backgroundColor: "#F0EDFF",
        borderRadius: 12,
        height: 38,
        justifyContent: "center",
        marginRight: 10,
        width: 38,
    },
    activityHeaderCopy: {
        flex: 1,
    },
    activityCard: {
        backgroundColor: "#FFFFFF",
        borderColor: COLORS.border,
        borderRadius: 20,
        borderWidth: 1,
        flexDirection: "row",
        marginHorizontal: 16,
        padding: 16,
    },
    metricTile: {
        alignItems: "center",
        flex: 1,
        minHeight: 112,
        justifyContent: "center",
    },
    metricIcon: {
        alignItems: "center",
        borderRadius: 12,
        height: 38,
        justifyContent: "center",
        marginBottom: 8,
        width: 38,
    },
    metricValue: {
        color: COLORS.ink,
        fontSize: 21,
        fontWeight: "800",
        marginBottom: 3,
    },
    metricLabel: {
        color: COLORS.muted,
        fontSize: 10,
        fontWeight: "600",
        textAlign: "center",
    },
    metricLoading: {
        height: 27,
        marginBottom: 3,
        marginTop: 3,
    },
    metricDivider: {
        alignSelf: "center",
        backgroundColor: "#EEF0F5",
        height: 76,
        width: 1,
    },
    activityFootnote: {
        color: "#929BAD",
        fontSize: 10,
        marginHorizontal: 20,
        marginTop: 8,
    },
    activityError: {
        alignItems: "center",
        flexDirection: "row",
        justifyContent: "space-between",
        marginHorizontal: 20,
        marginTop: 8,
    },
    activityErrorText: {
        color: COLORS.muted,
        flex: 1,
        fontSize: 10,
    },
});
