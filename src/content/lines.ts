// The Rooster's lines. One is picked at random for each moment. Teasing is aimed at the flock, never at a person.
// Placeholders: {name} (a player), {n} (a number), {rung}.

export const LINES = {
  deal: [
    'Eyes on your own egg, {name}.',
    'Crack it, read it, forget you saw anything.',
    'Peek, then poker face.',
    'Shield the screen. The flock is nosy.',
    'Your number is your secret. Guard it like corn.',
  ],
  talk: [
    '{name} squawks first. Go round the table.',
    '{name} starts. Everyone gets one answer.',
    'Over to you, {name}. Make it count.',
    '{name}, open the bidding. Clockwise from there.',
    'Squawk time. {name} goes first.',
  ],
  lineup: [
    'Lowest at the bottom, highest at the top.',
    'Drag the flock into order. Argue loudly.',
    'Who is the 1? Who is the 100? Settle it.',
    'Shuffle the roost until everyone is happy.',
    'Take your time. The eggs are not going anywhere.',
  ],
  perfect: [
    'Not a feather out of place.',
    'Flawless. Are you all one brain?',
    'The roost is immaculate. I am moved.',
    'Every chicken exactly where it belongs. Gorgeous.',
    'Ten out of ten. No notes.',
  ],
  close: [
    'One chicken wandered off. Close!',
    'So close. One rogue bird.',
    'Nearly. Someone was thinking on another scale.',
    'Just one stray. Respectable.',
    'One loose feather. We move.',
  ],
  messy: [
    'That roost needs a sweep.',
    'Chaos in the coop. Lovely chaos.',
    'The flock had different ideas about numbers.',
    'Bold lineup. Wrong, but bold.',
    'Some of you were answering a different card.',
  ],
  disaster: [
    'Total barnyard meltdown.',
    'Were you even playing the same game?',
    'I have seen more order in a feather pillow fight.',
    'Absolute scramble. Delicious.',
    'Not one of you is speaking the same language.',
  ],
  gameOverClimb: [
    'Out of hearts after {rungs}. The flock rests.',
    'That is the climb: {rungs}, and a lot of noise.',
    'The ladder wins tonight. You climbed {rungs}.',
    'Hearts gone. {rungs} is now flock history.',
  ],
  judge: [
    '{name} is the Judge. No egg, all power.',
    'All rise for Judge {name}.',
    '{name} judges this round. Straight faces, everyone.',
    'Judge {name}, read the room. The room will not help.',
  ],
};

export type LineKey = keyof typeof LINES;
