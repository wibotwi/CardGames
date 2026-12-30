import React, { useEffect, useRef, useState } from 'react';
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
  ClubsNaming,
  createCard,
  formatPartnerName,
  HandSortMode,
  Language,
} from '@card-games/core';
import {
  ANIMATION_SPEED_STRINGS,
  CARD_STYLE_STRINGS,
  CLUBS_NAMING_STRINGS,
  CardBack,
  CardBackPickerModal,
  CardFacePickerModal,
  HAND_SORT_STRINGS,
  PALETTE,
  PlayingCard,
  SETTINGS_SUBMENU_STRINGS,
  setHapticsEnabled,
  triggerSelectionHaptic,
  VIBRATION_STRINGS,
} from '@card-games/ui';
import {
  BotSeat,
  SeepAnimationSpeed,
  SeepGameFormat,
  SeepSettings,
} from '../game/types';
import { SEEP_TRANSLATIONS } from '../i18n/translations';

interface SettingsModalProps {
  visible: boolean;
  settings: SeepSettings;
  onUpdate: (patch: Partial<SeepSettings>) => void;
  inGame?: boolean;
  activeBotSeats?: BotSeat[];
  gameFormat?: SeepGameFormat;
  onClose: () => void;
}

type SettingsSubpage = 'main' | 'advanced';

const PREVIEW_CARD = createCard('spades', 'K');
const DIFFICULTIES: AiDifficulty[] = ['easy', 'medium', 'hard'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  onUpdate,
  inGame = false,
  activeBotSeats,
  gameFormat,
  onClose,
}) => {
  const [subpage, setSubpage] = useState<SettingsSubpage>('main');
  const [facePickerOpen, setFacePickerOpen] = useState(false);
  const [backPickerOpen, setBackPickerOpen] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!visible) setSubpage('main');
  }, [visible]);

  const navigateTo = (next: SettingsSubpage) => {
    setSubpage(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const handleClose = () => {
    setSubpage('main');
    onClose();
  };

  const handleRequestClose = () => {
    if (subpage !== 'main') navigateTo('main');
    else handleClose();
  };

  const t = SEEP_TRANSLATIONS[settings.language];
  const cardText = CARD_STYLE_STRINGS[settings.language];
  const animText = ANIMATION_SPEED_STRINGS[settings.language];
  const sortText = HAND_SORT_STRINGS[settings.language];
  const subText = SETTINGS_SUBMENU_STRINGS[settings.language];
  const clubsNaming: ClubsNaming = settings.clubsNaming ?? 'trefy';
  const animSpeed: SeepAnimationSpeed = settings.animationSpeed ?? 'normal';
  const handSortMode: HandSortMode = settings.handSortMode ?? 'value';
  const effectiveFormat: SeepGameFormat = gameFormat ?? settings.gameFormat;
  const botSeats: BotSeat[] =
    activeBotSeats && activeBotSeats.length > 0 ? activeBotSeats : [1, 2, 3];

  const animationSpeeds: { key: SeepAnimationSpeed; label: string }[] = [
    { key: 'slow', label: animText.options.slow },
    { key: 'normal', label: animText.options.normal },
    { key: 'fast', label: animText.options.fast },
    { key: 'fastest', label: animText.options.fastest },
  ];
  const handSortOptions: { key: HandSortMode; label: string }[] = [
    { key: 'value', label: sortText.options.value },
    { key: 'suit', label: sortText.options.suit },
  ];
  const clubsNamingOptions: { key: ClubsNaming; label: string }[] = [
    { key: 'trefy', label: CLUBS_NAMING_STRINGS.options.trefy },
    { key: 'kresti', label: CLUBS_NAMING_STRINGS.options.kresti },
  ];
  const speeds: { key: AiSpeed; label: string }[] = [
    { key: 'relaxed', label: t.speedRelaxed },
    { key: 'normal', label: t.speedNormal },
    { key: 'fast', label: t.speedFast },
  ];
  const languages: { key: Language; label: string }[] = [
    { key: 'en', label: 'English' },
    { key: 'ru', label: 'Русский' },
  ];

  const aiSpeedSummary =
    speeds.find((sp) => sp.key === settings.aiSpeed)?.label ?? t.speedNormal;
  const advancedSummary =
    settings.language === 'ru'
      ? `${sortText.options[handSortMode]} · ${CLUBS_NAMING_STRINGS.options[clubsNaming]} · ${animText.options[animSpeed]} · ${aiSpeedSummary}`
      : `${sortText.options[handSortMode]} · ${animText.options[animSpeed]} · ${aiSpeedSummary}`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleRequestClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            {subpage === 'advanced' ? (
              <Pressable
                onPress={() => navigateTo('main')}
                style={styles.backBtn}
              >
                <Text style={styles.backBtnText}>{t.settingsBack}</Text>
              </Pressable>
            ) : (
              <Text style={styles.title}>{t.settingsTitle}</Text>
            )}
            {subpage === 'advanced' && (
              <Text style={styles.subTitle}>{t.settingsAdvanced}</Text>
            )}
            <Pressable onPress={handleClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {subpage === 'main' ? (
              <>
                {/* Language */}
                <Text style={styles.label}>{t.settingsLanguage}</Text>
                <View style={styles.segmented}>
                  {languages.map((item) => {
                    const active = settings.language === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ language: item.key })}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Vibration */}
                <Text style={styles.label}>
                  {VIBRATION_STRINGS[settings.language].label}
                </Text>
                <View style={styles.segmented}>
                  {[
                    { key: true, label: VIBRATION_STRINGS[settings.language].on },
                    { key: false, label: VIBRATION_STRINGS[settings.language].off },
                  ].map((opt) => {
                    const active = (settings.vibrationEnabled ?? true) === opt.key;
                    return (
                      <Pressable
                        key={String(opt.key)}
                        onPress={() => {
                          setHapticsEnabled(opt.key);
                          if (opt.key) triggerSelectionHaptic();
                          onUpdate({ vibrationEnabled: opt.key });
                        }}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Tap for Each Bot Move */}
                <Text style={styles.label}>{t.settingsTapToAdvance}</Text>
                <View style={styles.segmented}>
                  {[
                    { key: true, label: t.settingsOn },
                    { key: false, label: t.settingsOff },
                  ].map((opt) => {
                    const active =
                      (settings.tapToAdvanceAi ?? true) === opt.key;
                    return (
                      <Pressable
                        key={String(opt.key)}
                        onPress={() => onUpdate({ tapToAdvanceAi: opt.key })}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.hint}>{t.settingsTapToAdvanceDesc}</Text>

                {/* Turn Direction (2v2) */}
                <Text style={styles.label}>{t.setupTurnDirection}</Text>
                <View style={styles.segmented}>
                  {(
                    [
                      { key: 'counterClockwise', label: t.turnDirectionCCW },
                      { key: 'clockwise', label: t.turnDirectionCW },
                    ] as const
                  ).map((opt) => {
                    const active =
                      (settings.turnDirection ?? 'counterClockwise') ===
                      opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => onUpdate({ turnDirection: opt.key })}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Hand Point Hints Toggle */}
                <Text style={styles.label}>{t.settingsFloorHints}</Text>
                <View style={styles.segmented}>
                  {[
                    { key: true, label: t.settingsOn },
                    { key: false, label: t.settingsOff },
                  ].map((opt) => {
                    const active = settings.showFloorHints === opt.key;
                    return (
                      <Pressable
                        key={String(opt.key)}
                        onPress={() => onUpdate({ showFloorHints: opt.key })}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.hint}>{t.settingsFloorHintsDesc}</Text>

                {/* Card Face & Back Pickers */}
                <Text style={styles.label}>{cardText.settingCardFace}</Text>
                <Pressable
                  onPress={() => setFacePickerOpen(true)}
                  style={styles.pickerRow}
                >
                  <PlayingCard
                    card={PREVIEW_CARD}
                    width={42}
                    height={60}
                    faceStyle={settings.cardFaceStyle}
                    language={settings.language}
                  />
                  <View style={styles.pickerMeta}>
                    <Text style={styles.pickerTitle}>
                      {cardText.cardFaceLabels[settings.cardFaceStyle]}
                    </Text>
                    <Text style={styles.pickerSub} numberOfLines={2}>
                      {cardText.cardFaceDescs[settings.cardFaceStyle]}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>

                <Text style={styles.label}>{cardText.settingCardBack}</Text>
                <Pressable
                  onPress={() => setBackPickerOpen(true)}
                  style={styles.pickerRow}
                >
                  <CardBack
                    width={42}
                    height={60}
                    backStyle={settings.cardBackStyle}
                  />
                  <View style={styles.pickerMeta}>
                    <Text style={styles.pickerTitle}>
                      {cardText.cardBackLabels[settings.cardBackStyle]}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>

                {/* In-game bot difficulty switcher */}
                {inGame && (
                  <>
                    <Text style={styles.label}>{t.settingsInGameAi}</Text>
                    <View style={styles.botList}>
                      {botSeats.map((seat) => {
                        const isPartner =
                          effectiveFormat === 'teams2v2' && seat === 2;
                        return (
                          <View key={seat} style={styles.botRow}>
                            <Text
                              style={[
                                styles.botName,
                                isPartner && styles.botPartner,
                              ]}
                              numberOfLines={1}
                            >
                              {isPartner
                                ? formatPartnerName(
                                    t.seatNames[seat],
                                    settings.language
                                  )
                                : t.seatNames[seat]}
                            </Text>
                            <View style={styles.botSeg}>
                              {DIFFICULTIES.map((d) => {
                                const active =
                                  settings.aiSeatDifficulties[seat] === d;
                                return (
                                  <Pressable
                                    key={d}
                                    onPress={() =>
                                      onUpdate({
                                        aiSeatDifficulties: {
                                          ...settings.aiSeatDifficulties,
                                          [seat]: d,
                                        },
                                      })
                                    }
                                    style={[
                                      styles.miniBtn,
                                      active && styles.miniBtnActive,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.miniText,
                                        active && styles.miniTextActive,
                                      ]}
                                    >
                                      {t.aiDifficultyLabels[d]}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </>
                )}

                {/* Advanced submenu link */}
                <Pressable
                  onPress={() => navigateTo('advanced')}
                  style={[styles.pickerRow, { marginTop: 14 }]}
                >
                  <View style={styles.pickerMeta}>
                    <Text style={styles.pickerTitle}>{subText.advanced}</Text>
                    <Text style={styles.pickerSub} numberOfLines={2}>
                      {advancedSummary}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.label}>{sortText.label}</Text>
                <View style={styles.segmented}>
                  {handSortOptions.map((opt) => {
                    const active = handSortMode === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => onUpdate({ handSortMode: opt.key })}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {settings.language === 'ru' && (
                  <>
                    <Text style={styles.label}>{CLUBS_NAMING_STRINGS.label}</Text>
                    <View style={styles.segmented}>
                      {clubsNamingOptions.map((opt) => {
                        const active = clubsNaming === opt.key;
                        return (
                          <Pressable
                            key={opt.key}
                            onPress={() => onUpdate({ clubsNaming: opt.key })}
                            style={[
                              styles.segBtn,
                              active && styles.segBtnActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.segText,
                                active && styles.segTextActive,
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <Text style={styles.label}>{animText.label}</Text>
                <View style={styles.segmented}>
                  {animationSpeeds.map((opt) => {
                    const active = animSpeed === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => onUpdate({ animationSpeed: opt.key })}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.hint}>{animText.hint}</Text>

                <Text style={styles.label}>{t.settingsAiSpeed}</Text>
                <View style={styles.segmented}>
                  {speeds.map((opt) => {
                    const active = settings.aiSpeed === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => onUpdate({ aiSpeed: opt.key })}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segText,
                            active && styles.segTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </ScrollView>

          <Pressable onPress={handleClose} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{t.close}</Text>
          </Pressable>
        </View>
      </View>

      <CardFacePickerModal
        visible={facePickerOpen}
        selected={settings.cardFaceStyle}
        language={settings.language}
        onSelect={(style) => {
          onUpdate({ cardFaceStyle: style });
          setFacePickerOpen(false);
        }}
        onClose={() => setFacePickerOpen(false)}
      />

      <CardBackPickerModal
        visible={backPickerOpen}
        selected={settings.cardBackStyle}
        language={settings.language}
        onSelect={(style) => {
          onUpdate({ cardBackStyle: style });
          setBackPickerOpen(false);
        }}
        onClose={() => setBackPickerOpen(false)}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 8, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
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
    marginBottom: 8,
  },
  title: {
    color: PALETTE.goldSoft,
    fontSize: 20,
    fontWeight: '800',
  },
  subTitle: {
    color: PALETTE.goldSoft,
    fontSize: 16,
    fontWeight: '800',
  },
  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  backBtnText: {
    color: PALETTE.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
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
  body: {
    paddingBottom: 6,
  },
  label: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  hint: {
    color: PALETTE.textMuted,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 15,
  },
  segmented: {
    flexDirection: 'row',
    gap: 6,
  },
  segBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: PALETTE.gold,
    borderColor: PALETTE.gold,
  },
  segText: {
    color: PALETTE.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  segTextActive: {
    color: '#191204',
    fontWeight: '900',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 14,
    padding: 10,
  },
  pickerMeta: {
    flex: 1,
    gap: 2,
  },
  pickerTitle: {
    color: PALETTE.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  pickerSub: {
    color: PALETTE.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
  },
  chevron: {
    color: PALETTE.goldSoft,
    fontSize: 22,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  botList: {
    gap: 7,
  },
  botRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  botName: {
    width: 110,
    color: PALETTE.textPrimary,
    fontSize: 12.5,
    fontWeight: '800',
  },
  botPartner: {
    color: '#69E09C',
  },
  botSeg: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
  },
  miniBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
  },
  miniBtnActive: {
    backgroundColor: PALETTE.gold,
  },
  miniText: {
    color: PALETTE.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  miniTextActive: {
    color: '#191204',
    fontWeight: '900',
  },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: PALETTE.gold,
    borderRadius: 13,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#191204',
    fontSize: 15,
    fontWeight: '900',
  },
});
