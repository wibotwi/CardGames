import { Language } from '@card-games/core';
import { DurakSettings } from '../game/types';

export type DurakRulesTabId =
  | 'basics'
  | 'play'
  | 'transfer'
  | 'teams'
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
        { id: 'teams', label: '2 на 2' },
        { id: 'variations', label: 'Вариации' },
      ],
      blocks: {
        basics: [
          {
            heading: 'Цель и раздача',
            bullets: [
              'Задача — как можно быстрее избавиться от всех своих карт. Последний игрок с картами на руках объявляется «Дураком».',
              'Каждому сдаётся по 6 карт (до 5 игроков в одиночной игре, или 4 игрока в режиме «2 на 2»). Нижняя карта колоды открывается боком — её масть становится козырной.',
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
              'За один кон нельзя подкинуть больше карт, чем было на руках у защищающегося в начале кона, и не больше 6 (или 5 до первого «Бито», если выбрано для партии).',
            ],
          },
          {
            heading: '«Бито», «Взять» и выход',
            bullets: [
              'Если защищающийся отбил все карты и никто больше не подкидывает («Бито»), карты уходят в отбой, а ход переходит к защищавшемуся.',
              'Если защищающийся нажал «Взять», соперники могут подкинуть ещё совпадающие карты в пределах лимита, после чего он забирает весь стол и пропускает ход.',
              'Добор карт до 6: сначала атакующий, затем остальные по часовой стрелке, последним — защищающийся.',
              'Когда колода пуста, игрок без карт выходит из игры. Если последние игроки вышли в одном кону — объявляется Ничья.',
            ],
          },
        ],
        transfer: [
          {
            heading: 'Переводной дурак',
            bullets: [
              'Доступен как в одиночном режиме (2–5 игроков), так и в командной игре «2 на 2»!',
              'На первом кону (первом ходу партии) перевод запрещён.',
              'Если защищающийся ещё не отбил ни одной карты на столе, он может положить карту того же номинала и перевести всю атаку по часовой стрелке на следующего соперника.',
              'Перевести можно только если у следующего защищающегося хватает карт, чтобы отбить все атакующие карты вместе с переведённой (и не превышен лимит кона).',
            ],
          },
        ],
        teams: [
          {
            heading: 'Командная игра «2 на 2» (Пары)',
            bullets: [
              'Вы и ваш Напарник сидите друг напротив друга против пары соперников слева и справа.',
              'Подкидывать против защищающегося может только команда соперников — напарник никогда не подкидывает против своего.',
              'В «Переводном 2 на 2» перевод всегда идёт на следующего активного соперника по часовой стрелке (на своего напарника перевод не делается).',
              'Побеждает пара, оба игрока которой первыми избавились от всех карт (если оба последних игрока разных пар вышли в одном кону — Ничья).',
            ],
          },
        ],
      },
      variationsIntro:
        'Все модификации выбираются при создании «Новой игры» (последние параметры сохраняются автоматически):',
      variations: [
        {
          title: 'Формат игры (Одиночная / 2 на 2)',
          currentValue:
            settings.gameFormat === 'teams2v2'
              ? '2 на 2'
              : `Каждый за себя (${settings.playerCount})`,
          desc: 'Одиночная игра позволяет выбрать от 2 до 5 игроков; «2 на 2» — командная игра пара на пару.',
        },
        {
          title: 'Режим («Подкидной» / «Переводной»)',
          currentValue:
            settings.mode === 'perevodnoy' ? 'Переводной' : 'Подкидной',
          desc: '«Переводной» работает и в одиночном режиме (2–5 игроков), и в парах «2 на 2».',
        },
        {
          title: 'Карт до первого «Бито» (5 или 6)',
          currentValue: settings.firstBoutLimitFive ? '5 карт' : '6 карт',
          desc: 'Настраиваемый лимит атакующих карт до первого успешного отбоя — классические 5 или сразу 6 карт.',
        },
        {
          title: 'Размер колоды (24 / 36 / 52)',
          currentValue: `${settings.deckSize} карт`,
          desc: '36 карт (6–Т) — классика; 52 карты (2–Т) — длинная партия; 24 карты (9–Т) — блиц (для 2–4 игроков).',
        },
        {
          title: 'Кто подкидывает (4–5 игроков)',
          currentValue:
            settings.throwInScope === 'neighbors' ? 'Соседи' : 'Все игроки',
          desc: 'В одиночной игре на 4–5 игроков: только соседи защищающегося (при выходе игрока соседи пересчитываются среди оставшихся) или все активные игроки. В «2 на 2» подкидывают оба соперника.',
        },
        {
          title: 'Подсказки напарника (2 на 2)',
          currentValue:
            settings.partnerTalk === 'relaxed' ? 'Свободный' : 'Строгий',
          desc: 'В свободном режиме напарник подсказывает, может ли он подкинуть карты; в строгом — игра без подсказок.',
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
      { id: 'teams', label: '2 vs 2' },
      { id: 'variations', label: 'Variations' },
    ],
    blocks: {
      basics: [
        {
          heading: 'Goal & Deal',
          bullets: [
            'Shed all your cards before everyone else. The last player left holding cards is the “Durak” (Fool).',
            'Each player is dealt 6 cards (2 to 5 players in Free-For-All, or 4 players in 2 vs 2 Teams). The bottom card of the deck is turned face-up sideways as Trump.',
            'Lowest trump attacks first (in subsequent games, the player before the previous loser leads).',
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
            'Once cards are on the table, attackers may throw in extra cards matching any rank currently on the table.',
            'A bout can never exceed the defender’s starting hand size or 6 cards (or 5 before the first discard when configured).',
          ],
        },
        {
          heading: 'Discard (“Бито”), Take & Going Out',
          bullets: [
            'If all attacks are beaten and attackers pass, cards are discarded and the defender attacks next.',
            'If the defender taps “Take”, attackers may still throw in matching cards within the bout limit; the defender picks up the table and skips attacking.',
            'Draw back up to 6: primary attacker first, other attackers clockwise, defender last.',
            'When the deck is empty, players with 0 cards go out. Simultaneous finish by final players ends in a Draw.',
          ],
        },
      ],
      transfer: [
        {
          heading: 'Transferable Durak (Переводной)',
          bullets: [
            'Supported in BOTH Free-For-All (2–5 players) AND 2 vs 2 Teams!',
            'Transfers are not allowed on the very first bout of the game.',
            'If NO attack card on the table has been covered yet, the defender may play a card of the exact same rank to pass the entire attack clockwise to the next opponent.',
            'Transfers require the next defender to hold enough cards for the new total attack count (within the bout limit).',
          ],
        },
      ],
      teams: [
        {
          heading: '2 vs 2 Teams Mode',
          bullets: [
            'You and your Partner sit across from each other against the opposing pair on the left and right.',
            'Only the opposing pair may throw in against the defender — teammates never attack each other.',
            'In 2 vs 2 Transferable mode, transfers always redirect clockwise to the next active opponent (never onto your own partner).',
            'The first pair where BOTH partners shed all their cards wins the game!',
          ],
        },
      ],
    },
    variationsIntro:
      'Choose game variations when starting a New Game (your last choices are remembered automatically):',
    variations: [
      {
        title: 'Game Format (Solo 2–5 / 2 vs 2)',
        currentValue:
          settings.gameFormat === 'teams2v2'
            ? '2 vs 2'
            : `Solo (${settings.playerCount}P)`,
        desc: 'Solo Free-For-All supports 2 to 5 players; 2 vs 2 Teams pairs you with a partner across the table.',
      },
      {
        title: 'Mode (Podkidnoy / Perevodnoy)',
        currentValue:
          settings.mode === 'perevodnoy' ? 'Transfer' : 'Throw-in',
        desc: 'Transfer mode works in both Solo (2–5P) and 2 vs 2 Teams.',
      },
      {
        title: 'Cards Before First Discard (5 or 6)',
        currentValue: settings.firstBoutLimitFive ? '5 cards' : '6 cards',
        desc: 'Choose whether bouts before the first successful discard cap at 5 cards (classic) or 6 cards.',
      },
      {
        title: 'Deck Size (24 / 36 / 52)',
        currentValue: `${settings.deckSize} cards`,
        desc: '36 cards (6–A) is classic; 52 cards (2–A) gives longer matches; 24 cards (9–A) is blitz for 2–4 players.',
      },
      {
        title: 'Throw-in Scope (4–5P Solo)',
        currentValue:
          settings.throwInScope === 'neighbors' ? 'Neighbors' : 'All Players',
        desc: 'Neighbors restricts throw-ins to players adjacent to the defender (recalculated among remaining players as others finish); All lets any active attacker throw in.',
      },
      {
        title: 'Partner Hints (2 vs 2)',
        currentValue:
          settings.partnerTalk === 'relaxed' ? 'Relaxed' : 'Strict',
        desc: 'Relaxed shows a speech bubble when your partner can add cards; Strict disables partner hints.',
      },
    ],
  };
}
