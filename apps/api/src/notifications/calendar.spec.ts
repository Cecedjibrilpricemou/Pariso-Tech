import { buildCalendar } from './calendar.js';

describe('buildCalendar', () => {
  const ics = buildCalendar(
    {
      uid: 'abc@pariso.tech',
      start: new Date('2031-03-10T14:00:00Z'),
      end: new Date('2031-03-10T14:30:00Z'),
      summary: 'Démo Pariso Tech : Nimba Jobs',
      description: 'Ligne 1, avec virgule; et point-virgule\nLigne 2 ' + 'é'.repeat(60),
      url: 'https://pariso.tech',
    },
    new Date('2031-03-01T08:00:00Z'),
  );

  it('produit un événement aux bonnes heures, en UTC', () => {
    expect(ics).toContain('DTSTART:20310310T140000Z\r\n');
    expect(ics).toContain('DTEND:20310310T143000Z\r\n');
    expect(ics).toContain('DTSTAMP:20310301T080000Z\r\n');
    expect(ics).toContain('METHOD:PUBLISH\r\n');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('échappe les textes et coupe les lignes à 75 octets', () => {
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain(
      'DESCRIPTION:Ligne 1\\, avec virgule\\; et point-virgule\\nLigne 2 ',
    );
    for (const line of ics.split('\r\n')) {
      expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    }
    expect(ics).not.toMatch(/[^\r]\n/);
  });
});
