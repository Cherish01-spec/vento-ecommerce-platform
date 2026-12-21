import headphones from './assets/headphones.webp';
import sneaker from './assets/sneaker.webp';
import watch from './assets/watch.webp';
import backpack from './assets/backpack.webp';

// Local campaign previews only. Inventory and prices belong to the catalog API.
export const collections = [
  {
    slug: 'audio', category: 'Audio', name: 'Vento Air',
    headline: ['Sound in', 'motion'], description: 'Meet Vento Air wireless headphones.',
    detail: 'Brushed silver ear cups and soft mesh cushions give these wireless headphones a light, airy finish.',
    image: headphones, alt: 'Silver wireless headphones',
  },
  {
    slug: 'footwear', category: 'Footwear', name: 'Vento Pace',
    headline: ['Find your', 'stride'], description: 'Meet the Vento Pace running shoe.',
    detail: 'A sculpted sole curves up at the toe, with tangerine accents on the heel and tongue.',
    image: sneaker, alt: 'Cream running shoe with orange trim',
  },
  {
    slug: 'wearables', category: 'Wearables', name: 'Vento Pulse',
    headline: ['Time in', 'focus'], description: 'Discover the Vento Pulse smartwatch.',
    detail: 'A graphite case frames the minimal blue dial. A ribbed band wraps around the wrist.',
    image: watch, alt: 'Graphite smartwatch with a black band',
  },
  {
    slug: 'bags', category: 'Bags', name: 'Vento Day',
    headline: ['Travel', 'light'], description: 'Vento Day, a backpack in soft lilac.',
    detail: 'A roomy main compartment holds your daily essentials. The front zip pocket keeps smaller items close.',
    image: backpack, alt: 'Lilac backpack with a zippered front pocket',
  },
];
