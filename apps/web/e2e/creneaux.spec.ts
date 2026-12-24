import { ADMIN_PATH, MOCK_API, expect, test } from './fixtures';

test.describe('Créneaux de démo', () => {
  test('une démo réservée montre le client et « Rappel envoyé »', async ({ page, mock, request }) => {
    await mock.login();
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 1);
    start.setUTCHours(10, 0, 0, 0);
    const end = new Date(start.getTime() + 30 * 60_000);
    await request.post(`${MOCK_API}/__test/slots`, {
      data: [
        {
          id: 's1',
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          appointment: {
            status: 'BOOKED',
            reminderSentAt: new Date().toISOString(),
            request: { id: 'r1', fullName: 'Awa Camara', companyName: null },
          },
        },
      ],
    });
    await page.goto(`/${ADMIN_PATH}/creneaux`);
    const card = page.getByRole('listitem').filter({ hasText: 'Awa Camara' });
    await expect(card).toContainText('Rappel envoyé');
    await expect(card).toContainText(/\d{2}:\d{2} à \d{2}:\d{2}/);
  });
});
