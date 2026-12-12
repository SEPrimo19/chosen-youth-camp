// Camp program — edit here, the page renders from this data.
//
// Times are 24-hour "HH:MM" in Philippine time (Asia/Manila, UTC+08:00).
//   start   required
//   end     optional — leave it out for a single moment (e.g. "Lights Off")
//   speaker optional — person in charge (shown in orange)
//   detail  optional — extra info such as a topic or format
//   meal    true for meal / snack rows (highlighted orange)

export const PROGRAM = [
  {
    id: 'day1',
    label: 'Day 1',
    date: '2026-12-22',
    dateLabel: 'Tuesday, December 22, 2026',
    shortDate: 'Dec 22',
    sessions: [
      {
        name: 'Morning',
        items: [
          { start: '08:00', end: '08:15', title: 'Praise & Worship', detail: 'Music Jam' },
          { start: '08:15', end: '08:30', title: 'Words of Welcome', speaker: 'Jean' },
          { start: '08:30', end: '09:00', title: 'Devotion', speaker: 'Jhon Clarence' },
          { start: '09:00', end: '09:15', title: 'Ice Breaker', speaker: 'Beann' },
          { start: '09:15', end: '11:00', title: 'Team Building', speaker: 'Gwen & Christian' },
          { start: '11:00', end: '12:00', title: 'Sharing of the Gospel', speaker: 'Michael Job' },
          { start: '12:00', end: '13:00', title: 'Lunch', meal: true }
        ]
      },
      {
        name: 'Afternoon',
        items: [
          { start: '13:00', end: '13:15', title: 'Energizer', speaker: 'Christian' },
          { start: '13:15', end: '14:30', title: 'Bible Games', speaker: 'Jean' },
          { start: '14:30', end: '15:30', title: 'Questions Young People Ask — Love', detail: 'What is love?' },
          { start: '15:30', end: '15:45', title: 'Snack Time', meal: true },
          { start: '15:45', end: '16:45', title: 'Verse Choir by Group', detail: '1 Timothy 4:12' },
          { start: '16:45', end: '17:45', title: 'Questions Young People Ask — Gender Identity' },
          { start: '18:00', end: '19:00', title: 'Dinner', meal: true }
        ]
      },
      {
        name: 'Evening',
        items: [
          { start: '19:00', end: '20:00', title: 'Praise Music Jam' },
          { start: '20:00', end: '20:20', title: 'Film Showing' },
          { start: '20:20', end: '20:50', title: 'Prayer & Worship Time' },
          { start: '20:50', end: '21:30', title: 'Testimony Sharing', detail: 'Small group' },
          { start: '21:30', end: '22:00', title: 'Preparation for Bed' },
          { start: '22:00', title: 'Lights Off' }
        ]
      }
    ]
  },
  {
    id: 'day2',
    label: 'Day 2',
    date: '2026-12-23',
    dateLabel: 'Wednesday, December 23, 2026',
    shortDate: 'Dec 23',
    sessions: [
      {
        name: 'Early Morning',
        items: [
          { start: '04:00', title: 'Lights On' },
          { start: '05:00', end: '05:30', title: 'Church Cleaning' },
          { start: '05:30', end: '06:00', title: 'Devotion' },
          { start: '06:00', end: '06:45', title: 'Morning Exercise' },
          { start: '06:45', end: '07:45', title: 'Breakfast', meal: true },
          { start: '07:45', end: '08:00', title: 'Preparation' }
        ]
      },
      {
        name: 'Morning',
        items: [
          { start: '08:00', end: '09:00', title: 'Ice Breakers' },
          { start: '09:00', end: '09:15', title: 'Snack Time', meal: true },
          { start: '09:15', end: '11:30', title: 'Questions Young People Ask — Family Rebellion • Vices' },
          { start: '11:30', end: '12:30', title: 'Lunch', meal: true },
          { start: '12:30', end: '13:00', title: 'Verse Choir Preparation' }
        ]
      },
      {
        name: 'Afternoon',
        items: [
          { start: '13:00', end: '13:30', title: 'Praise & Worship' },
          { start: '13:30', end: '14:30', title: 'Extemporaneous' },
          { start: '14:30', end: '15:00', title: 'Verse Choir Presentation', detail: '1 Timothy 4:12' },
          { start: '15:00', end: '15:15', title: 'Snack Time', meal: true },
          { start: '15:15', end: '16:15', title: 'Music Jam' },
          { start: '16:15', end: '16:30', title: 'Announcing of Winners & photo opportunity' },
          { start: '16:30', title: 'Home Bound' }
        ]
      }
    ]
  }
];
