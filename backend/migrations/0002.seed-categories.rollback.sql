DELETE FROM categories
WHERE name IN (
    'cat_resale',
    'cat_renovation',
    'cat_construction',
    'cat_furnishing',
    'cat_equities',
    'cat_business'
);
