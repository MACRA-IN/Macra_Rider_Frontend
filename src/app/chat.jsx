import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  Badge,
  Header,
  Icon,
  LoadingIndicator,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { ChatService } from '@/services/chatService';
import { NotificationService } from '@/services/notificationService';

export default function ChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [conversations, setConversations] = useState(() => ChatService.getCachedConversations());
  const [activeConvId, setActiveConvId] = useState(null);
  const [loading, setLoading] = useState(() => !ChatService.getCachedConversations()?.length);
  const [inputText, setInputText] = useState('');

  const flatListRef = useRef(null);

  // Lock outer webpage scroll on web so only the chat window scrolls
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [params.orderId]);

  const loadConversations = async () => {
    if (conversations.length === 0) {
      setLoading(true);
    }
    try {
      const data = await ChatService.getConversations();
      setConversations(data);

      // Open the conversation for the order the rider came from, else the most recent one.
      const forOrder = params.orderId
        ? data.find((c) => c.orderId === params.orderId || c.orderNumber === params.orderId)
        : null;
      setActiveConvId((forOrder || data[0])?.id ?? null);
    } finally {
      setLoading(false);
    }
  };

  const activeConv =
    conversations.find((c) => c.id === activeConvId) || conversations[0];

  // Pick up new customer messages every 5 seconds while the chat is open.
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const data = await ChatService.getConversations();
        setConversations(data);
      } catch {
        // Keep the last copy; the next tick retries.
      }
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!loading && activeConv?.messages?.length) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: false });
      }, 100);
    }
  }, [loading, activeConvId]);

  const handleSend = async (textToSend) => {
    const text = (textToSend || inputText).trim();
    if (!text) return;

    setInputText('');
    try {
      await ChatService.sendMessage(activeConv.id, text);
    } catch (err) {
      setInputText(text); // keep the unsent text so the rider can retry
      alert(err?.message || 'Message not sent. Check your connection and try again.');
      return;
    }
    const updated = await ChatService.getConversations();
    setConversations(updated);

    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleCall = () => {
    if (activeConv?.recipientPhone) {
      Linking.openURL(`tel:${activeConv.recipientPhone.replace(/\s+/g, '')}`).catch(() => {
        alert(`Calling ${activeConv.recipientName}`);
      });
    }
  };

  if (!loading && !activeConv) {
    return (
      <ResponsiveContainer>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 6 }}>No conversations yet</Text>
          <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center' }}>
            Chats with customers and the kitchen appear here once you have an active delivery.
          </Text>
        </View>
      </ResponsiveContainer>
    );
  }

  if (loading || !activeConv) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator message="Loading chat..." fullScreen />
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer
      header={
        <Header
          stage="10 / 12 · RIDER JOURNEY"
          title="Customer chat"
          subtitle={`Stay in touch with ${activeConv.recipientName.split(' ')[0]} about the current delivery.`}
          showBack
          onBack={() => {
            if (router.canGoBack && router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
          rightAction={
            <Pressable onPress={handleCall} hitSlop={10} style={styles.callIconBtn}>
              <Icon name="phone" size={16} color={Palette.primary} />
            </Pressable>
          }
        />
      }>
      <View style={styles.container}>
        {/* Customer Header Pill */}
        <View style={styles.recipientHeaderBar}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{activeConv.recipientInitials}</Text>
          </View>
          <View style={styles.recipientCol}>
            <Text style={[styles.recipientName, Typography.bodyBold]}>
              {activeConv.recipientName}
            </Text>
            <Text style={styles.orderContext}>{activeConv.orderContext}</Text>
          </View>
          <Badge label="IN PROGRESS" variant="ongoing" size="sm" />
        </View>

        {/* Messages List (Scrollable Chat Window ONLY) */}
        <FlatList
          ref={flatListRef}
          data={activeConv.messages}
          keyExtractor={(item) => item.id}
          style={styles.chatWindow}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={true}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.dateDividerRow}>
              <Text style={styles.dateDividerText}>{activeConv.chatDate}</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isMe = item.sender === 'rider';
            return (
              <View
                style={[
                  styles.messageBubbleRow,
                  isMe ? styles.messageRowMe : styles.messageRowThem,
                ]}>
                <View
                  style={[
                    styles.bubble,
                    isMe ? styles.bubbleMe : styles.bubbleThem,
                  ]}>
                  <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextThem]}>
                    {item.text}
                  </Text>
                  <View style={styles.timestampRow}>
                    <Text
                      style={[
                        styles.timestamp,
                        isMe ? styles.timestampMe : styles.timestampThem,
                      ]}>
                      {item.timestamp} {item.status === 'read' ? '· Read' : ''}
                    </Text>
                  </View>
                </View>
              </View>
            );
          }}
        />

        {/* Quick Reply Chips (Fixed horizontal bar above input) */}
        <View style={styles.quickRepliesContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickRepliesContent}>
            {activeConv.quickReplies?.map((reply, idx) => (
              <Pressable
                key={idx}
                onPress={() => handleSend(reply)}
                style={styles.quickChip}>
                <Text style={styles.quickChipText}>{reply}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Chat Input & Privacy Reminder */}
        <View style={styles.inputContainer}>
          <View style={styles.inputRow}>
            <TextInput
              placeholder="Type a message…"
              placeholderTextColor={Palette.muted}
              value={inputText}
              onChangeText={setInputText}
              style={styles.textInput}
            />
            <Pressable
              onPress={() => handleSend()}
              disabled={!inputText.trim()}
              style={[
                styles.sendButton,
                !inputText.trim() && styles.sendButtonDisabled,
              ]}>
              <Text style={styles.sendIcon}>➤</Text>
            </Pressable>
          </View>

          <Text style={styles.privacyReminder}>
            🔒 Use chat for delivery-related messages only.
          </Text>
        </View>
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    height: '100%',
    width: '100%',
    minHeight: 0,
    backgroundColor: Palette.canvas,
    overflow: 'hidden',
  },
  callIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Palette.white,
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
    gap: 12,
    flexShrink: 0,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Palette.white,
    fontWeight: '700',
    fontSize: 13,
  },
  recipientCol: {
    flex: 1,
  },
  recipientName: {
    color: Palette.ink,
  },
  orderContext: {
    ...Typography.caption,
    color: Palette.muted,
  },
  dateDividerRow: {
    alignItems: 'center',
    marginVertical: Spacing.sm,
  },
  dateDividerText: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.muted,
    backgroundColor: '#EAF1ED',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  chatWindow: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    ...(Platform.OS === 'web' ? { overflowY: 'auto' } : {}),
  },
  messagesList: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.md,
    flexGrow: 1,
  },
  messageBubbleRow: {
    marginVertical: 4,
    flexDirection: 'row',
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  messageRowThem: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
  },
  bubbleMe: {
    backgroundColor: Palette.primary,
    borderBottomRightRadius: 4,
  },
  bubbleThem: {
    backgroundColor: Palette.white,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  messageTextMe: {
    color: Palette.white,
  },
  messageTextThem: {
    color: Palette.ink,
  },
  timestampRow: {
    alignItems: 'flex-end',
    marginTop: 4,
  },
  timestamp: {
    fontSize: 10,
  },
  timestampMe: {
    color: 'rgba(255, 255, 255, 0.75)',
  },
  timestampThem: {
    color: Palette.muted,
  },
  quickRepliesContainer: {
    flexShrink: 0,
    backgroundColor: Palette.canvas,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  quickRepliesContent: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 6,
    gap: 8,
  },
  quickChip: {
    backgroundColor: Palette.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.primary,
  },
  inputContainer: {
    flexShrink: 0,
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: 20,
    backgroundColor: Palette.white,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    height: 44,
    backgroundColor: '#FAFCFA',
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.line,
    paddingHorizontal: 16,
    color: Palette.ink,
    fontSize: 14,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#A7D4C1',
  },
  sendIcon: {
    color: Palette.white,
    fontSize: 16,
    fontWeight: '800',
  },
  privacyReminder: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 8,
  },
});

