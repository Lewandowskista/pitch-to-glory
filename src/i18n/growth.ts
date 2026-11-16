import { LOCALE, plurals, type Translations } from './locale';
/**
 * Growth you can see and one next action (release 1.0, X2 and X4): the player card, the
 * squad status ladder, the next milestone, the growth beat, the Coach's plan and the
 * "Previously" line.
 */
const growthTextEn = {
  card: {
    label: '{name}: {tier} card, overall {overall}, {position}',
    overall: 'OVR',
    tiers: {
      bronze: 'Bronze',
      silver: 'Silver',
      gold: 'Gold',
      elite: 'Elite',
      icon: 'Icon',
    },
    status: 'Squad status',
    statuses: {
      youth: 'Youth',
      backup: 'Backup',
      rotation: 'Rotation',
      key: 'Key player',
      star: 'Star',
      captain: 'Captain',
      legend: 'Legend',
    },
    style: '{archetype} · rank {rank}',
    rank: 'Rank {rank}',
  },
  strip: {
    title: 'Your growth',
    next: 'Next',
    manager: 'Manager',
    ambition: 'Ambition',
    progress: '{value} of {target}',
    profile: 'Open your profile',
  },
  milestone: {
    tier: plurals({
      one: '{tier} card at {at} · 1 overall point to go',
      other: '{tier} card at {at} · {gap} overall points to go',
    }),
    goals: plurals({
      one: '1 goal to {target} this season',
      other: '{count} goals to {target} this season',
    }),
    assists: plurals({
      one: '1 assist to {target} this season',
      other: '{count} assists to {target} this season',
    }),
    cleanSheets: plurals({
      one: '1 clean sheet to {target} this season',
      other: '{count} clean sheets to {target} this season',
    }),
    level: 'Level {level} in {xp} XP · +{points} points',
    max: 'Top level reached',
  },
  previously: {
    label: 'Previously',
    result: '{result} {score} {venue} {opponent}',
    venue: { home: 'v', away: 'at' },
    results: { win: 'Won', draw: 'Drew', loss: 'Lost' },
    you: {
      goals: plurals({ one: 'you scored', other: 'you scored {count}' }),
      assists: plurals({ one: 'you set one up', other: 'you set up {count}' }),
      rating: 'rated {rating}',
    },
  },
  beat: {
    title: 'Growth',
    trained: '{attribute} {from} → {to} · trained',
    closest: '{attribute} {value} · {percent}% to {next}',
    overall: 'Overall {from} → {to}',
    tierUp: 'New card: {tier}',
    plan: 'Coach’s plan',
    planHint: 'Spend your points where your overall gains most',
    planDone: 'Points spent: overall {from} → {to}',
    planNothing: 'Nothing affordable to raise right now',
    customise: 'Customise',
    firstSkill: 'Pick your first skill',
    nextMatch: 'Next match',
    needsYou: plurals({ one: '1 thing needs you', other: '{count} things need you' }),
  },
  you: {
    title: 'You at {age} and now',
    then: 'At {age}',
    now: 'Now',
  },
  archetypes: {
    finishing: 'Poacher',
    creativity: 'Playmaker',
    dribbling: 'Magician',
    defending: 'Stopper',
    physical: 'Powerhouse',
    mentality: 'Leader',
    'set-pieces': 'Dead-ball expert',
    goalkeeping: 'Shot-stopper',
  } as Record<string, string>,
} as const;
export const growthText = ({ en: growthTextEn } satisfies Translations<typeof growthTextEn>)[
  LOCALE
];
