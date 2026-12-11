import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Card,
  EmptyState,
  Header,
  Icon,
  LoadingIndicator,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { NotificationsService } from '@/services/notificationsService';

export default function NotificationsScreen() {
  const router = useRouter();

  const [notifications, setNotifications] = useState(() => NotificationsService.getCachedNotifications());
  const [loading, setLoading] = useState(() => !NotificationsService.getCachedNotifications()?.length);

  const loadNotifications = async () => {
    if (notifications.length === 0) {
      setLoading(true);
    }
    try {
      const data = await NotificationsService.getNotifications();
      setNotifications(data);
    } finally {
      setLoading(false);
    }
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
          subtitle="Alerts and updates for your current shift."
          showBack
          onRefresh={loadNotifications}
          onBack={() => {
            if (router.canGoBack && router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
          rightAction={
            <Pressable onPress={handleMarkAllRead}>
              <Text style={styles.markAllReadText}>Mark all read</Text>
            </Pressable>
          }
        />
      }>
      <View style={styles.content}>

        {loading ? (
          <LoadingIndicator message="Loading alerts..." />
        ) : notifications.length === 0 ? (
          <EmptyState
            title="All caught up"
            description="You have no notifications at this time."
            icon="🔔"
          />
        ) : (
          <View style={styles.notifList}>
            {notifications.map((item) => (
              <Card
                key={item.id}
                variant={item.read ? 'flat' : 'highlighted'}
                padding="md"
                style={styles.notifCard}
                onPress={() => handlePressNotification(item)}>
                <View style={styles.notifTopRow}>
                  <View style={styles.iconTagRow}>
                    <Icon
                      name={
                        item.category === 'assignment'
                          ? 'package'
                          : item.category === 'customer_message'
                          ? 'phone'
                          : item.category === 'delivery_handover'
                          ? 'check-circle'
                          : 'bell'
                      }
                      size={16}
                      color={Palette.primary}
                    />
                    <Text style={[styles.notifTitle, Typography.bodyBold]}>
                      {item.title}
                    </Text>
                  </View>
                  {!item.read && <View style={styles.unreadDot} />}
                </View>

                <Text style={styles.notifMessage}>{item.message}</Text>
                <Text style={styles.notifTimestamp}>{item.timestamp}</Text>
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  testCard: {
    marginBottom: Spacing.md,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  testHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  testTitle: {
    color: Palette.ink,
    fontSize: 13,
  },
  testSubtitle: {
    ...Typography.caption,
    color: Palette.muted,
  },
  markAllReadText: {
    ...Typography.caption,
    color: Palette.primary,
    fontWeight: '700',
  },
  notifList: {
    gap: Spacing.sm,
  },
  notifCard: {
    marginBottom: Spacing.xs,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  iconTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  notifTitle: {
    color: Palette.ink,
    fontSize: 14,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.primary,
  },
  notifMessage: {
    ...Typography.caption,
    color: Palette.ink,
    lineHeight: 18,
    marginTop: 2,
  },
  notifTimestamp: {
    ...Typography.captionSmall,
    color: Palette.muted,
    marginTop: 6,
  },
});

