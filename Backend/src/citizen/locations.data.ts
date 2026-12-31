/**
 * City corporations, zones, wards and the areas each ward covers.
 *
 * Sources (checked December 2026):
 * - Dhaka North: English Wikipedia, "Dhaka North City Corporation", ward table
 *   (zone, ward, locations covered), all 54 wards.
 * - Dhaka South: Bengali Wikipedia, "ঢাকা দক্ষিণ সিটি কর্পোরেশন", zone tables for
 *   wards 1–57. Wards 58–75 were added in 2016 from the Shyampur, Dania,
 *   Matuail, Sarulia, Demra, Manda, Dakshingaon and Nasirabad unions; no public
 *   source lists them ward by ward, so they are grouped together here.
 * - Chattogram: English Wikipedia, "Chattogram City Corporation", ward table and
 *   "wards by thana" list. The corporation groups wards by thana, not by zone,
 *   so the thana is used as the zone.
 *
 * Zone and ward values are what gets stored on a complaint ("Zone 3", "Ward 19").
 * Boundaries change; update this file if the corporations redraw them.
 */

export interface WardInfo {
  name: string; // "Ward 19"
  areas: string[]; // neighbourhoods, roads and landmarks in the ward
}
export interface ZoneInfo {
  name: string; // "Zone 3"
  label: string; // the best-known places in the zone, for the dropdown
  wards: WardInfo[];
}
export interface CorporationInfo {
  name: string;
  short: string;
  zones: ZoneInfo[];
}

const w = (n: number, areas: string[]): WardInfo => ({
  name: `Ward ${n}`,
  areas,
});
const range = (a: number, b: number) =>
  Array.from({ length: b - a + 1 }, (_, i) => a + i);

const UTTARA_1_10 = range(1, 10).map((s) => `Uttara Sector ${s}`);
const UTTARA_11_14 = range(11, 14).map((s) => `Uttara Sector ${s}`);

export const DNCC: CorporationInfo = {
  name: 'Dhaka North City Corporation',
  short: 'DNCC',
  zones: [
    {
      name: 'Zone 1',
      label: 'Uttara (sectors 1–10), Khilkhet',
      wards: [
        w(1, [
          'Uttara',
          ...UTTARA_1_10,
          'Abdullahpur',
          'Faydabad',
          'South Khan',
        ]),
        w(17, ['Khilkhet', 'Kuril', 'Joar Sahara']),
      ],
    },
    {
      name: 'Zone 2',
      label: 'Mirpur, Pallabi, Kazipara',
      wards: [
        w(2, ['Mirpur 12', 'Mirpur Section 12', 'Kalshi', 'ECB Chattar']),
        w(3, ['Mirpur 10', 'Mirpur Section 10', 'Mirpur 11']),
        w(4, ['Mirpur 13', 'Mirpur 14', 'Baishteki']),
        w(5, ['Mirpur 11', 'Pallabi']),
        w(6, ['Pallabi', 'Rupnagar', 'Duaripara']),
        w(7, ['Rupnagar Residential Area', 'Rupnagar']),
        w(8, ['Mirpur 1', 'Mirpur Section 1', 'Zoo Road', 'Mirpur Zoo']),
        w(14, ['Kazipara', 'Shewrapara']),
        w(15, ['Bhashantek', 'Matikata']),
      ],
    },
    {
      name: 'Zone 3',
      label: 'Gulshan, Banani, Badda, Tejgaon, Moghbazar',
      wards: [
        w(18, ['Baridhara', 'Shahjadpur']),
        w(19, ['Banani', 'Gulshan', 'Korail']),
        w(20, ['Mohakhali', 'Niketan']),
        w(21, ['Badda', 'North Badda', 'South Badda', 'Middle Badda']),
        w(22, ['Rampura', 'Ulon']),
        w(23, ['Khilgaon', 'Malibagh']),
        w(24, ['Tejgaon Industrial Area', 'Tejgaon']),
        w(25, ['Nakhalpara']),
        w(35, ['Moghbazar', 'Eskaton']),
        w(36, ['Moghbazar', 'Nayatola']),
      ],
    },
    {
      name: 'Zone 4',
      label: 'Gabtoli, Kalyanpur, Kafrul, Agargaon',
      wards: [
        w(9, ['Gabtoli', 'Amin Bazar']),
        w(10, ['Darus Salam', 'Mirpur Road']),
        w(11, ['Kalyanpur', 'Paikpara']),
        w(12, ['Shah Ali', 'Bishil']),
        w(13, ['Taltola', 'Agargaon', 'Sher-e-Bangla Nagar']),
        w(16, ['Kafrul', 'Ibrahimpur']),
      ],
    },
    {
      name: 'Zone 5',
      label: 'Mohammadpur, Karwan Bazar, Shyamoli, Lalmatia',
      wards: [
        w(26, ['Karwan Bazar', 'Green Road']),
        w(27, ['Tejturi Bazar']),
        w(28, ['Agargaon', 'Shyamoli']),
        w(29, ['Mohammadpur']),
        w(30, ['Adabor', 'Shekhertek']),
        w(31, ['Asad Avenue']),
        w(32, ['Lalmatia']),
        w(33, ['Bosila', 'Mohammadia Housing']),
        w(34, ['Rayer Bazar']),
      ],
    },
    {
      name: 'Zone 6',
      label: 'Uttara (sectors 11–14), Baunia, Diyabari',
      wards: [
        w(51, UTTARA_11_14),
        w(52, ['Baunia', 'Dolipara']),
        w(53, ['Diyabari']),
        w(54, ['Kamarpara', 'Ashulia Road', 'Ashutia']),
      ],
    },
    {
      name: 'Zone 7',
      label: 'Dakshinkhan, Ashkona, Azampur',
      wards: [
        w(47, ['Faydabad', 'Chalaban']),
        w(48, ['Dakshinkhan']),
        w(49, ['Ashkona', 'Kaola']),
        w(50, ['Azampur']),
      ],
    },
    {
      name: 'Zone 8',
      label: 'Uttarkhan',
      wards: [
        w(44, ['Uttarkhan']),
        w(45, ['Uttarkhan']),
        w(46, ['Chanpara', 'Rajabari']),
      ],
    },
    {
      name: 'Zone 9',
      label: 'Nurer Chala, Bhatara, Dumni',
      wards: [w(39, ['Nurer Chala']), w(40, ['Bhatara']), w(43, ['Dumni'])],
    },
    {
      name: 'Zone 10',
      label: 'Badda, Merul Badda, Beraid',
      wards: [
        w(37, ['Badda']),
        w(38, ['North Badda']),
        w(41, ['Merul Badda']),
        w(42, ['Beraid']),
      ],
    },
  ],
};

const NEW_DSCC_UNIONS = [
  'Shyampur',
  'Dania',
  'Matuail',
  'Sarulia',
  'Demra',
  'Manda',
  'Dakshingaon',
  'Nasirabad',
];

export const DSCC: CorporationInfo = {
  name: 'Dhaka South City Corporation',
  short: 'DSCC',
  zones: [
    {
      name: 'Zone 1',
      label: 'Motijheel, Khilgaon, Basabo, Paltan',
      wards: [
        w(1, ['Khilgaon', 'Khilgaon Colony']),
        w(2, ['Goran']),
        w(3, ['Meradia']),
        w(4, [
          'Basabo',
          'East Basabo',
          'West Basabo',
          'North Basabo',
          'South Basabo',
          'Madertek',
        ]),
        w(5, ['Mayakanan', 'Sabujbagh', 'Ahmedbagh', 'Rajarbagh', 'Kadamtala']),
        w(6, ['Mugdapara', 'Mugda']),
        w(8, ['Kamalapur', 'Motijheel', 'Gopibagh', 'RK Mission Road']),
        w(9, [
          'Arambagh',
          'Fakirapul',
          'Motijheel Commercial Area',
          'Dilkusha',
          'Bangabhaban',
        ]),
        w(10, ['Motijheel Colony', 'T&T Colony', 'Postal Colony']),
        w(11, [
          'Shahjahanpur',
          'South Khilgaon',
          'Khilgaon Bagicha',
          'Shahid Bagh',
          'Momenbagh',
        ]),
        w(12, ['Malibagh', 'Bakshibagh', 'Gulbagh', 'Shantibagh']),
        w(13, [
          'Chamelibagh',
          'Rajarbagh Police Line',
          'Purana Paltan',
          'Naya Paltan',
          'Bijoy Nagar',
          'Shantinagar',
          'Baitul Mukarram',
        ]),
      ],
    },
    {
      name: 'Zone 2',
      label: 'Dhanmondi, Kalabagan, Ramna, Dhaka University',
      wards: [
        w(15, ['Dhanmondi', 'Rayer Bazar', 'Jigatola', 'Hatembagh']),
        w(16, [
          'Kathalbagan',
          'Green Road',
          'Green Corner',
          'Hatirpul',
          'Crescent Road',
        ]),
        w(17, [
          'Kalabagan',
          'Lake Circus',
          'Sukrabad',
          'Sobhanbagh',
          'Tallabagh',
          'North Dhanmondi',
        ]),
        w(18, [
          'Nilkhet',
          'Elephant Road',
          'New Elephant Road',
          'Science Lab',
          'Dhaka College',
          'Pilkhana',
        ]),
        w(19, [
          'Minto Road',
          'Kakrail',
          'Siddheswari',
          'Bailey Road',
          'Eskaton',
          'Magbazar',
          'Shantinagar',
        ]),
        w(20, [
          'Segunbagicha',
          'Topkhana Road',
          'Dhaka Medical College',
          'Secretariat',
          'Phulbaria',
          'BUET',
          'Palashi',
          'Shahbagh',
        ]),
        w(21, [
          'Dhaka University',
          'Shahbagh',
          'PG Hospital',
          'National Museum',
          'Paribagh',
        ]),
      ],
    },
    {
      name: 'Zone 3',
      label: 'Lalbagh, Hazaribagh, Azimpur, Kamrangirchar',
      wards: [
        w(14, [
          'Hazaribagh',
          'Gazmahal',
          'Tannery',
          'Jigatala',
          'Sultanganj',
          'Maneshwar',
        ]),
        w(22, [
          'Hazaribagh',
          'Maneshwar',
          'Kalunagar',
          'Enayetganj',
          'Gonoktuli',
        ]),
        w(23, ['Lalbagh Road', 'Nawabganj', 'Kashmiri Tola', 'Pilkhana Road']),
        w(24, ['Shahid Nagar', 'Jagannath Saha Road']),
        w(25, [
          'Lalbagh',
          'Lalbagh Fort',
          'Sheikh Saheb Bazar',
          'Atash Khan Lane',
        ]),
        w(26, [
          'Azimpur',
          'Azimpur Estate',
          'Palashi',
          'Nilkhet',
          'Dhakeshwari',
        ]),
        w(27, [
          'Hosseni Dalan',
          'Bakshibazar',
          'Nazimuddin Road',
          'Umesh Dutta Road',
        ]),
        w(28, ['Urdu Road', 'Chawkbazar', 'Chawk Circular Road']),
        w(29, [
          'Islambagh',
          'Shaista Khan Road',
          'Rahmatganj',
          'Waterworks Road',
        ]),
        w(55, [
          'Kamrangirchar',
          'Jhauchar',
          'Munshihati',
          'Hasan Nagar',
          'Nabinagar',
          'Kholamora',
        ]),
        w(56, [
          'Kamrangirchar',
          'Rasulpur',
          'Kurarghat',
          'Battery Ghat',
          'Islamnagar',
          'Alinagar',
          'Hujurpara',
          'Madrasapara',
        ]),
      ],
    },
    {
      name: 'Zone 4',
      label: 'Old Dhaka: Bangshal, Islampur, Sadarghat, Babubazar',
      wards: [
        w(30, ['Old Dhaka']),
        w(31, ['Old Dhaka']),
        w(32, [
          'Swari Ghat',
          'Bara Katra',
          'Choto Katra',
          'Imamganj',
          'Champatali',
        ]),
        w(33, [
          'Moulvibazar',
          'Begum Bazar',
          'Armanitola',
          'Central Jail',
          'Mokim Katra',
        ]),
        w(34, ['Bangshal', 'Kasaitoli', 'Zindabahar']),
        w(35, ['Bangshal', 'Nawab Katra', 'Chankharpul', 'Shikkatuli']),
        w(36, ['Siddique Bazar', 'Nawabpur Road', 'Nazira Bazar', 'Phulbaria']),
        w(37, [
          'Malitola',
          'Bangshal',
          'English Road',
          'Nawabpur Road',
          'Nayabazar',
        ]),
        w(38, [
          'Islampur',
          'Shakhari Bazar',
          'Court House Street',
          'Judge Court',
          'Roy Saheb Bazar',
        ]),
        w(42, [
          'Islampur',
          'Patuatuli',
          'Sadarghat',
          'Wise Ghat',
          'Bangla Bazar',
          'Shakhari Bazar',
          'Babubazar',
        ]),
        w(43, ['Farashganj', 'Ultiganj', 'Shyambazar', 'Northbrook Hall Road']),
      ],
    },
    {
      name: 'Zone 5',
      label: 'Wari, Gendaria, Jatrabari, Jurain',
      wards: [
        w(7, ['Manik Nagar', 'Kazirbagh']),
        w(39, [
          'Toynbee Circular Road',
          'Hatkhola',
          'Tikatuli',
          'RK Mission Road',
        ]),
        w(40, ['Dayaganj', 'Narinda', 'Swamibagh']),
        w(41, [
          'Wari',
          'Rankin Street',
          'Tipu Sultan Road',
          'Joykali Mandir',
          'Baldha Garden',
        ]),
        w(44, ['Banianagar', 'Thakurdas Lane', 'Begumganj']),
        w(45, ['Distillery Road', 'Dinanath Sen Road', 'Gendaria']),
        w(46, ['Mill Barrack', 'Alamganj', 'Dhalkanagar']),
        w(47, ['Postogola', 'Dhaka Cotton Mills', 'Gendaria', 'Faridabad']),
        w(48, ['Saidabad', 'North Jatrabari']),
        w(49, ['Brahman Chiran', 'Dholpur']),
        w(50, [
          'Jatrabari',
          'West Jatrabari',
          'North Jatrabari',
          'South Jatrabari',
          'WAPDA Colony',
        ]),
        w(51, ['Mir Hazaribagh', 'Dholaipar', 'Gendaria']),
        w(52, ['Muradpur']),
        w(53, ['West Jurain', 'Muradpur', 'Jurain']),
        w(54, ['Jurain', 'Alambagh', 'Karimullahbagh']),
        w(57, [
          'Madbar Bazar',
          'Pakapul',
          'Ashrafabad',
          'Nurbagh',
          'Nizambagh',
          'Koyla Ghat',
        ]),
      ],
    },
    {
      name: 'Zones 6–10 (added 2016)',
      label:
        'Demra, Matuail, Shyampur, Dania, Sarulia, Manda, Dakshingaon, Nasirabad',
      wards: range(58, 75).map((n) =>
        w(
          n,
          n >= 62 && n <= 66
            ? ['Matuail', ...NEW_DSCC_UNIONS.filter((u) => u !== 'Matuail')]
            : NEW_DSCC_UNIONS,
        ),
      ),
    },
  ],
};

/** Chattogram groups wards by thana; [ward, ward name, thanas it falls in]. */
const CCC_WARDS: [number, string, string[]][] = [
  [1, 'South Pahartali', ['Panchlaish', 'Hathazari']],
  [2, 'Jalalabad', ['Bayazid']],
  [3, 'Panchlaish', ['Panchlaish']],
  [4, 'Chandgaon', ['Chandgaon']],
  [5, 'Mohra', ['Chandgaon']],
  [6, 'East Sholashahar', ['Chandgaon']],
  [7, 'West Sholashahar', ['Panchlaish']],
  [8, 'Sholokbahar', ['Panchlaish', 'Khulshi']],
  [9, 'North Pahartali', ['Pahartali', 'Khulshi']],
  [10, 'North Kattali', ['Akbarshah']],
  [11, 'South Kattali', ['Pahartali', 'Halishahar']],
  [12, 'Saraipara', ['Pahartali', 'Double Mooring']],
  [13, 'Pahartali', ['Khulshi']],
  [14, 'Lalkhan Bazar', ['Khulshi']],
  [15, 'Bagmoniram', ['Panchlaish', 'Kotwali']],
  [16, 'Chawkbazar', ['Panchlaish', 'Kotwali']],
  [17, 'West Bakalia', ['Bakalia']],
  [18, 'East Bakalia', ['Bakalia']],
  [19, 'South Bakalia', ['Bakalia']],
  [20, 'Dewan Bazar', ['Kotwali']],
  [21, 'Jamal Khan', ['Kotwali']],
  [22, 'Enayet Bazar', ['Kotwali']],
  [23, 'North Pathantooly', ['Double Mooring']],
  [24, 'North Agrabad', ['Double Mooring', 'Halishahar']],
  [25, 'Rampur', ['Halishahar']],
  [26, 'North Halishahar', ['Halishahar']],
  [27, 'South Agrabad', ['Double Mooring']],
  [28, 'Pathantooly', ['Double Mooring']],
  [29, 'West Madarbari', ['Double Mooring']],
  [30, 'East Madarbari', ['Double Mooring', 'Kotwali']],
  [31, 'Alkaran', ['Kotwali']],
  [32, 'Andarkilla', ['Kotwali']],
  [33, 'Firingee Bazar', ['Kotwali']],
  [34, 'Patharghata', ['Kotwali']],
  [35, 'Boxirhat', ['Kotwali', 'Bakalia']],
  [36, 'Gosaildanga', ['Double Mooring', 'Bandar']],
  [37, 'North Middle Halishahar', ['Bandar']],
  [38, 'South Middle Halishahar', ['Bandar']],
  [39, 'South Halishahar', ['Bandar', 'Patenga']],
  [40, 'North Patenga', ['Patenga']],
  [41, 'South Patenga', ['Patenga']],
];

const CCC_THANAS = [
  'Panchlaish',
  'Bayazid',
  'Chandgaon',
  'Khulshi',
  'Pahartali',
  'Akbarshah',
  'Halishahar',
  'Double Mooring',
  'Kotwali',
  'Bakalia',
  'Bandar',
  'Patenga',
];

export const CCC: CorporationInfo = {
  name: 'Chattogram City Corporation',
  short: 'CCC',
  zones: CCC_THANAS.map((thana) => ({
    name: `${thana} Thana`,
    label: `${thana} Thana`,
    wards: CCC_WARDS.filter(([, , thanas]) => thanas[0] === thana).map(
      ([n, name, thanas]) =>
        w(n, [name, ...thanas.slice(1).map((t) => `${t} (part)`)]),
    ),
  })),
};

export const CORPORATIONS: CorporationInfo[] = [DNCC, DSCC, CCC];
