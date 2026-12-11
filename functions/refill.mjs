/* Every morning: keeps each student's weekly timetable and every group filled 5 weeks ahead,
   so weekly lessons never run out. The same refill also runs when a student's page is opened. */
import { getStore } from '@netlify/blobs';
import { refillAll } from './academy.mjs';

export default async () => {
  const store = getStore({ name: 'academy', consistency: 'strong' });
  const r = await refillAll(store, getStore({ name: 'academy' }));
  console.log('refill', JSON.stringify(r));
  return new Response('ok');
};

export const config = { schedule: '0 3 * * *' };   // 03:00 UTC = 08:00 Tashkent
