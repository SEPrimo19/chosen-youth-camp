// "Youth highlights" carousel — edit here.
//
//   file    base name of the image in public/images/highlights/
//           (made by `npm run images` from assets-src/highlights/<file>.jpg
//            as <file>-600.webp and <file>-1000.webp)
//   w, h    size of the 1000px version (keeps the layout from jumping)
//   tag     short category: Worship, Games, Fellowship, Word, Community
//   caption short title shown on the card and in the photo viewer
//   alt     describes the photo for screen readers — never include names
//
// Order here = order on the page.

export const HIGHLIGHTS = [
  { file: '01-camp-family', w: 1000, h: 750, tag: 'Community', caption: 'One camp family', alt: 'A big group of youth posing together in the church, smiling at the camera.' },
  { file: '02-friends', w: 1000, h: 800, tag: 'Fellowship', caption: 'Friends for life', alt: 'A group of friends posing together, arms crossed over their hearts.' },
  { file: '03-circle', w: 1000, h: 800, tag: 'Fellowship', caption: 'Circle time', alt: 'Youth sitting in a large circle on the church floor during a session.' },
  { file: '04-biblympics', w: 1000, h: 800, tag: 'Games', caption: 'Biblympics', alt: 'Medals and a gold trophy on a table, with a smiling young man behind them.' },
  { file: '05-team-spirit', w: 1000, h: 800, tag: 'Games', caption: 'Team spirit', alt: 'A smiling girl holding up a chalkboard sign cheering on her team.' },
  { file: '06-word', w: 1000, h: 800, tag: 'Word', caption: 'Hearing God’s Word', alt: 'A young woman speaking at the pulpit microphone while a friend listens.' },
  { file: '07-games', w: 1000, h: 750, tag: 'Games', caption: 'Game time', alt: 'Youth lined up in teams for a game in the church hall.' },
  { file: '08-cheering', w: 1000, h: 800, tag: 'Community', caption: 'Cheering each other on', alt: 'Youth sitting together, one raising her hand high during a team activity.' },
  { file: '09-together', w: 1000, h: 563, tag: 'Word', caption: 'Better together', alt: 'Youth gathered close together, writing in their notebooks.' }
];
