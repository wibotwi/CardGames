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
  ValueSortTrumpPlacement,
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
  DurakAnimationSpeed,
  DurakGameFormat,
  DurakSettings,
  PartnerStrategy,
} from '../game/types';
import { DURAK_TRANSLATIONS } from '../i18n/translations';

interface SettingsModalProps {
  visible: boolean;
  settings: DurakSettings;
  onUpdate: (patch: Partial<DurakSettings>) => void;
  inGame?: boolean;
  activeBotSeats?: BotSeat[];
  gameFormat?: DurakGameFormat;
  onClose: () => void;
}

type SettingsSubpage = 'main' | 'advanced';

const PREVIEW_CARD = createCard('hearts', 'K');
const DIFFICULTIES: AiDifficulty[] = ['easy', 'medium', 'hard'];
const PARTNER_STRATEGIES: PartnerStrategy[] = ['cautious', 'balanced', 'aggressive'];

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
    if (!visible) {
      setSubpage('main');
    }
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
    if (subpage !== 'main') {
      navigateTo('main');
    } else {
      handleClose();
    }
  };

  const t = DURAK_TRANSLATIONS[settings.language];
  const cardText = CARD_STYLE_STRINGS[settings.language];
  const animText = ANIMATION_SPEED_STRINGS[settings.language];
  const sortText = HAND_SORT_STRINGS[settings.language];
  const subText = SETTINGS_SUBMENU_STRINGS[settings.language];
  const clubsNaming: ClubsNaming = settings.clubsNaming ?? 'trefy';
  const animSpeed: DurakAnimationSpeed = settings.animationSpeed ?? 'normal';
  const handSortMode: HandSortMode = settings.handSortMode ?? 'suit';
  const valueSortTrumps: ValueSortTrumpPlacement =
    settings.valueSortTrumps ?? 'left';
  const effectiveFormat: DurakGameFormat = gameFormat ?? settings.gameFormat;
  const botSeats: BotSeat[] =
    activeBotSeats && activeBotSeats.length > 0 ? activeBotSeats : [1, 2, 3];

  const animationSpeeds: { key: DurakAnimationSpeed; label: string }[] = [
    { key: 'slow', label: animText.options.slow },
    { key: 'normal', label: animText.options.normal },
    { key: 'fast', label: animText.options.fast },
    { key: 'fastest', label: animText.options.fastest },
  ];
  const handSortOptions: { key: HandSortMode; label: string }[] = [
    { key: 'suit', label: sortText.options.suit },
    { key: 'value', label: sortText.options.value },
  ];
  const valueSortTrumpOptions: {
    key: ValueSortTrumpPlacement;
    label: string;
  }[] = [
    { key: 'left', label: sortText.trumpPlacementOptions.left },
    { key: 'mixed', label: sortText.trumpPlacementOptions.mixed },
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
    { key: 'ru', label: 'Русский' },
    { key: 'en', label: 'English' },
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
            <View style={styles.headerLeft}>
              {subpage !== 'main' && (
                <Pressable
                  onPress={() => navigateTo('main')}
                  style={styles.backBtn}
                  accessibilityLabel={settings.language === 'ru' ? 'Назад' : 'Back'}
                >
                  <Text style={styles.backBtnText}>←</Text>
                </Pressable>
              )}
              <Text style={styles.title} numberOfLines={1}>
                {subpage === 'advanced' ? subText.advanced : t.settingsTitle}
              </Text>
            </View>
            <Pressable onPress={handleClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {subpage === 'main' && (
              <>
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

                {/* Advanced submenu */}
                <Pressable
                  onPress={() => navigateTo('advanced')}
                  style={({ pressed }) => [styles.submenuRow, pressed && { opacity: 0.85 }]}
                >
                  <View style={styles.submenuIconBadge}>
                    <Text style={styles.submenuIconText}>⚙️</Text>
                  </View>
                  <View style={styles.pickerCopy}>
                    <Text style={styles.pickerValue}>{subText.advanced}</Text>
                    <Text style={styles.pickerSub} numberOfLines={1}>
                      {advancedSummary}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>

                {/* In-game only: per-bot AI difficulty rows (no common selector) */}
                {inGame && (
                  <>
                    <Text style={styles.sectionHeader}>{t.setupAiLevels}</Text>
                    <View style={styles.botList}>
                      {botSeats.map((seat) => {
                        const isPartner =
                          effectiveFormat === 'teams2v2' && seat === 2;
                        return (
                          <View key={seat} style={styles.botRow}>
                            <View style={styles.botNameCol}>
                              <Text
                                style={[
                                  styles.botName,
                                  isPartner && styles.botPartnerHint,
                                ]}
                                numberOfLines={2}
                              >
                                {isPartner
                                  ? formatPartnerName(
                                      t.seatNames[seat],
                                      settings.language
                                    )
                                  : t.seatNames[seat]}
                              </Text>
                              {effectiveFormat === 'teams2v2' && !isPartner && (
                                <Text style={styles.botRoleHint}>
                                  {t.opponentLabel}
                                </Text>
                              )}
                            </View>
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

                    {effectiveFormat === 'teams2v2' && (
                      <>
                        <Text style={styles.label}>
                          {t.setupPartnerStrategy}
                        </Text>
                        <View style={styles.segmented}>
                          {PARTNER_STRATEGIES.map((st) => {
                            const currentStrategy: PartnerStrategy =
                              settings.partnerStrategy ?? 'balanced';
                            const active = currentStrategy === st;
                            return (
                              <Pressable
                                key={st}
                                onPress={() =>
                                  onUpdate({ partnerStrategy: st })
                                }
                                style={[
                                  styles.segmentBtn,
                                  styles.segmentBtnCompact,
                                  active && styles.segmentBtnActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.segmentText,
                                    styles.segmentTextCompact,
                                    active && styles.segmentTextActive,
                                  ]}
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                >
                                  {t.partnerStrategyLabels[st]}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        <Text style={styles.helperText}>
                          {
                            t.partnerStrategyDescs[
                              settings.partnerStrategy ?? 'balanced'
                            ]
                          }
                        </Text>
                      </>
                    )}
                  </>
                )}

                <Text style={styles.label}>
                  {VIBRATION_STRINGS[settings.language].label}
                </Text>
                <View style={styles.segmented}>
                  {[
                    { key: true, label: VIBRATION_STRINGS[settings.language].on },
                    { key: false, label: VIBRATION_STRINGS[settings.language].off },
                  ].map((item) => {
                    const active = (settings.vibrationEnabled ?? true) === item.key;
                    return (
                      <Pressable
                        key={String(item.key)}
                        onPress={() => {
                          setHapticsEnabled(item.key);
                          if (item.key) triggerSelectionHaptic();
                          onUpdate({ vibrationEnabled: item.key });
                        }}
                        style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            active && styles.segmentTextActive,
                          ]}
                        >
                          {item.label}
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
              </>
            )}

            {subpage === 'advanced' && (
              <>
                <Text style={styles.label}>{sortText.label}</Text>
                <View style={styles.segmented}>
                  {handSortOptions.map((item) => {
                    const active = handSortMode === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ handSortMode: item.key })}
                        style={[
                          styles.segmentBtn,
                          active && styles.segmentBtnActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            active && styles.segmentTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {handSortMode === 'value' && (
                  <View style={styles.subSettingBox}>
                    <Text style={styles.subSettingLabel}>
                      {sortText.trumpPlacementLabel}
                    </Text>
                    <View style={styles.segmented}>
                      {valueSortTrumpOptions.map((item) => {
                        const active = valueSortTrumps === item.key;
                        return (
                          <Pressable
                            key={item.key}
                            onPress={() =>
                              onUpdate({ valueSortTrumps: item.key })
                            }
                            style={[
                              styles.segmentBtn,
                              active && styles.segmentBtnActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.segmentText,
                                active && styles.segmentTextActive,
                              ]}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                            >
                              {item.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <Text style={styles.helperText}>
                      {sortText.trumpPlacementHint[valueSortTrumps]}
                    </Text>
                  </View>
                )}

                {settings.language === 'ru' && (
                  <>
                    <Text style={styles.label}>{CLUBS_NAMING_STRINGS.label}</Text>
                    <View style={styles.segmented}>
                      {clubsNamingOptions.map((item) => {
                        const active = clubsNaming === item.key;
                        return (
                          <Pressable
                            key={item.key}
                            onPress={() => onUpdate({ clubsNaming: item.key })}
                            style={[
                              styles.segmentBtn,
                              active && styles.segmentBtnActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.segmentText,
                                active && styles.segmentTextActive,
                              ]}
                            >
                              {item.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <Text style={styles.label}>{animText.label}</Text>
                <View style={styles.segmented}>
                  {animationSpeeds.map((sp) => {
                    const active = animSpeed === sp.key;
                    return (
                      <Pressable
                        key={sp.key}
                        onPress={() => onUpdate({ animationSpeed: sp.key })}
                        style={[
                          styles.segmentBtn,
                          styles.segmentBtnCompact,
                          active && styles.segmentBtnActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            styles.segmentTextCompact,
                            active && styles.segmentTextActive,
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {sp.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.helperText}>{animText.hint}</Text>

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
              </>
            )}
          </ScrollView>

          {subpage === 'main' ? (
            <Pressable onPress={handleClose} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{t.close}</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => navigateTo('main')} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>
                {settings.language === 'ru' ? '← Назад' : '← Back'}
              </Text>
            </Pressable>
          )}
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
    gap: 8,
    marginBottom: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(229, 185, 78, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(229, 185, 78, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    color: PALETTE.goldSoft,
    fontSize: 16,
    fontWeight: '800',
  },
  title: {
    flex: 1,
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
  submenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  submenuIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(229, 185, 78, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(229, 185, 78, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submenuIconText: {
    fontSize: 18,
  },
  botList: {
    gap: 8,
    marginBottom: 4,
  },
  botRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  botNameCol: {
    width: 112,
  },
  botName: {
    color: PALETTE.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  botRoleHint: {
    color: PALETTE.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  botPartnerHint: {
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
    fontSize: 11.5,
    fontWeight: '700',
  },
  miniTextActive: {
    color: '#191204',
    fontWeight: '900',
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
  subSettingBox: {
    marginTop: 8,
    marginLeft: 8,
    paddingLeft: 12,
    paddingVertical: 8,
    paddingRight: 8,
    borderLeftWidth: 2,
    borderLeftColor: 'rgba(229, 185, 78, 0.45)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 10,
  },
  subSettingLabel: {
    color: PALETTE.goldSoft,
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 6,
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
  segmentBtnCompact: {
    paddingHorizontal: 3,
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
  segmentTextCompact: {
    fontSize: 11,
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
