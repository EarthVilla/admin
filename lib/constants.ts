export type PropertyType = 'Villa' | 'Resort';

export interface Property {
  id: string;
  name: string;
  type: PropertyType;
  city: string;
  category: string;
  description: string;
  amenities: string[];
  images: string[];
  pdfUrl?: string;
  pdfName?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const CITIES = [
  'Udaipur',
  'Kumbhalgarh',
  'Jawai',
  'Mount Abu',
  'Pushkar',
  'Jaisalmer',
  'Lonavala',
  'Goa',
] as const;

export const VILLA_CATEGORIES = [
  '2 BHK',
  '3 BHK',
  '4 BHK',
  '5 BHK',
  '6 BHK',
  '7 BHK',
  '8 BHK',
] as const;

export const RESORT_CATEGORIES = [
  '9 BHK and Above',
  '10–20 Rooms',
  '21–50 Rooms',
  '51–100 Rooms',
] as const;

export function getCategoriesForType(type: PropertyType): readonly string[] {
  return type === 'Villa' ? VILLA_CATEGORIES : RESORT_CATEGORIES;
}

export const WHATSAPP_NUMBER =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '91XXXXXXXXXX';

export const AMENITY_CATEGORIES: Record<string, string[]> = {
  'Basic Amenities': [
    'Daily Room Cleaning',
    'Fresh Linen',
    'Fresh Towels',
    'Drinking Water',
    '24-Hour Hot Water',
    'Power Backup',
    '24-Hour Guest Assistance',
    'First Aid Kit',
    'Luggage Assistance',
    'Laundry Service',
  ],
  'Bedroom Amenities': [
    'King Size Bed',
    'Premium Mattress',
    'AC',
    'Smart LED TV',
    'Wardrobe',
    'Dressing Mirror',
    'Bedsheets & Blankets',
    'Bedside Tables',
    'Curtains',
    'Charging Points',
  ],
  'Bathroom Amenities': [
    'Attached Bathroom',
    'Geyser',
    'Hot & Cold Water',
    'Shower',
    'Western Toilet',
    'Towels',
    'Basic Toiletries',
    'Hair Dryer',
    'Bathroom Mirror',
  ],
  'Living Room': [
    'Spacious Living Room',
    'Sofa Set',
    'Smart TV',
    'AC',
    'Centre Table',
    'Dining Table',
    'Music System',
  ],
  'Kitchen Amenities': [
    'Refrigerator',
    'Gas Stove',
    'Microwave',
    'Electric Kettle',
    'RO Water',
    'Cooking Utensils',
    'Crockery & Cutlery',
    'Basic Kitchen Appliances',
  ],
  'Private Outdoor Amenities': [
    'Private Swimming Pool',
    'Private Garden / Lawn',
    'Poolside Seating',
    'Outdoor Dining',
    'Gazebo',
    'Balcony / Terrace',
    'Private Parking',
    'Bonfire Area',
    'BBQ Setup',
  ],
  'Entertainment & Activities': [
    'Indoor Games',
    'Outdoor Games',
    'Bluetooth Speaker',
    'Projector',
    'Table Tennis',
    'Pool Table',
    'Board Games',
  ],
  'General Facilities': [
    'Free Wi-Fi',
    'Caretaker',
    'Housekeeping',
    'Power Backup',
    'CCTV Security',
    'First Aid Kit',
    'Iron & Ironing Board',
    'Drinking Water',
    'Parking Facility',
  ],
  'Luxury Amenities (If Available)': [
    'Private Jacuzzi',
    'Bathtub',
    'Infinity Pool',
    'Heated Swimming Pool',
    'Home Theatre',
    'Private Bar',
    'Steam & Sauna',
    'Private Chef',
    'Massage Facility',
    'Smart Home Automation',
  ],
};

export const AMENITY_ALIASES: Record<string, string> = {
  'private pool': 'Private Swimming Pool',
  'swimming pool': 'Private Swimming Pool',
  pool: 'Private Swimming Pool',
  'wi-fi': 'Free Wi-Fi',
  wifi: 'Free Wi-Fi',
  parking: 'Parking Facility',
  garden: 'Private Garden / Lawn',
  balcony: 'Balcony / Terrace',
  'bonfire area': 'Bonfire Area',
  'outdoor seating': 'Outdoor Dining',
  dining: 'Dining Table',
  kitchen: 'Basic Kitchen Appliances',
};

export const CITY_IMAGES: Record<string, string> = {
  Udaipur:
    'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85',
  Kumbhalgarh:
    'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85',
  Jawai:
    'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=900&q=85',
  'Mount Abu':
    'https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=900&q=85',
  Pushkar:
    'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=900&q=85',
  Jaisalmer:
    'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=900&q=85',
  Lonavala:
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',
  Goa:
    'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=85',
};

export const SEED_PROPERTIES: Property[] = [
  {
    id: 'ev01',
    name: 'The Aravalli House',
    type: 'Villa',
    city: 'Udaipur',
    category: '4 BHK',
    description:
      'A private retreat with generous indoor and outdoor living spaces, designed for unhurried days with family and friends.',
    amenities: ['Private pool', 'Lake views', 'Open terrace', 'Wi-Fi'],
    images: [
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85',
    ],
    active: true,
  },
  {
    id: 'ev02',
    name: 'Dune & Dusk Retreat',
    type: 'Resort',
    city: 'Jaisalmer',
    category: '21–50 Rooms',
    description:
      'A desert-side retreat where warm hospitality meets quiet open landscapes and memorable evenings.',
    amenities: ['Restaurant', 'Outdoor dining', 'Experiences', 'Parking'],
    images: [
      'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1200&q=85',
    ],
    active: true,
  },
  {
    id: 'ev03',
    name: 'The Wild Fig Estate',
    type: 'Villa',
    city: 'Jawai',
    category: '5 BHK',
    description:
      'A relaxed private estate surrounded by nature, with considered spaces for gatherings and slow weekends.',
    amenities: ['Garden', 'Private dining', 'Nature views', 'Wi-Fi'],
    images: [
      'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=1200&q=85',
    ],
    active: true,
  },
  {
    id: 'ev04',
    name: 'Casa Solana',
    type: 'Villa',
    city: 'Goa',
    category: '3 BHK',
    description:
      'A light-filled coastal home with generous outdoor spaces, ideal for a laid-back break with friends.',
    amenities: ['Pool', 'Outdoor shower', 'Garden', 'Wi-Fi'],
    images: [
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=85',
    ],
    active: true,
  },
  {
    id: 'ev05',
    name: 'Pine & Stone Resort',
    type: 'Resort',
    city: 'Mount Abu',
    category: '10–20 Rooms',
    description:
      'A peaceful hillside stay with fresh air, comfortable rooms and places to pause between explorations.',
    amenities: ['Restaurant', 'Mountain views', 'Bonfire area', 'Parking'],
    images: [
      'https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1200&q=85',
    ],
    active: true,
  },
  {
    id: 'ev06',
    name: 'The Lake House',
    type: 'Villa',
    city: 'Kumbhalgarh',
    category: '6 BHK',
    description:
      'A private hideaway for shared meals, quiet mornings and time together in a scenic setting.',
    amenities: ['Pool', 'Large deck', 'Kitchen', 'Wi-Fi'],
    images: [
      'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85',
    ],
    active: true,
  },
];
