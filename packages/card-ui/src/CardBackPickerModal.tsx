import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CardBackStyle, Language } from '@card-games/core';
import { CARD_STYLE_STRINGS } from './cardLabels';
import { ALL_CARD_BACK_STYLES, CardBack } from './PlayingCard';
import { PALETTE, useTableLayout } from './theme';

export interface CardBackPickerModalProps {
  visible: boolean;
  selected: CardBackStyle;
  language: Language;
  onSelect: (style: CardBackStyle) => void;
  onClose: () => void;
}

export const CardBackPickerModal: React.FC<CardBackPickerModalProps> = ({
  visible,
  selected,
  language,
  onSelect,
  onClose,
}) => {
  const t = CARD_STYLE_STRINGS[language];
  const layout = useTableLayout();

  const columns = layout.isLandscape || layout.isTablet ? 4 : 2;
  const maxWidth = layout.isLandscape || layout.isTablet ? 760 : 480;
  const availWidth = Math.min(layout.width, maxWidth) - 28;
  const tileWidth = Math.floor((availWidth - (columns - 1) * 12) / columns);
  const previewW = Math.max(66, Math.min(110, Math.round(tileWidth * 0.64)));
  const previewH = Math.round(previewW * 1.42);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.backBtn} hitSlop={8}>
            <Text style={styles.backBtnText}>←</Text>
          </Pressable>
          <Text style={styles.title}>{t.settingCardBack}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.gridWrap, { maxWidth }]}
        >
          <View style={styles.grid}>
            {ALL_CARD_BACK_STYLES.map((backKey) => {
              const active = selected === backKey;
              return (
                <Pressable
                  key={backKey}
                  onPress={() => onSelect(backKey)}
                  style={({ pressed }) => [
                    styles.tile,
                    { width: tileWidth },
                    active && styles.tileActive,
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  {active && (
                    <View style={styles.checkBadge}>
                      <Text style={styles.checkText}>✓</Text>
                    </View>
                  )}
                  <CardBack
                    width={previewW}
                    height={previewH}
                    backStyle={backKey}
                  />
                  <Text
                    style={[
                      styles.tileLabel,
                      active && styles.tileLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {t.cardBackLabels[backKey]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PALETTE.feltDeep,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.surfaceBorder,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: PALETTE.surfaceDark,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    color: PALETTE.goldSoft,
    fontSize: 20,
    fontWeight: '800',
  },
  title: {
    color: PALETTE.goldSoft,
    fontSize: 19,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 38,
  },
  gridWrap: {
    width: '100%',
    alignSelf: 'center',
    padding: 14,
    paddingBottom: 28,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'flex-start',
  },
  tile: {
    position: 'relative',
    backgroundColor: PALETTE.surfacePanel,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: PALETTE.surfaceBorder,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 9,
  },
  tileActive: {
    borderColor: PALETTE.gold,
    backgroundColor: '#103528',
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: PALETTE.gold,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  checkText: {
    color: '#191204',
    fontSize: 12,
    fontWeight: '900',
  },
  tileLabel: {
    color: PALETTE.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  tileLabelActive: {
    color: PALETTE.goldSoft,
    fontWeight: '800',
  },
});
