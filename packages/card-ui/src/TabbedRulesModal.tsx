import React, { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PALETTE } from './theme';

export interface RulesTabItem<T extends string = string> {
  id: T;
  label: string;
}

export interface TabbedRulesModalProps<T extends string = string> {
  visible: boolean;
  title: string;
  closeLabel: string;
  tabs: RulesTabItem<T>[];
  initialTab?: T;
  renderTab: (tabId: T) => React.ReactNode;
  onClose: () => void;
}

export function TabbedRulesModal<T extends string = string>({
  visible,
  title,
  closeLabel,
  tabs,
  initialTab,
  renderTab,
  onClose,
}: TabbedRulesModalProps<T>) {
  const [activeTab, setActiveTab] = useState<T>(initialTab ?? tabs[0].id);
  const bodyScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const handleSelectTab = (tabId: T) => {
    setActiveTab(tabId);
    bodyScrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.navBar}
            contentContainerStyle={styles.navBarContent}
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => handleSelectTab(tab.id)}
                  style={[styles.navPill, active && styles.navPillActive]}
                >
                  <Text
                    style={[styles.navPillText, active && styles.navPillTextActive]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView
            ref={bodyScrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {renderTab(activeTab)}
          </ScrollView>

          <Pressable onPress={onClose} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{closeLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 8, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '90%',
    backgroundColor: PALETTE.surfacePanel,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    color: PALETTE.goldSoft,
    fontSize: 20,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: PALETTE.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  navBar: {
    flexGrow: 0,
    marginBottom: 12,
  },
  navBarContent: {
    gap: 6,
    paddingVertical: 2,
  },
  navPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  navPillActive: {
    backgroundColor: PALETTE.gold,
    borderColor: PALETTE.goldSoft,
  },
  navPillText: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  navPillTextActive: {
    color: '#191204',
    fontWeight: '900',
  },
  body: {
    paddingBottom: 10,
  },
  primaryBtn: {
    marginTop: 12,
    backgroundColor: PALETTE.gold,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#191204',
    fontSize: 15,
    fontWeight: '800',
  },
});
