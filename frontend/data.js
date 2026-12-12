/* ==========================================================
   DEMO DATA – edit the numbers here, the pages update.
   All figures are simulated.
   ========================================================== */

export const DEMO = {

  investor: "Filip",
  fullName: "Filip Filipovski",
  email: "filip@example.com",
  anonymousId: 1042,

  // Total capital in EUR
  capital: 2000000,

  // Starting % of the capital that can be invested (changed in My Investments)
  investablePercent: 50,

  // Investment categories.
  //  - key:        used for the translation lookup (see i18n.js)
  //  - historical: average historical return in %
  //  - history:    the last three years (their average = historical)
  //  - share:      % of total capital in this section. Calculated from the
  //                property splits in My Investments, so leave it at 0.
  categories: [
    { key: "cat_resale",       historical: 18.4, history: [16.2, 18.9, 20.1], share: 0 },
    { key: "cat_renovation",   historical: 28.6, history: [25.4, 29.3, 31.1], share: 0 },
    { key: "cat_construction", historical: 31.5, history: [28.0, 32.4, 34.1], share: 0 },
    { key: "cat_furnishing",   historical: 24.8, history: [22.1, 25.6, 26.7], share: 0 },
    { key: "cat_equities",     historical: 11.2, history: [8.9, 12.0, 12.7],  share: 0 },
    { key: "cat_business",     historical: 22.1, history: [19.3, 23.0, 24.0], share: 0 }
  ],

  // Years shown in the analytics table
  years: [2024, 2025, 2026],

  // Projects.
  //  - status:  "active" or "completed"
  //  - cat:     category key
  //  - place:   location key (see i18n.js)
  //  - invested / target (EUR). For ACTIVE projects "target" is the amount needed to reach 100%
  //    (progress = invested / target). For completed projects "target" is the final value.
  //  - ret:     target return % (active) or realized return % (completed)
  //  - progress: 0-100
  //  - art:     which drawing to use (1-4). Add  image: "img/name.jpg"  to use a real photo instead.
  projects: [
    { id: 1,  name: "Diamond Residence 18",    status: "active",    cat: "cat_renovation",   place: "loc_center",  invested: 176400, target: 245000, ret: 32.4, progress: 72, art: 1 },
    { id: 2,  name: "Grand River Apartments",  status: "active",    cat: "cat_construction", place: "loc_karpos",  invested: 243100, target: 286000, ret: 19.2, progress: 85, art: 2 },
    { id: 3,  name: "Urban Living Development",status: "active",    cat: "cat_construction", place: "loc_kisela",  invested: 205200, target: 570000, ret: 35.7, progress: 36, art: 4 },
    { id: 4,  name: "Karpos Resale Block",     status: "active",    cat: "cat_resale",       place: "loc_karpos",  invested: 212300, target: 366000, ret: 18.1, progress: 58, art: 3 },
    { id: 5,  name: "Aerodrom Furnishing Set", status: "active",    cat: "cat_furnishing",   place: "loc_aerodrom",invested: 37900,  target: 79000,  ret: 23.4, progress: 48, art: 1 },
    { id: 6,  name: "Balkan Growth Portfolio", status: "active",    cat: "cat_equities",     place: "loc_region",  invested: 86400,  target: 135000, ret: 12.5, progress: 64, art: 2 },

    { id: 7,  name: "Central Flip 01",         status: "completed", cat: "cat_resale",       place: "loc_center",  invested: 140000, target: 181000, ret: 29.4, progress: 100, art: 3 },
    { id: 8,  name: "Lake View Renovation",    status: "completed", cat: "cat_renovation",   place: "loc_ohrid",   invested: 95000,  target: 120500, ret: 26.8, progress: 100, art: 1 },
    { id: 9,  name: "Vodno Villas",            status: "completed", cat: "cat_construction", place: "loc_kisela",  invested: 380000, target: 505000, ret: 33.0, progress: 100, art: 4 },
    { id: 10, name: "Studio Furnishing 07",    status: "completed", cat: "cat_furnishing",   place: "loc_aerodrom",invested: 42000,  target: 51500,  ret: 22.5, progress: 100, art: 2 },
    { id: 11, name: "City Retail Unit",        status: "completed", cat: "cat_business",     place: "loc_center",  invested: 150000, target: 182000, ret: 21.3, progress: 100, art: 3 },
    { id: 12, name: "Tech Services Stake",     status: "completed", cat: "cat_business",     place: "loc_region",  invested: 80000,  target: 95800,  ret: 19.8, progress: 100, art: 4 },
    { id: 13, name: "Old Town Apartments",     status: "completed", cat: "cat_resale",       place: "loc_center",  invested: 210000, target: 247000, ret: 17.6, progress: 100, art: 1 }
  ],

  // Recent activity on the dashboard
  //  - text / detail: translation keys, {v} is replaced by "value"
  activity: [
    { text: "act_flip_title",    detail: "act_flip_detail",    value: 29.4, type: "done" },
    { text: "act_diamond_title", detail: "act_diamond_detail", value: 72,   type: "progress" },
    { text: "act_river_title",   detail: "act_river_detail",   value: 85,   type: "progress" }
  ],

  // Admin panel demo records
  admin: {
    users: [
      { name: "Filip Filipovski",  role: "role_investor", access: true },
      { name: "Marija Stojanova",  role: "role_investor", access: true },
      { name: "Nikola Petrov",     role: "role_investor", access: false },
      { name: "Alina Hristovska",  role: "role_admin",    access: true }
    ],
    plans: [
      { who: "Marija Stojanova", capital: 150000, cats: 3 },
      { who: "Nikola Petrov",    capital: 80000,  cats: 2 },
      { who: "Filip Filipovski", capital: 200000, cats: 4 }
    ],
    audit: [
      { who: "Alina H.", text: "aud_perf",    when: "09:40" },
      { who: "Alina H.", text: "aud_project", when: "09:12" },
      { who: "Alina H.", text: "aud_access",  when: "Yesterday" }
    ]
  }
};