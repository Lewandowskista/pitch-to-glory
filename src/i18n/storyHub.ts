import { LOCALE, plurals, type Translations } from './locale';
/**
 * Your career story on the hub (release 1.0, X3): the season's chapters, milestone scenes,
 * the rival's weekly line and declared loyalty. Chapter and milestone lines are at most 25
 * words (a test holds them).
 */
const storyHubTextEn = {
  chapters: {
    label: 'Chapter {index} of 3',
    names: { 1: 'The promise', 2: 'The twist', 3: 'The finale' } as Record<number, string>,
    lines: {
      promise: 'A new season at {club}. Your promise: {goal}.',
      fresh: 'A new season at {club}. Everything starts again from zero.',
      injury:
        'Halfway through, you are on the treatment table. How you come back will shape the season.',
      'new-manager': '{manager} has taken over at {club}. Every place is up for grabs again.',
      'rival-move': '{rival} has moved to {rivalClub}. The comparisons just got louder.',
      'lost-place': 'You have lost your place at {club}. The second half is about winning it back.',
      'contract-year': 'Your contract at {club} ends this season. Every match is an audition now.',
      halfway: 'The season is at halfway. What you do now decides how it is remembered.',
      'cup-final': 'A final is coming: {competition}. Everything builds to one day.',
      'title-race':
        '{club} are in the title race, {rank} in {league}. Every point counts from here.',
      promotion: '{club} are chasing promotion from {rank} place. The run-in starts now.',
      relegation: '{club} are fighting the drop in {rank} place. Every match is a final now.',
      'run-in': 'The run-in at {club}. Finish strong and the season ends on your terms.',
    } as Record<string, string>,
    pause: 'A good place to take a break.',
    next: 'On with the season',
  },
  milestones: {
    eyebrow: 'Career milestone',
    titles: {
      debut: 'Debut',
      'first-goal': 'First goal',
      'first-clean-sheet': 'First clean sheet',
      'first-start': 'First start',
      promotion: 'Promoted',
      'first-cap': 'First cap',
      'first-trophy': 'First trophy',
      appearances: '100 appearances',
      captaincy: 'Captain',
      'dream-move': 'The dream move',
      retirement: 'Retirement',
    } as Record<string, string>,
    lines: {
      debut:
        'Your first senior appearance, against {opponent}. Every career starts somewhere. Yours starts here.',
      'first-goal':
        'Against {opponent}. Your first goal as a professional, and the first line of the story.',
      'first-clean-sheet':
        'Nothing got past you against {opponent}. The first clean sheet of your career.',
      'first-start':
        'Your name in the starting eleven, against {opponent}. Ninety minutes to show you belong.',
      promotion: '{club} are going up to {league}. You were part of it.',
      'first-cap': 'You played for {nation}. Senior international football, at last.',
      'first-trophy': 'Silverware: {competition} with {club}. The first one is never forgotten.',
      appearances: 'A hundred appearances. A career that lasts, not just one that started.',
      captaincy: 'You lead {club} out now. The armband is yours.',
      'dream-move': 'You have signed for {club}. The big stage is yours now.',
      retirement: 'The boots go on the shelf. What a story it has been.',
    } as Record<string, string>,
    tier: {
      title: '{tier} card',
      line: 'Your overall reached {overall}. You are a {tier} card now.',
    },
    share: 'Share',
    shared: 'Shared.',
    saved: 'Saved as an image.',
    failed: 'Could not share this time.',
    sharing: 'Preparing the image…',
    close: 'Continue',
    chronicle: 'Kept in your Chronicle.',
  },
  foil: {
    label: 'Your rival',
    moved: '{rival} has moved to {club}.',
    met: {
      won: 'You beat {rival}’s side {score}.',
      drawn: 'You and {rival} drew {score}.',
      lost: '{rival} got the better of you, {score}.',
    } as Record<string, string>,
    scored: plurals({ one: '{rival} scored again.', other: '{rival} scored {count}.' }),
    goals: 'This season: you {yours}, {rival} {theirs}.',
    'clean-sheets': 'Clean sheets this season: you {yours}, {rival} {theirs}.',
  },
  loyalty: {
    title: 'Not interested in moving',
    action: 'Not interested in moving this season',
    body: 'Offers from clubs not much bigger than {club} are turned down for you and listed after each week. Clubs value the loyalty.',
    active: 'You are staying at {club} this season. Only a much bigger club will still ask.',
  },
} as const;
export const storyHubText = ({ en: storyHubTextEn } satisfies Translations<typeof storyHubTextEn>)[
  LOCALE
];
