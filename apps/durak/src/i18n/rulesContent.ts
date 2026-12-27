import { Language } from '@card-games/core';
import { DurakSettings } from '../game/types';

export type DurakRulesTabId =
  | 'basics'
  | 'play'
  | 'transfer'
  | 'endgame'
  | 'variations';

export interface DurakRulesContent {
  modalTitle: string;
  closeBtn: string;
  tabs: { id: DurakRulesTabId; label: string }[];
  blocks: Record<
    Exclude<DurakRulesTabId, 'variations'>,
    { heading: string; bullets: string[] }[]
  >;
  variationsIntro: string;
  variations: {
    title: string;
    currentValue: string;
    isEnabled?: boolean;
    desc: string;
  }[];
}

export function getDurakRulesContent(
  lang: Language,
  settings: DurakSettings
): DurakRulesContent {
  if (lang === 'ru') {
    return {
      modalTitle: 'Правила «Дурака»',
      closeBtn: 'Закрыть',
      tabs: [
        { id: 'basics', label: 'Основы' },
        { id: 'play', label: 'Ход игры' },
        { id: 'transfer', label: 'Переводной' },
        { id: 'endgame', label: 'Конец игры' },
        { id: 'variations', label: 'Вариации' },
      ],
      blocks: {
        basics: [
          {
            heading: 'Цель и раздача',
            bullets: [
              'Задача — как можно быстрее избавиться от всех своих карт. Последний игрок с картами на руках объявляется «Дураком».',
              'Каждому игроку сдаётся по 6 карт. Нижняя карта колоды открывается рубашкой вниз — её масть становится козырной на всю партию.',
              'Первым ходит игрок с младшим козырем на руках (в следующих партиях серии — игрок, сидящий перед прошлым проигравшим).',
            ],
          },
          {
            heading: 'Как бить карты',
            bullets: [
              'Обычную карту можно побить старшей картой той же масти или любым козырем.',
              'Козырь можно побить только более старшим козырем.',
              'Старшинство: 2 < 3 < … < 6 < 7 < 8 < 9 < 10 < В < Д < К < Т.',
            ],
          },
        ],
        play: [
          {
            heading: 'Атака и подкидывание',
            bullets: [
              'Атакующий кладёт любую карту. Защищающийся обязан побить её или нажать «Взять».',
              'После атаки можно подкидывать карты того же номинала, что уже лежат на столе (как атакующие, так и отбитые).',
              'За один кон нельзя подкинуть больше карт, чем было на руках у защищающегося в начале кона, и не больше 6 (или 5 до первого «Бито»).',
            ],
          },
          {
            heading: '«Бито» или «Взять»',
            bullets: [
              'Если защищающийся отбил все карты и никто больше не подкидывает («Бито»), карты уходят в отбой, а ход переходит к защищавшемуся.',
              'Если защищающийся нажал «Взять», соперники ещё могут подкинуть карты совпадающего достоинства (в пределах лимита), после чего защищающийся забирает весь стол и пропускает следующий ход.',
              'Добор карт до 6 идёт строго по очереди: сначала атакующий, затем остальные по часовой стрелке, последним — защищающийся.',
            ],
          },
        ],
        transfer: [
          {
            heading: 'Правило перевода («Переводной дурак»)',
            bullets: [
              'Если режим «Переводной» включён и защищающийся ещё не отбил ни одной карты на столе, он может положить карту того же номинала и перевести атаку на следующего игрока по часовой стрелке.',
              'Перевести можно только если у следующего игрока хватает карт на руках, чтобы отбить все атакующие карты вместе с переведённой (и не превышен лимит кона).',
              'Переводить можно по кругу несколько раз подряд, пока у следующего игрока есть карты и совпадающий номинал.',
            ],
          },
        ],
        endgame: [
          {
            heading: 'Выход из игры и Ничья',
            bullets: [
              'Когда колода пуста (последней берётся открытая козырная карта), игрок без карт сразу выходит из игры.',
              'Последний оставшийся с картами игрок становится «Дураком».',
              'Если последние два игрока одновременно избавились от последних карт в одном кону — объявляется Ничья.',
            ],
          },
        ],
      },
      variationsIntro:
        'Все настройки модификаций доступны в разделе «Настройки» и при старте новой игры:',
      variations: [
        {
          title: 'Режим игры (Подкидной / Переводной)',
          currentValue:
            settings.mode === 'perevodnoy' ? 'Переводной' : 'Подкидной',
          desc: 'В «Переводном» защищающийся может перевести небитую атаку картой того же номинала на следующего игрока.',
        },
        {
          title: 'Размер колоды (24 / 36 / 52)',
          currentValue: `${settings.deckSize} карт`,
          desc: '36 карт (6–Т) — классика; 52 карты (2–Т) — долгие партии; 24 карты (9–Т) — быстрый блиц.',
        },
        {
          title: 'Число игроков (2 / 3 / 4)',
          currentValue: `${settings.playerCount} игрока`,
          desc: 'Играйте 1 на 1 против одного бота или за столом на 3–4 игроков с индивидуальной сложностью каждого соперника.',
        },
        {
          title: 'Первый отбой — до 5 карт',
          currentValue: settings.firstBoutLimitFive ? 'Вкл' : 'Выкл',
          isEnabled: settings.firstBoutLimitFive,
          desc: 'Классическое правило: до первого успешного «Бито» максимум 5 карт атаки; далее — до 6 карт.',
        },
        {
          title: 'Кто подкидывает (3–4 игрока)',
          currentValue:
            settings.throwInScope === 'neighbors' ? 'Соседи' : 'Все игроки',
          desc: '«Соседи» — подкидывают только соседи защищающегося (классика); «Все» — подкидывать может любой активный игрок.',
        },
      ],
    };
  }

  return {
    modalTitle: 'Durak Rules',
    closeBtn: 'Close',
    tabs: [
      { id: 'basics', label: 'Basics' },
      { id: 'play', label: 'Gameplay' },
      { id: 'transfer', label: 'Transfer' },
      { id: 'endgame', label: 'Endgame' },
      { id: 'variations', label: 'Variations' },
    ],
    blocks: {
      basics: [
        {
          heading: 'Goal & Deal',
          bullets: [
            'Shed all your cards before everyone else. The last player left holding cards is the “Durak” (Fool).',
            'Each player is dealt 6 cards. The bottom card of the deck is turned face-up sideways — its suit is Trump for the whole match.',
            'Whoever holds the lowest trump card attacks first (in subsequent games, the player before the previous Durak leads).',
          ],
        },
        {
          heading: 'Beating Cards',
          bullets: [
            'A non-trump card is beaten by a higher card of the same suit or any trump card.',
            'A trump card can only be beaten by a higher trump card.',
            'Rank order: 2 < 3 < … < 6 < 7 < 8 < 9 < 10 < J < Q < K < A.',
          ],
        },
      ],
      play: [
        {
          heading: 'Attacking & Throwing In',
          bullets: [
            'The attacker leads any card. The defender must beat it or tap “Take”.',
            'Once cards are on the table, attackers may throw in extra cards matching any rank currently on the table (attack or defense).',
            'A bout can never exceed the defender’s starting hand size or 6 cards (5 before the first discard when enabled).',
          ],
        },
        {
          heading: 'Discard (“Бито”) vs Take',
          bullets: [
            'If all attacks are beaten and attackers pass, the cards are discarded and the defender becomes the next attacker.',
            'If the defender taps “Take”, attackers may still throw in matching cards up to the bout limit; the defender picks up all table cards and skips attacking.',
            'Players draw back up to 6 in official order: primary attacker first, other attackers clockwise, defender last.',
          ],
        },
      ],
      transfer: [
        {
          heading: 'Transferable Durak (Переводной)',
          bullets: [
            'When Transfer mode is enabled and NO attack card on the table has been covered yet, the defender may play a card of the exact same rank to pass the entire attack clockwise to the next player.',
            'Transfers are allowed only if the next player holds at least as many cards as the new attack count (and within the bout limit).',
          ],
        },
      ],
      endgame: [
        {
          heading: 'Going Out & Draws',
          bullets: [
            'Once the draw deck is empty (the face-up trump card is drawn last), any player who empties their hand leaves the game safely.',
            'The last remaining player with cards loses as the Durak.',
            'If the final two players empty their hands on the same bout, the game ends in a Draw.',
          ],
        },
      ],
    },
    variationsIntro:
      'Configure all variations below in Settings or when starting a New Game:',
    variations: [
      {
        title: 'Game Mode (Podkidnoy / Perevodnoy)',
        currentValue:
          settings.mode === 'perevodnoy' ? 'Transfer' : 'Throw-in',
        desc: 'Transfer mode lets the defender redirect an uncovered attack clockwise with a matching-rank card.',
      },
      {
        title: 'Deck Size (24 / 36 / 52)',
        currentValue: `${settings.deckSize} cards`,
        desc: '36 cards (6–A) is classic Russian Durak; 52 cards (2–A) gives longer matches; 24 cards (9–A) is fast blitz.',
      },
      {
        title: 'Player Count (2 / 3 / 4)',
        currentValue: `${settings.playerCount} players`,
        desc: 'Play 1v1 or 3–4 player tables with individual Easy / Medium / Hard AI difficulty per opponent.',
      },
      {
        title: 'First Discard 5-Card Limit',
        currentValue: settings.firstBoutLimitFive ? 'On' : 'Off',
        isEnabled: settings.firstBoutLimitFive,
        desc: 'Classic rule capping bouts at 5 attack cards until the first successful discard, then raising the cap to 6.',
      },
      {
        title: 'Throw-in Scope (3–4 Players)',
        currentValue:
          settings.throwInScope === 'neighbors' ? 'Neighbors' : 'All Players',
        desc: 'Neighbors restricts throw-ins to players sitting next to the defender; All lets any active attacker throw in.',
      },
    ],
  };
}
