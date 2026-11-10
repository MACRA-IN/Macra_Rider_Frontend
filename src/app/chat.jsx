import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Linking,
  Platform,
  Pressable,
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

export default function ChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState('conv-ananya');
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState('');

  const flatListRef = useRef(null);

  useEffect(() => {
    loadConversations();
  }, [params.orderId]);

  const loadConversations = async () => {
    setLoading(true);
    const data = await ChatService.getConversations();
    setConversations(data);

    if (params.orderId === 'ord-1043') {
      setActiveConvId('conv-rahul');
    } else {
      setActiveConvId('conv-ananya');
    }
    setLoading(false);
  };

  const activeConv =
    conversations.find((c) => c.id === activeConvId) || conversations[0];

  const handleSend = async (textToSend) => {
    const text = (textToSend || inputText).trim();
    if (!text) return;

    setInputText('');
    await ChatService.sendMessage(activeConv.id, text);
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
          title="Customer chat"
          subtitle={`Direct communication for active delivery · ${activeConv.recipientName}`}
          showBack
          onBack={() => {
            if (router.canGoBack && router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
          rightAction={
            <Pressable onPress={handleCall} hitSlop={10} style={styles.callIconBtn} accessibilityRole="button" accessibilityLabel="Call customer">
              <Icon name="phone" size={16} color={Palette.ink} />
            </Pressable>
          }
        />
      }>
      <View style={styles.container}>
        {/* Customer Header Bar */}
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
          <Badge label="In progress" variant="ongoing" size="sm" />
        </View>

        {/* Date Divider */}
        <View style={styles.dateDividerRow}>
          <Text style={styles.dateDividerText}>{activeConv.chatDate}</Text>
        </View>

        {/* Messages List */}
        <FlatList
          ref={flatListRef}
          data={activeConv.messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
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

        {/* Quick Reply Chips */}
        <View style={styles.quickRepliesRow}>
          {activeConv.quickReplies?.map((reply, idx) => (
            <Pressable
              key={idx}
              onPress={() => handleSend(reply)}
              style={styles.quickChip}>
              <Text style={styles.quickChipText}>{reply}</Text>
            </Pressable>
          ))}
        </View>

        {/* Chat Input */}
        <View style={styles.inputContainer}>
          <View style={styles.inputRow}>
            <TextInput
              placeholder="Type message to customer…"
              placeholderTextColor={Palette.slate400}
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
              ]}
              accessibilityRole="button"
              accessibilityLabel="Send message">
              <Icon name="send" size={16} color={inputText.trim() ? Palette.white : Palette.slate400} />
            </Pressable>
          </View>

          <Text style={styles.privacyReminder}>
            Delivery coordination only. Chats are logged for quality and safety.
          </Text>
        </View>
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  callIconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Palette.slate100,
    borderWidth: 1,
    borderColor: Palette.line,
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
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Palette.slate900,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Palette.white,
    fontWeight: '600',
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
    marginVertical: Spacing.md,
  },
  dateDividerText: {
    fontSize: 11,
    color: Palette.muted,
    backgroundColor: Palette.slate100,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
    fontWeight: '500',
  },
  messagesList: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: 10,
  },
  messageBubbleRow: {
    flexDirection: 'row',
    width: '100%',
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  messageRowThem: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
  },
  bubbleMe: {
    backgroundColor: Palette.slate900,
    borderBottomRightRadius: Radius.xs,
  },
  bubbleThem: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    borderBottomLeftRadius: Radius.xs,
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
    marginTop: 4,
    alignItems: 'flex-end',
  },
  timestamp: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  timestampMe: {
    color: Palette.slate400,
  },
  timestampThem: {
    color: Palette.muted,
  },
  quickRepliesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 6,
  },
  quickChip: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickChipText: {
    fontSize: 12,
    color: Palette.inkSecondary,
    fontWeight: '500',
  },
  inputContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: Spacing.lg,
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
    backgroundColor: Palette.slate50,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    color: Palette.ink,
    fontSize: 14,
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      },
    }),
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: Palette.slate200,
  },
  privacyReminder: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 6,
    fontSize: 11,
  },
});
