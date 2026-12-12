/* ==========================================================
   DEMO DATA – edit the numbers here, the dashboard updates.
   All figures are simulated.
   ========================================================== */

export const DEMO = {

  investor: "Filip",

  // Total capital in EUR
  capital: 200000,

  // Project counts
  activeProjects: 6,
  completedProjects: 7,

  // Investment categories.
  //  - key:        used for the translation lookup (see i18n.js)
  //  - historical: historical return in %
  //  - share:      % of capital the investor allocated (0 = not selected)
  categories: [
    { key: "cat_resale",       historical: 18.4, share: 30 },
    { key: "cat_renovation",   historical: 28.6, share: 25 },
    { key: "cat_construction", historical: 31.5, share: 30 },
    { key: "cat_furnishing",   historical: 24.8, share: 15 },
    { key: "cat_equities",     historical: 11.2, share: 0 },
    { key: "cat_business",     historical: 22.1, share: 0 }
  ],

  // Recent activity
  //  - text:   translation key for the title
  //  - detail: translation key for the line below
  //  - value:  number inserted into {v} in the detail text
  activity: [
    { text: "act_flip_title",    detail: "act_flip_detail",    value: 29.4, type: "done" },
    { text: "act_diamond_title", detail: "act_diamond_detail", value: 72,   type: "progress" },
    { text: "act_river_title",   detail: "act_river_detail",   value: 85,   type: "progress" }
  ]
};
