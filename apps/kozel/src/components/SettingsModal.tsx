import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  AnimationSpeed,
  ClubsNaming,
  formatPartnerName,
  HandSortMode,
  ValueSortTrumpPlacement,
} from '@card-games/core';
import { createCard } from '../game/rules';
import {
  AiDifficulty,
  AiSeat,
  AiSpeed,
  EggsRule,
  Even30Rule,
  FourQueensRule,
  GameSettings,
  Language,
  ScoringMode,
  ShutoutRule,
  TopTrumpMode,
} from '../game/types';
import { TRANSLATIONS } from '../i18n/translations';
import { PALETTE } from '../theme/layout';
import {
  ANIMATION_SPEED_STRINGS,
  CLUBS_NAMING_STRINGS,
  CardBackPickerModal,
  CardFacePickerModal,
  HAND_SORT_STRINGS,
  SETTINGS_SUBMENU_STRINGS,
  setHapticsEnabled,
  triggerSelectionHaptic,
  VIBRATION_STRINGS,
} from '@card-games/ui';
import { CardBack, PlayingCard } from './PlayingCard';

interface SettingsModalProps {
  visible: boolean;
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onNewMatch?: () => void;
  showNewMatchButton?: boolean;
  inGame?: boolean;
  onClose: () => void;
}

type SettingsSubpage = 'main' | 'rules' | 'advanced';

const PREVIEW_CARD = createCard('hearts', 'K');
const AI_SEATS: AiSeat[] = [2, 1, 3];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  onUpdate,
  onNewMatch,
  showNewMatchButton = true,
  inGame = false,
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

  const t = TRANSLATIONS[settings.language];
  const animText = ANIMATION_SPEED_STRINGS[settings.language];
  const sortText = HAND_SORT_STRINGS[settings.language];
  const subText = SETTINGS_SUBMENU_STRINGS[settings.language];
  const clubsNaming: ClubsNaming = settings.clubsNaming ?? 'trefy';
  const animSpeed: AnimationSpeed = settings.animationSpeed ?? 'normal';
  const handSortMode: HandSortMode = settings.handSortMode ?? 'suit';
  const valueSortTrumps: ValueSortTrumpPlacement =
    settings.valueSortTrumps ?? 'left';

  const animationSpeeds: { key: AnimationSpeed; label: string }[] = [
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
  const difficulties: AiDifficulty[] = ['easy', 'medium', 'hard'];
  const speeds: { key: AiSpeed; label: string }[] = [
    { key: 'relaxed', label: t.speedRelaxed },
    { key: 'normal', label: t.speedNormal },
    { key: 'fast', label: t.speedFast },
  ];
  const languages: { key: Language; label: string }[] = [
    { key: 'ru', label: 'Русский' },
    { key: 'en', label: 'English' },
  ];
  const scoringModes: { key: ScoringMode; label: string }[] = [
    { key: 'penalty', label: t.settingScoringPenalty },
    { key: 'win', label: t.settingScoringWin },
  ];
  const shutoutRules: { key: ShutoutRule; label: string }[] = [
    { key: 'sixPoints', label: t.settingShutoutSix },
    { key: 'dryKozel', label: t.settingShutoutDryKozel },
    { key: 'clearOpponentScore', label: t.settingShutoutClearScore },
  ];
  const eggsRules: { key: EggsRule; label: string }[] = [
    { key: 'titleOnly', label: t.settingEggsTitleOnly },
    { key: 'carryPlus2', label: t.settingEggsCarryPlus2 },
  ];
  const fourQueensOptions: { key: FourQueensRule; label: string }[] = [
    { key: 'off', label: t.settingFourQueensOff },
    { key: 'autoReshuffle', label: t.settingFourQueensReshuffle },
    { key: 'orderGame', label: t.settingFourQueensOrder },
  ];
  const topTrumps: { key: TopTrumpMode; label: string }[] = [
    { key: 'seven', label: t.settingTopTrumpSeven },
    { key: 'six', label: t.settingTopTrumpSix },
  ];
  const even30Options: { key: Even30Rule; label: string }[] = [
    { key: 'penalty4', label: t.settingEven30Penalty4 },
    { key: 'penalty2', label: t.settingEven30Penalty2 },
  ];

  const headerTitle =
    subpage === 'rules'
      ? subText.gameRules
      : subpage === 'advanced'
        ? subText.advanced
        : t.settingsTitle;

  const scoringSummary =
    settings.scoringMode === 'penalty'
      ? t.settingScoringPenalty
      : t.settingScoringWin;
  const shutoutSummary =
    shutoutRules.find((r) => r.key === settings.shutoutRule)?.label ??
    t.settingShutoutSix;
  const topTrumpSummary =
    settings.topTrumpMode === 'six'
      ? t.settingTopTrumpSix
      : t.settingTopTrumpSeven;
  const advancedSummary =
    settings.language === 'ru'
      ? `${sortText.options[handSortMode]} · ${topTrumpSummary} · ${CLUBS_NAMING_STRINGS.options[clubsNaming]} · ${animText.options[animSpeed]}`
      : `${sortText.options[handSortMode]} · ${topTrumpSummary} · ${animText.options[animSpeed]}`;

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
                {headerTitle}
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
                {/* Section 1: Card Appearance */}
                <Text style={styles.sectionHeader}>{t.settingsSectionAppearance}</Text>

                <Pressable
                  onPress={() => setFacePickerOpen(true)}
                  style={({ pressed }) => [
                    styles.pickerRow,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <PlayingCard
                    card={PREVIEW_CARD}
                    trumpSuit="clubs"
                    topTrumpMode={settings.topTrumpMode}
                    language={settings.language}
                    faceStyle={settings.cardFaceStyle}
                    width={42}
                    height={60}
                    hideTrumpBadges
                  />
                  <View style={styles.pickerCopy}>
                    <Text style={styles.pickerTitle}>{t.settingCardFace}</Text>
                    <Text style={styles.pickerValue}>
                      {t.cardFaceLabels[settings.cardFaceStyle]}
                    </Text>
                    <Text style={styles.pickerSub} numberOfLines={1}>
                      {t.cardFaceDescs[settings.cardFaceStyle]}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>

                <Pressable
                  onPress={() => setBackPickerOpen(true)}
                  style={({ pressed }) => [
                    styles.pickerRow,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <CardBack
                    width={42}
                    height={60}
                    backStyle={settings.cardBackStyle}
                  />
                  <View style={styles.pickerCopy}>
                    <Text style={styles.pickerTitle}>{t.settingCardBack}</Text>
                    <Text style={styles.pickerValue}>
                      {t.cardBackLabels[settings.cardBackStyle]}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>

                {/* Submenus: Game Rules & Advanced */}
                <Text style={styles.sectionHeader}>{t.settingsSectionRules}</Text>

                <Pressable
                  onPress={() => navigateTo('rules')}
                  style={({ pressed }) => [
                    styles.submenuRow,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={styles.submenuIconBadge}>
                    <Text style={styles.submenuIconText}>📜</Text>
                  </View>
                  <View style={styles.pickerCopy}>
                    <Text style={styles.pickerValue}>{subText.gameRules}</Text>
                    <Text style={styles.pickerSub} numberOfLines={1}>
                      {scoringSummary} · {shutoutSummary}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>

                <Pressable
                  onPress={() => navigateTo('advanced')}
                  style={({ pressed }) => [
                    styles.submenuRow,
                    pressed && { opacity: 0.85 },
                  ]}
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
                    <Text style={styles.sectionHeader}>{t.settingAiDifficulty}</Text>
                    <View style={styles.perBotCard}>
                      {AI_SEATS.map((seat) => (
                        <View key={seat} style={styles.perBotRow}>
                          <Text style={styles.perBotName} numberOfLines={1}>
                            {seat === 2
                              ? formatPartnerName(t.seatNames[seat], settings.language)
                              : t.seatNames[seat]}
                          </Text>
                          <View style={styles.perBotSeg}>
                            {difficulties.map((diff) => {
                              const active = settings.aiSeatDifficulties[seat] === diff;
                              return (
                                <Pressable
                                  key={diff}
                                  onPress={() =>
                                    onUpdate({
                                      aiSeatDifficulties: {
                                        ...settings.aiSeatDifficulties,
                                        [seat]: diff,
                                      },
                                    })
                                  }
                                  style={[
                                    styles.perBotBtn,
                                    active && styles.perBotBtnActive,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.perBotBtnText,
                                      active && styles.perBotBtnTextActive,
                                    ]}
                                  >
                                    {t.aiDifficultyLabels[diff]}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ))}
                    </View>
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
                  {languages.map((item) => {
                    const active = settings.language === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ language: item.key })}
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
              </>
            )}

            {subpage === 'rules' && (
              <>
                <Text style={styles.label}>{t.settingScoringMode}</Text>
                <View style={styles.segmented}>
                  {scoringModes.map((item) => {
                    const active = settings.scoringMode === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ scoringMode: item.key })}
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

                <Text style={styles.label}>{t.settingShutoutRule}</Text>
                <View style={styles.segmented}>
                  {shutoutRules.map((item) => {
                    const active = settings.shutoutRule === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ shutoutRule: item.key })}
                        style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            styles.segmentTextSmall,
                            active && styles.segmentTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.helperText}>{t.settingShutoutDryKozelNote}</Text>

                <Text style={styles.label}>{t.settingEggsRule}</Text>
                <View style={styles.segmented}>
                  {eggsRules.map((item) => {
                    const active = settings.eggsRule === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ eggsRule: item.key })}
                        style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            styles.segmentTextSmall,
                            active && styles.segmentTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>{t.settingFourQueens}</Text>
                <View style={styles.segmented}>
                  {fourQueensOptions.map((item) => {
                    const active = settings.fourQueensRule === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ fourQueensRule: item.key })}
                        style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            styles.segmentTextSmall,
                            active && styles.segmentTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.helperText}>{t.settingFourQueensNote}</Text>

                <Text style={styles.label}>{t.settingEven30}</Text>
                <View style={styles.segmented}>
                  {even30Options.map((item) => {
                    const active = settings.even30Rule === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ even30Rule: item.key })}
                        style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            styles.segmentTextSmall,
                            active && styles.segmentTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.toggleRow}>
                  <View style={styles.toggleCopy}>
                    <Text style={styles.toggleTitle}>{t.settingRedealUnder13}</Text>
                    <Text style={styles.toggleDesc}>
                      {t.settingRedealUnder13Desc}
                    </Text>
                  </View>
                  <Switch
                    value={settings.redealUnder13Points}
                    onValueChange={(value) =>
                      onUpdate({ redealUnder13Points: value })
                    }
                    trackColor={{ false: '#234237', true: PALETTE.gold }}
                    thumbColor={PALETTE.cardPaper}
                  />
                </View>

                <View style={styles.toggleRow}>
                  <View style={styles.toggleCopy}>
                    <Text style={styles.toggleTitle}>{t.settingAllowBlindThree}</Text>
                    <Text style={styles.toggleDesc}>
                      {t.settingAllowBlindThreeDesc}
                    </Text>
                  </View>
                  <Switch
                    value={settings.allowBlindThree}
                    onValueChange={(value) => onUpdate({ allowBlindThree: value })}
                    trackColor={{ false: '#234237', true: PALETTE.gold }}
                    thumbColor={PALETTE.cardPaper}
                  />
                </View>

                <View style={styles.toggleRow}>
                  <View style={styles.toggleCopy}>
                    <Text style={styles.toggleTitle}>
                      {t.settingAllowFourTableCards}
                    </Text>
                    <Text style={styles.toggleDesc}>
                      {t.settingAllowFourTableCardsDesc}
                    </Text>
                  </View>
                  <Switch
                    value={settings.allowFourTableCards}
                    onValueChange={(value) =>
                      onUpdate({ allowFourTableCards: value })
                    }
                    trackColor={{ false: '#234237', true: PALETTE.gold }}
                    thumbColor={PALETTE.cardPaper}
                  />
                </View>

                <View style={styles.toggleRow}>
                  <View style={styles.toggleCopy}>
                    <Text style={styles.toggleTitle}>{t.settingSingleTrumpSwap}</Text>
                    <Text style={styles.toggleDesc}>
                      {t.settingSingleTrumpSwapDesc}
                    </Text>
                  </View>
                  <Switch
                    value={settings.allowSingleTrumpSwap}
                    onValueChange={(value) =>
                      onUpdate({ allowSingleTrumpSwap: value })
                    }
                    trackColor={{ false: '#234237', true: PALETTE.gold }}
                    thumbColor={PALETTE.cardPaper}
                  />
                </View>

                <View style={styles.toggleRow}>
                  <View style={styles.toggleCopy}>
                    <Text style={styles.toggleTitle}>{t.settingQueenCatch}</Text>
                    <Text style={styles.toggleDesc}>
                      {t.settingQueenCatchDesc(settings.topTrumpMode)}
                    </Text>
                  </View>
                  <Switch
                    value={settings.catchQueenOfClubsRule}
                    onValueChange={(value) =>
                      onUpdate({ catchQueenOfClubsRule: value })
                    }
                    trackColor={{ false: '#234237', true: PALETTE.gold }}
                    thumbColor={PALETTE.cardPaper}
                  />
                </View>
              </>
            )}

            {subpage === 'advanced' && (
              <>
                <Text style={styles.label}>{t.settingTopTrump}</Text>
                <View style={styles.segmented}>
                  {topTrumps.map((item) => {
                    const active = settings.topTrumpMode === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ topTrumpMode: item.key })}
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
                <Text style={styles.helperText}>{t.settingTopTrumpNote}</Text>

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

                <View style={styles.toggleRow}>
                  <View style={styles.toggleCopy}>
                    <Text style={styles.toggleTitle}>
                      {t.settingShowPreliminaryScore}
                    </Text>
                    <Text style={styles.toggleDesc}>
                      {t.settingShowPreliminaryScoreDesc}
                    </Text>
                  </View>
                  <Switch
                    value={settings.showPreliminaryRoundPoints}
                    onValueChange={(value) =>
                      onUpdate({ showPreliminaryRoundPoints: value })
                    }
                    trackColor={{ false: '#234237', true: PALETTE.gold }}
                    thumbColor={PALETTE.cardPaper}
                  />
                </View>

                <Text style={styles.label}>{animText.label}</Text>
                <View style={styles.segmented}>
                  {animationSpeeds.map((item) => {
                    const active = animSpeed === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ animationSpeed: item.key })}
                        style={[
                          styles.segmentBtn,
                          { paddingHorizontal: 3 },
                          active && styles.segmentBtnActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            styles.segmentTextSmall,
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
                <Text style={styles.helperText}>{animText.hint}</Text>

                <Text style={styles.label}>{t.settingAiSpeed}</Text>
                <View style={styles.segmented}>
                  {speeds.map((item) => {
                    const active = settings.aiSpeed === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => onUpdate({ aiSpeed: item.key })}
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
              </>
            )}
          </ScrollView>

          <View style={styles.footer}>
            {subpage === 'main' ? (
              <>
                {showNewMatchButton && onNewMatch && (
                  <Pressable
                    onPress={() => {
                      onNewMatch();
                      handleClose();
                    }}
                    style={styles.dangerBtn}
                  >
                    <Text style={styles.dangerBtnText}>{t.newMatch}</Text>
                  </Pressable>
                )}
                <Pressable onPress={handleClose} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>{t.close}</Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                onPress={() => navigateTo('main')}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>
                  {settings.language === 'ru' ? '← Назад' : '← Back'}
                </Text>
              </Pressable>
            )}
          </View>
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
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 14,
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
  sectionHeader: {
    color: PALETTE.gold,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 12,
    marginBottom: 6,
  },
  label: {
    color: PALETTE.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 6,
  },
  helperText: {
    color: PALETTE.textMuted,
    fontSize: 11.5,
    marginTop: -6,
    marginBottom: 8,
    lineHeight: 15,
  },
  previewGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  previewTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 6,
  },
  previewTileActive: {
    borderColor: PALETTE.gold,
    backgroundColor: 'rgba(229, 185, 78, 0.14)',
  },
  previewLabel: {
    color: PALETTE.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  previewLabelActive: {
    color: PALETTE.goldSoft,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    borderRadius: 12,
    padding: 4,
    gap: 4,
    marginBottom: 10,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: PALETTE.gold,
  },
  segmentText: {
    color: PALETTE.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  segmentTextSmall: {
    fontSize: 11.5,
  },
  segmentTextActive: {
    color: '#191204',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: PALETTE.surfaceBorder,
  },
  toggleCopy: {
    flex: 1,
  },
  toggleTitle: {
    color: PALETTE.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  toggleDesc: {
    color: PALETTE.textMuted,
    fontSize: 11.5,
    marginTop: 3,
    lineHeight: 16,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  dangerBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: PALETTE.danger,
    backgroundColor: 'rgba(224, 72, 72, 0.14)',
  },
  dangerBtnText: {
    color: '#FF9E9E',
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: PALETTE.gold,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#191204',
    fontSize: 14,
    fontWeight: '800',
  },
  perBotCard: {
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    padding: 8,
    gap: 6,
    marginBottom: 10,
  },
  perBotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  perBotName: {
    color: PALETTE.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
    width: 112,
  },
  perBotSeg: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 8,
    padding: 2,
    gap: 3,
  },
  perBotBtn: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 6,
    alignItems: 'center',
  },
  perBotBtnActive: {
    backgroundColor: PALETTE.gold,
  },
  perBotBtnText: {
    color: PALETTE.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  perBotBtnTextActive: {
    color: '#191204',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderWidth: 1,
    borderColor: PALETTE.surfaceBorder,
    borderRadius: 14,
    padding: 10,
    marginBottom: 8,
  },
  pickerCopy: {
    flex: 1,
  },
  pickerTitle: {
    color: PALETTE.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  pickerValue: {
    color: PALETTE.goldSoft,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 1,
  },
  pickerSub: {
    color: PALETTE.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  chevron: {
    color: PALETTE.gold,
    fontSize: 26,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  subSettingBox: {
    marginTop: 8,
    marginLeft: 8,
    paddingLeft: 12,
    paddingVertical: 8,
    paddingRight: 8,
    borderLeftWidth: 2,
    borderLeftColor: 'rgba(229, 185, 78, 0.45)',
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
    borderRadius: 10,
  },
  subSettingLabel: {
    color: PALETTE.goldSoft,
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 6,
  },
});
