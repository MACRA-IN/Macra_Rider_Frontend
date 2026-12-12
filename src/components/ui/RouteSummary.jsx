import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { formatDistance, formatDuration, straightLineMeters } from '@/services/routeService';
import { Icon } from './Icon';

/**
 * Road distance and travel time from one route response. While loading: "Calculating route...". On failure:
 * "Unable to calculate route" with Try again, plus an explicitly labelled straight-line distance if known.
 * An older route is shown as such ("Last updated route"). Never an invented ETA.
 */
export function RouteSummary({ route, origin, destination, compact = false }) {
  const status = route?.status;
  const hasValues = (status === 'OK' || status === 'STALE') && route.distanceMeters != null;

  if (!route?.hasOrigin) {
    return <Text style={styles.note}>Waiting for your location to calculate the route.</Text>;
  }
  if (!route?.hasDestination) {
    return <Text style={styles.note}>The destination has no map location yet.</Text>;
  }
  if (status === 'IDLE' || status === 'LOADING') {
    return (
      <Text style={styles.note} accessibilityLiveRegion="polite">
        Calculating route...
      </Text>
    );
  }
  if (!hasValues) {
    const straight = straightLineMeters(origin, destination);
    return (
      <View style={styles.errorBox} accessibilityLiveRegion="polite">
        <View style={{ flex: 1 }}>
          <Text style={styles.errorTitle}>Unable to calculate route</Text>
          <Text style={styles.errorText}>
            {route?.message || 'Try again in a moment.'}
            {straight != null ? ` Approx. straight-line distance: ${formatDistance(straight)}.` : ''}
          </Text>
        </View>
        <Pressable
          onPress={route.retry}
          accessibilityRole="button"
          accessibilityLabel="Try calculating the route again"
          hitSlop={6}
          style={({ pressed }) => [styles.retry, pressed && { backgroundColor: Palette.surface }]}>
          <Icon name="refresh" size={14} color={Palette.ink} />
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View>
      <View style={[styles.metrics, compact && { gap: 16 }]}>
        <Metric icon="map-pin" value={formatDistance(route.distanceMeters)} label="Road distance" />
        <View style={styles.vr} />
        <Metric icon="clock" value={formatDuration(route.durationSeconds)} label="Travel time" />
      </View>
      {status === 'STALE' ? (
        <Text style={styles.stale}>
          Last updated route{route.calculatedAt ? ` · ${new Date(route.calculatedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}
        </Text>
      ) : null}
    </View>
  );
}

function Metric({ icon, value, label }) {
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.metricIcon}>
        <Icon name={icon} size={18} color={Palette.actionPressed} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.metricValue} numberOfLines={1}>{value}</Text>
        <Text style={styles.metricLabel} numberOfLines={1}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, color: Palette.muted, paddingVertical: 6 },
  metrics: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  metric: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  metricIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Palette.blush, alignItems: 'center', justifyContent: 'center' },
  metricValue: { fontSize: 16, fontWeight: '600', color: Palette.ink },
  metricLabel: { fontSize: 12, color: Palette.muted },
  vr: { width: 1, alignSelf: 'stretch', backgroundColor: Palette.divider },
  stale: { marginTop: 8, fontSize: 12, color: Palette.warning },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Palette.surface, borderRadius: 10, padding: 12 },
  errorTitle: { fontSize: 14, fontWeight: '600', color: Palette.ink },
  errorText: { fontSize: 12, color: Palette.muted, marginTop: 2, lineHeight: 16 },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: Palette.line, backgroundColor: Palette.white },
  retryText: { fontSize: 13, fontWeight: '600', color: Palette.ink },
});
