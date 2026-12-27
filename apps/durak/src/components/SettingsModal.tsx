import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AiDifficulty,
  AiSpeed,
  createCard,
  Language,
} from '@card-games/core';
import {
  CARD_STYLE_STRINGS,
  CardBack,
  CardBackPickerModal,
  CardFacePickerModal,
  PALETTE,
  PlayingCard,
} from '@card-games/ui';
import {
  DurakDeckSize,
  DurakGameFormat,
  DurakMode,
  DurakSettings,
  ThrowInScope,
} from '../game/types';
import { DURAK_TRANSLATIONS } from '../i18n/translations';

interface SettingsModalProps {
  visible: boolean;
  settings: DurakSettings;
  onUpdate: (patch: Partial<DurakSettings>) => void;
  onClose: () => void;
}

const PREVIEW_CARD = createCard('hearts', 'K');

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  onUpdate,
  onClose,
}) => {
  const [facePickerOpen, setFacePickerOpen] = useState(false);
  const [backPickerOpen, setBackPickerOpen] = useState(false);

  const t = DURAK_TRANSLATIONS[settings.language];
  const cardText = CARD_STYLE_STRINGS[settings.language];

  const formats: DurakGameFormat[] = ['freeForAll', 'teams2v2'];
  const modes: DurakMode[] = ['podkidnoy', 'perevodnoy'];
  const decks: DurakDeckSize[] = [24, 36, 52];
  const scopes: { key: ThrowInScope; label: string }[] = [
    { key: 'neighbors', label: t.settingThrowInNeighbors },
    { key: 'all', label: t.settingThrowInAll },
  ];
  const difficulties: AiDifficulty[] = ['easy', 'medium', 'hard'];
  const speeds: { key: AiSpeed; label: string }[] = [
    { key: 'fast', label: t.speedFast },
    { key: 'normal', label: t.speedNormal },
    { key: 'relaxed', label: t.speedRelaxed },
  ];
  const languages: { key: Language; label: string }[] = [
    { key: 'ru', label: 'Русский' },
    { key: 'en', label: 'English' },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t.settingsTitle}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Appearance */}
            <Text style={styles.sectionHeader}>{t.settingsSectionAppearance}</Text>

            <Pressable
              onPress={() => setFacePickerOpen(true)}
              style={({ pressed }) => [styles.pickerRow, pressed && { opacity: 0.85 }]}
            >
              <PlayingCard
                card={PREVIEW_CARD}
                language={settings.language}
                faceStyle={settings.cardFaceStyle}
                width={42}
                height={60}
                hideTrumpBadges
              />
              <View style={styles.pickerCopy}>
                <Text style={styles.pickerTitle}>{cardText.settingCardFace}</Text>
                <Text style={styles.pickerValue}>
                  {cardText.cardFaceLabels[settings.cardFaceStyle]}
                </Text>
                <Text style={styles.pickerSub} numberOfLines={1}>
                  {cardText.cardFaceDescs[settings.cardFaceStyle]}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <Pressable
              onPress={() => setBackPickerOpen(true)}
              style={({ pressed }) => [styles.pickerRow, pressed && { opacity: 0.85 }]}
            >
              <CardBack width={42} height={60} backStyle={settings.cardBackStyle} />
              <View style={styles.pickerCopy}>
                <Text style={styles.pickerTitle}>{cardText.settingCardBack}</Text>
                <Text style={styles.pickerValue}>
                  {cardText.cardBackLabels[settings.cardBackStyle]}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            {/* Rules */}
            <Text style={styles.sectionHeader}>{t.settingsSectionRules}</Text>

            <Text style={styles.label}>{t.settingFormat}</Text>
            <View style={styles.segmented}>
              {formats.map((fmt) => {
                const active = settings.gameFormat === fmt;
                return (
                  <Pressable
                    key={fmt}
                    onPress={() => onUpdate({ gameFormat: fmt })}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text
                      style={[styles.segmentText, active && styles.segmentTextActive]}
                      numberOfLines={1}
                    >
                      {t.formatLabels[fmt]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>{t.settingMode}</Text>
            <View style={styles.segmented}>
              {modes.map((m) => {
                const active = settings.mode === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => onUpdate({ mode: m })}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {t.modeLabels[m]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>{t.settingFirstBoutLimit}</Text>
            <View style={styles.segmented}>
              {[
                { key: true, label: t.fiveCardsLabel },
                { key: false, label: t.sixCardsLabel },
              ].map((opt) => {
                const active = settings.firstBoutLimitFive === opt.key;
                return (
                  <Pressable
                    key={String(opt.key)}
                    onPress={() => onUpdate({ firstBoutLimitFive: opt.key })}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.helperText}>{t.settingFirstBoutLimitDesc}</Text>

            <Text style={styles.label}>{t.settingDeckSize}</Text>
            <View style={styles.segmented}>
              {decks.map((d) => {
                const active = settings.deckSize === d;
                return (
                  <Pressable
                    key={d}
                    onPress={() => onUpdate({ deckSize: d })}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {t.cardsCount(d)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.helperText}>{t.settingNewGameNote}</Text>

            <Text style={styles.label}>{t.settingThrowInScope}</Text>
            <View style={styles.segmented}>
              {scopes.map((sc) => {
                const active = settings.throwInScope === sc.key;
                return (
                  <Pressable
                    key={sc.key}
                    onPress={() => onUpdate({ throwInScope: sc.key })}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {sc.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* AI & Language */}
            <Text style={styles.sectionHeader}>{t.settingsSectionGameplay}</Text>

            <Text style={styles.label}>{t.settingAiDifficulty}</Text>
            <View style={styles.segmented}>
              {difficulties.map((diff) => {
                const active = settings.aiDifficulty === diff;
                return (
                  <Pressable
                    key={diff}
                    onPress={() =>
                      onUpdate({
                        aiDifficulty: diff,
                        aiSeatDifficulties: { 1: diff, 2: diff, 3: diff, 4: diff },
                      })
                    }
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {t.aiDifficultyLabels[diff]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>{t.settingAiSpeed}</Text>
            <View style={styles.segmented}>
              {speeds.map((sp) => {
                const active = settings.aiSpeed === sp.key;
                return (
                  <Pressable
                    key={sp.key}
                    onPress={() => onUpdate({ aiSpeed: sp.key })}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {sp.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>{t.settingLanguage}</Text>
            <View style={styles.segmented}>
              {languages.map((lang) => {
                const active = settings.language === lang.key;
                return (
                  <Pressable
                    key={lang.key}
                    onPress={() => onUpdate({ language: lang.key })}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {lang.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <Pressable onPress={onClose} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{t.close}</Text>
          </Pressable>
        </View>
      </View>

      <CardFacePickerModal
        visible={facePickerOpen}
        selected={settings.cardFaceStyle}
        language={settings.language}
        onSelect={(style) => onUpdate({ cardFaceStyle: style })}
        onClose={() => setFacePickerOpen(false)}
      />

      <CardBackPickerModal
        visible={backPickerOpen}
        selected={settings.cardBackStyle}
        language={settings.language}
        onSelect={(style) => onUpdate({ cardBackStyle: style })}
        onClose={() => setBackPickerOpen(false)}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 8, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: PALETTE.surfacePanel,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    padding: 18,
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
  scrollBody: {
    paddingBottom: 6,
  },
  sectionHeader: {
    color: PALETTE.goldSoft,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 14,
    marginBottom: 6,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    padding: 10,
    marginBottom: 8,
  },
  pickerCopy: {
    flex: 1,
  },
  pickerTitle: {
    color: PALETTE.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  pickerValue: {
    color: PALETTE.textPrimary,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 1,
  },
  pickerSub: {
    color: PALETTE.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  chevron: {
    color: PALETTE.goldSoft,
    fontSize: 24,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  label: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  helperText: {
    color: PALETTE.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  segmented: {
    flexDirection: 'row',
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: PALETTE.gold,
    borderColor: PALETTE.gold,
  },
  segmentText: {
    color: PALETTE.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#191204',
    fontWeight: '900',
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
