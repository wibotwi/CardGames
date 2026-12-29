import { Language } from '@card-games/core';
import { RulesTabItem } from '@card-games/ui';
import { SeepSettings } from '../game/types';

export type SeepRulesTabId = 'basics' | 'houses' | 'scoring' | 'variations';

export interface SeepRuleBlock {
  heading: string;
  bullets: string[];
}

export interface SeepVariationItem {
  title: string;
  currentValue: string;
  isEnabled?: boolean;
  desc: string;
}

export interface SeepRulesContent {
  modalTitle: string;
  closeBtn: string;
  tabs: RulesTabItem<SeepRulesTabId>[];
  blocks: Record<Exclude<SeepRulesTabId, 'variations'>, SeepRuleBlock[]>;
  variationsIntro: string;
  variations: SeepVariationItem[];
}

export function getSeepRulesContent(
  lang: Language,
  settings: SeepSettings
): SeepRulesContent {
  if (lang === 'ru') {
    return {
      modalTitle: 'Правила Сип (Seep)',
      closeBtn: 'Понятно',
      tabs: [
        { id: 'basics', label: 'Основы' },
        { id: 'houses', label: 'Дома (Гхар)' },
        { id: 'scoring', label: 'Очки и Сип' },
        { id: 'variations', label: 'Настройки' },
      ],
      blocks: {
        basics: [
          {
            heading: 'Колода и номиналы карт',
            bullets: [
              'Используется стандартная колода из 52 карт без джокеров.',
              'Номиналы для взятия: Туз = 1, 2–10 = по цифре, Валет = 11, Дама = 12, Король = 13.',
              'Классический формат — 2 на 2 (партнёры сидят напротив). Также доступен режим 1 на 1 (два круга по 12 карт).',
              'Ходы идут против часовой стрелки: игрок справа от сдающего делает заявку первым.',
            ],
          },
          {
            heading: 'Раздача и заявка',
            bullets: [
              'Первый игрок получает 4 карты, ещё 4 карты кладутся на стол рубашкой вверх.',
              'Игрок объявляет заявку от 9 до Короля (13) по карте на руке. Если карт от 9 и выше нет — колода пересдаётся.',
              'После заявки 4 карты стола открываются. Первый ход обязан соответствовать заявке: построить дом этого номинала, забрать картой этого номинала или сбросить карту заявки.',
              'После первого хода раздаются оставшиеся карты (11 у заявлявшего, по 12 у остальных).',
            ],
          },
          {
            heading: 'Взятие карт (обязательное)',
            bullets: [
              'Сыгранная карта забирает все свободные карты, наборы карт (дающие в сумме её номинал) и дом того же номинала.',
              'Нельзя сбросить карту на стол, если она может забрать хотя бы одну карту, набор или дом.',
              'Если наборы пересекаются (например, на столе 2, 3, 5, 6, а вы играете Валета 11), выберите один из максимальных вариантов (2+3+6 или 5+6).',
              'Все карты на столе и внутри домов открыты — нажмите на любой дом, чтобы посмотреть его состав.',
            ],
          },
        ],
        houses: [
          {
            heading: 'Постройка дома (Гхар)',
            bullets: [
              'Дом можно построить только номиналом 9, 10, Валет (11), Дама (12) или Король (13).',
              'Для постройки объедините карту с руки со свободными картами стола в сумму от 9 до 13. На руке обязательно должна остаться карта этого же номинала!',
              'Владелец дома обязан держать в руке карту номинала дома, пока дом не будет забран или сломан.',
              'На столе не может быть двух домов одного номинала и свободной карты того же номинала — они автоматически сливаются в укреплённый дом.',
            ],
          },
          {
            heading: 'Укрепление дома (Пакка)',
            bullets: [
              'Обычный дом («кача») содержит один набор номинала и может быть сломан. Укреплённый («пакка») содержит два или более наборов и нерушим.',
              'Укрепить дом можно: добавив карту того же номинала, добавив карту + свободные карты на эту сумму, или сломав другой дом до этого номинала.',
              'Вы можете укреплять дом напарника, даже не имея карты этого номинала на руке. Чтобы укрепить дом соперника, нужно держать на руке карту его номинала (вы станете вторым владельцем).',
            ],
          },
          {
            heading: 'Ломка (повышение) дома',
            bullets: [
              'Обычный (неукреплённый) дом чужого игрока (соперника или напарника) можно повысить до 10–13, добавив карту с руки (без свободных карт стола).',
              'Нельзя ломать собственный дом и нельзя ломать укреплённый дом (Пакка).',
              'При повышении дома на руке должна остаться карта нового номинала (если только не происходит слияние с домом напарника).',
            ],
          },
        ],
        scoring: [
          {
            heading: 'Очковые карты (всего 100 очков)',
            bullets: [
              'Все 13 карт Пик ♠︎ приносят очки по своему номиналу (Т♠︎ = 1, 2♠︎ = 2 ... К♠︎ = 13) — всего 91 очко.',
              'Три остальных Туза (♣︎, ♥︎, ♦︎) — по 1 очку каждый (3 очка).',
              'Десятка Бубен (10♦︎) — 6 очков.',
              'Все остальные 35 карт стоят 0 очков. В конце сдачи оставшиеся свободные карты стола забирает команда, сделавшая последнюю взятку.',
            ],
          },
          {
            heading: 'Сип (Зачистка стола)',
            bullets: [
              'Если одним взятием вы полностью очищаете стол от всех карт и домов — это Сип (Seep)!',
              'Обычный Сип даёт +50 бонусных очков. Сип на самом первом ходе заявки даёт +25 очков (или +50 в настройках).',
              'Зачистка стола самой последней картой сдачи (48-й ход) бонусных очков не приносит.',
            ],
          },
          {
            heading: 'Победа в Баази и правило «меньше 9»',
            bullets: [
              'После каждой сдачи разница очков команд суммируется в общий отрыв Баази.',
              'Команда, набравшая отрыв 100+ очков (или 50+ в быстром режиме), выигрывает Баази!',
              'Правило <9: если в любой сдаче команда взяла меньше 9 карточных очков (бонусы Сип не учитываются!), она мгновенно проигрывает Баази независимо от прежнего счёта.',
            ],
          },
        ],
      },
      variationsIntro: 'Текущие параметры правил для этой партии:',
      variations: [
        {
          title: 'Формат игры',
          currentValue:
            settings.gameFormat === 'teams2v2' ? '2×2 (пары)' : '1×1 (дуэль)',
          isEnabled: true,
          desc: 'Классическая командная игра 2 на 2 (48 карт на руках за раз) или дуэль 1 на 1 в два круга по 12 карт.',
        },
        {
          title: 'Направление ходов',
          currentValue:
            (settings.turnDirection ?? 'counterClockwise') === 'clockwise'
              ? '↻ По часовой'
              : '↺ Против часовой',
          isEnabled: true,
          desc: 'В Индии традиционно играют против часовой стрелки, но в настройках можно переключить на привычный ход по часовой.',
        },
        {
          title: 'Цель Баази',
          currentValue: `${settings.baaziTarget} очк.`,
          isEnabled: true,
          desc: 'Отрыв по сумме сдач для победы в Баази: 100 очков (классика) или 50 очков (быстрая партия).',
        },
        {
          title: 'Лимит домов на столе',
          currentValue:
            settings.maxHouses === 'two' ? 'Макс. 2 дома' : 'Без лимита',
          isEnabled: settings.maxHouses === 'two',
          desc: 'Популярная вариация, ограничивающая количество одновременных домов на столе до двух.',
        },
        {
          title: 'Сип на первом ходе',
          currentValue: `+${settings.firstPlaySeepPoints} очк.`,
          isEnabled: true,
          desc: 'В классических правилах зачистка стартовых 4 карт на ходе заявки приносит +25 очков вместо +50.',
        },
      ],
    };
  }

  return {
    modalTitle: 'How to Play Seep',
    closeBtn: 'Got It',
    tabs: [
      { id: 'basics', label: 'Basics' },
      { id: 'houses', label: 'Houses' },
      { id: 'scoring', label: 'Scoring & Seep' },
      { id: 'variations', label: 'Variations' },
    ],
    blocks: {
      basics: [
        {
          heading: 'Deck & Capture Values',
          bullets: [
            'Played with a standard 52-card deck (no jokers).',
            'Capture values: Ace = 1, 2–10 = face value, Jack = 11, Queen = 12, King = 13.',
            'Classic mode is 2v2 Partnership (partners sit opposite each other). 1v1 Duel is also supported (two 12-card halves per deal).',
            'Play moves counter-clockwise starting with the player to the dealer’s right.',
          ],
        },
        {
          heading: 'The Deal & Opening Bid',
          bullets: [
            'The bidder receives 4 cards first, and 4 cards are placed face down on the floor.',
            'The bidder announces a bid from 9 to King (13) matching a card in hand. (Auto-redealt if no card ≥ 9.)',
            'The 4 floor cards are revealed. The opening move must match the bid value: build a house of that value, capture with that value, or throw a card of that value.',
            'After the opening play, the remaining 44 cards are dealt (bidder gets 8 more for 11 left; others get 12 each).',
          ],
        },
        {
          heading: 'Mandatory Capturing',
          bullets: [
            'Playing a card captures every loose card, disjoint loose-card sum, and house equal to its value.',
            'You cannot throw a card loose if it matches any card, sum, or house on the floor.',
            'If loose sets overlap (e.g., floor has 2, 3, 5, 6 and you play J=11), you pick one maximal partition (2+3+6 or 5+6).',
            'All floor cards and houses are open information — tap any house on the table to inspect every card inside.',
          ],
        },
      ],
      houses: [
        {
          heading: 'Building a House (Ghar)',
          bullets: [
            'Houses have capture values 9, 10, Jack (11), Queen (12), or King (13) and can only be captured as a single unit.',
            'Combine a card from your hand with loose floor cards summing to 9–13. You MUST keep a card of that house value in your hand!',
            'House owners must hold a matching card until the house is captured or broken. This guarantees every house is collected before the deal ends.',
            'Only one house per value can exist on the floor; any matching loose cards are automatically absorbed, cementing the house.',
          ],
        },
        {
          heading: 'Cementing a House (Pukka)',
          bullets: [
            'An ordinary (Open) house holds one group of its value and can be broken. A cemented (Pukka) house holds 2+ groups and can NEVER be broken.',
            'Cement an existing house by adding a matching card from hand, a card + loose cards summing to its value, or raising another house into its value.',
            'You may cement your partner’s house without holding a matching card. Cementing an opponent’s house requires holding a matching card (making you co-owner).',
          ],
        },
        {
          heading: 'Breaking (Raising) a House',
          bullets: [
            'An ordinary (uncemented) house belonging to another player can be raised to a higher value (10–13) by adding a single card from your hand.',
            'You cannot break your own house, cannot break a Pukka (cemented) house, and cannot use loose floor cards to break a house.',
            'You must hold a card of the new higher value in hand (unless merging into your partner’s existing house of that value).',
          ],
        },
      ],
      scoring: [
        {
          heading: 'Card Points (100 Total)',
          bullets: [
            'All 13 Spades ♠︎ score their capture value (A♠︎ = 1, 2♠︎ = 2 ... K♠︎ = 13) — 91 points total.',
            'The other three Aces (♣︎, ♥︎, ♦︎) score 1 point each — 3 points total.',
            'The Ten of Diamonds (10♦︎) scores 6 points.',
            'All other 35 cards are worth 0 points. At deal end, leftover loose floor cards go to the team that made the last capture.',
          ],
        },
        {
          heading: 'Scoring a Seep (Sweep)',
          bullets: [
            'Clearing every single card and house off the floor in one capture scores a Seep bonus!',
            'Standard Seep: +50 bonus points. Opening-turn Seep on the bid play: +25 points (configurable to +50).',
            'Clearing the floor on the very last play of a deal (48th card) awards 0 bonus points.',
          ],
        },
        {
          heading: 'Winning a Baazi & The Under-9 Rule',
          bullets: [
            'Deal margins accumulate from deal to deal into a running Baazi lead.',
            'The first side to reach a lead of 100+ points (or 50+ in Quick Baazi) wins the Baazi!',
            'Under-9 Instant Loss: if a side captures fewer than 9 card points in any deal (Seep bonuses do NOT count!), they lose the Baazi on the spot!',
          ],
        },
      ],
    },
    variationsIntro: 'Active rule configuration for this match:',
    variations: [
      {
        title: 'Game Format',
        currentValue:
          settings.gameFormat === 'teams2v2' ? '2v2 Partnership' : '1v1 Duel',
        isEnabled: true,
        desc: 'Play classic 4-player partnerships or head-to-head 1v1 across two 12-card halves.',
      },
      {
        title: 'Turn Direction',
        currentValue:
          (settings.turnDirection ?? 'counterClockwise') === 'clockwise'
            ? '↻ Clockwise'
            : '↺ Counter-clockwise',
        isEnabled: true,
        desc: 'Traditional Indian Seep is played counter-clockwise, and can be switched to clockwise in Setup or Options.',
      },
      {
        title: 'Baazi Target Lead',
        currentValue: `${settings.baaziTarget} pts`,
        isEnabled: true,
        desc: 'Cumulative lead needed to win a Baazi: 100 points (classic) or 50 points (quick match).',
      },
      {
        title: 'Max Houses on Floor',
        currentValue:
          settings.maxHouses === 'two' ? 'Max 2 Houses' : 'Unlimited',
        isEnabled: settings.maxHouses === 'two',
        desc: 'Popular house rule restricting the floor to at most two simultaneous houses.',
      },
      {
        title: 'Opening Play Seep',
        currentValue: `+${settings.firstPlaySeepPoints} pts`,
        isEnabled: true,
        desc: 'Classic Northern Indian rules award +25 points (instead of +50) when sweeping the opening 4 floor cards.',
      },
    ],
  };
}
