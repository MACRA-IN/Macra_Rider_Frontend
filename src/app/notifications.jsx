import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Badge,
  Card,
  EmptyState,
  Header,
  Icon,
  LoadingIndicator,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { NotificationsService } from '@/services/notificationsService';

export default function NotificationsScreen() {
  const router = useRouter();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    const data = await NotificationsService.getNotifications();
    setNotifications(data);
    setLoading(false);
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    await NotificationsService.markAllAsRead();
    loadNotifications();
  };

  const handlePressNotification = async (item) => {
    await NotificationsService.markAsRead(item.id);
    loadNotifications();

    if (item.assignmentId) {
      router.push({
        pathname: '/order-details',
        params: { assignmentId: item.assignmentId },
      });
    }
  };

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          title="Notifications"
          subtitle="Alerts and dispatch notices for your shift"
          showBack
          onBack={() => {
            if (router.canGoBack && router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
          rightAction={
            <Pressable onPress={handleMarkAllRead} hitSlop={8}>
              <Text style={styles.markAllReadText}>Mark all read</Text>
            </Pressable>
          }
        />
      }>
      <View style={styles.content}>
        {loading ? (
          <LoadingIndicator message="Loading notifications..." />
        ) : notifications.length === 0 ? (
          <EmptyState
            title="All caught up"
            description="You have no unread notifications or shift alerts."
            icon="bell"
          />
        ) : (
          <View style={styles.notifList}>
            {notifications.map((item) => (
              <Card
                key={item.id}
                variant="flat"
                padding="md"
                style={[styles.notifCard, !item.read && styles.notifCardUnread]}
                onPress={() => handlePressNotification(item)}>
                <View style={styles.notifTopRow}>
                  <View style={styles.iconTagRow}>
                    <View style={styles.iconWrapper}>
                      <Icon
                        name={item.type === 'assignment' ? 'package' : 'bell'}
                        size={15}
                        color={item.read ? Palette.muted : Palette.accent}
                      />
                    </View>
                    <Text style={styles.notifCategory}>
                      {item.type === 'assignment' ? 'Assignment' : 'Shift notice'}
                    </Text>
                  </View>
                  <Text style={styles.notifTime}>{item.time}</Text>
                </View>

                <Text style={[styles.notifTitle, Typography.bodyBold]}>{item.title}</Text>
                <Text style={styles.notifBody}>{item.body}</Text>

                {item.assignmentId ? (
                  <View style={styles.actionRow}>
                    <Text style={styles.actionLink}>View assignment details</Text>
                    <Icon name="chevron-right" size={14} color={Palette.accent} />
                  </View>
                ) : null}
              </Card>
            ))}
          </View>
        )}
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.massive,
  },
  markAllReadText: {
    fontSize: 13,
    color: Palette.accent,
    fontWeight: '500',
  },
  notifList: {
    gap: 8,
  },
  notifCard: {
    marginBottom: Spacing.xs,
  },
  notifCardUnread: {
    borderColor: Palette.slate400,
    backgroundColor: Palette.white,
  },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  iconTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconWrapper: {
    width: 24,
    height: 24,
    borderRadius: Radius.xs,
    backgroundColor: Palette.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifCategory: {
    fontSize: 11,
    color: Palette.muted,
    fontWeight: '500',
  },
  notifTime: {
    ...Typography.caption,
    color: Palette.muted,
    fontVariant: ['tabular-nums'],
  },
  notifTitle: {
    color: Palette.ink,
    marginBottom: 2,
  },
  notifBody: {
    ...Typography.caption,
    color: Palette.slate700,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  actionLink: {
    fontSize: 12,
    color: Palette.accent,
    fontWeight: '500',
  },
});
