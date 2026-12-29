import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PALETTE, TabbedRulesModal } from '@card-games/ui';
import { SeepSettings } from '../game/types';
import { getSeepRulesContent, SeepRulesTabId } from '../i18n/rulesContent';

interface RulesModalProps {
  visible: boolean;
  settings: SeepSettings;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({
  visible,
  settings,
  onClose,
}) => {
  const content = getSeepRulesContent(settings.language, settings);

  return (
    <TabbedRulesModal<SeepRulesTabId>
      visible={visible}
      title={content.modalTitle}
      closeLabel={content.closeBtn}
      tabs={content.tabs}
      initialTab="basics"
      onClose={onClose}
      renderTab={(tabId) => {
        if (tabId === 'variations') {
          return (
            <View style={styles.stack}>
              <Text style={styles.introNote}>{content.variationsIntro}</Text>
              {content.variations.map((item, idx) => (
                <View key={idx} style={styles.variationCard}>
                  <View style={styles.variationHeader}>
                    <Text style={styles.variationTitle}>{item.title}</Text>
                    <View
                      style={[
                        styles.statusChip,
                        item.isEnabled === false && styles.statusChipMuted,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusChipText,
                          item.isEnabled === false &&
                            styles.statusChipTextMuted,
                        ]}
                      >
                        {item.currentValue}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.bulletLine}>{item.desc}</Text>
                </View>
              ))}
            </View>
          );
        }

        const blocks = content.blocks[tabId];
        return (
          <View style={styles.stack}>
            {blocks.map((block, idx) => (
              <View key={idx} style={styles.blockCard}>
                <Text style={styles.blockTitle}>{block.heading}</Text>
                {block.bullets.map((line, i) => (
                  <Text key={i} style={styles.bulletLine}>
                    • {line}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        );
      }}
    />
  );
};

const styles = StyleSheet.create({
  stack: {
    gap: 10,
  },
  introNote: {
    color: PALETTE.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  blockCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    gap: 6,
  },
  blockTitle: {
    color: PALETTE.textPrimary,
    fontSize: 14.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  bulletLine: {
    color: PALETTE.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  variationCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    padding: 11,
    gap: 5,
  },
  variationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  variationTitle: {
    color: PALETTE.textPrimary,
    fontSize: 13.5,
    fontWeight: '800',
    flex: 1,
  },
  statusChip: {
    backgroundColor: 'rgba(229, 185, 78, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(229, 185, 78, 0.45)',
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  statusChipMuted: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  statusChipText: {
    color: PALETTE.goldSoft,
    fontSize: 11,
    fontWeight: '800',
  },
  statusChipTextMuted: {
    color: PALETTE.textMuted,
  },
});
