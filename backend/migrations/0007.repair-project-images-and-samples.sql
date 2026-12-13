-- transactional: false

UPDATE projects
SET image = CASE name
    WHEN 'Diamond Residence 18' THEN 'assets/img/prop-1.jpg'
    WHEN 'Grand River Apartments' THEN 'assets/img/prop-2.jpg'
    WHEN 'Urban Living Development' THEN 'assets/img/prop-3.jpg'
    WHEN 'Karpos Resale Block' THEN 'assets/img/prop-4.jpg'
    WHEN 'Aerodrom Furnishing Set' THEN 'assets/img/prop-5.jpg'
    WHEN 'Balkan Growth Portfolio' THEN 'assets/img/prop-6.jpg'
END
WHERE name IN (
    'Diamond Residence 18',
    'Grand River Apartments',
    'Urban Living Development',
    'Karpos Resale Block',
    'Aerodrom Furnishing Set',
    'Balkan Growth Portfolio'
)
AND (image IS NULL OR image = '');

UPDATE projects
SET image = CASE name
    WHEN 'Center Residences Phase II' THEN 'assets/img/prop-7.jpg'
    WHEN 'Karpos Green Villas' THEN 'assets/img/prop-8.jpg'
    WHEN 'Aerodrom Smart Apartments' THEN 'assets/img/prop-9.jpg'
    WHEN 'Ohrid Lakeside Renovation' THEN 'assets/img/prop-1.jpg'
    WHEN 'Centar Heritage Restoration' THEN 'assets/img/prop-2.jpg'
    WHEN 'Kisela Voda Family Homes' THEN 'assets/img/prop-3.jpg'
    WHEN 'Karpos Resale Collection II' THEN 'assets/img/prop-4.jpg'
    WHEN 'Downtown Boutique Renovation' THEN 'assets/img/prop-5.jpg'
    WHEN 'Aerodrom Furnishing Upgrade' THEN 'assets/img/prop-6.jpg'
    WHEN 'Ohrid Holiday Apartments' THEN 'assets/img/prop-7.jpg'
    WHEN 'Butel Residential Development' THEN 'assets/img/prop-8.jpg'
    WHEN 'Novo Lisice Furnished Flats' THEN 'assets/img/prop-9.jpg'
END
WHERE name IN (
    'Center Residences Phase II',
    'Karpos Green Villas',
    'Aerodrom Smart Apartments',
    'Ohrid Lakeside Renovation',
    'Centar Heritage Restoration',
    'Kisela Voda Family Homes',
    'Karpos Resale Collection II',
    'Downtown Boutique Renovation',
    'Aerodrom Furnishing Upgrade',
    'Ohrid Holiday Apartments',
    'Butel Residential Development',
    'Novo Lisice Furnished Flats'
)
AND (image IS NULL OR image = '');

INSERT INTO projects (category_id, name, price, invested, target_return, location, image)
SELECT c.id, seed.name, seed.price, seed.invested, seed.target_return, seed.location, seed.image
FROM (
    SELECT 'cat_construction' AS category, 'Center Residences Phase II' AS name, 75000 AS price, 42000 AS invested, 18.6 AS target_return, 'Skopje Center' AS location, 'assets/img/prop-7.jpg' AS image
    UNION ALL SELECT 'cat_construction', 'Karpos Green Villas', 92000, 48000, 21.3, 'Karpos', 'assets/img/prop-8.jpg'
    UNION ALL SELECT 'cat_construction', 'Aerodrom Smart Apartments', 68000, 35000, 17.8, 'Aerodrom', 'assets/img/prop-9.jpg'
    UNION ALL SELECT 'cat_renovation', 'Ohrid Lakeside Renovation', 32000, 8000, 19.1, 'Ohrid', 'assets/img/prop-1.jpg'
    UNION ALL SELECT 'cat_renovation', 'Centar Heritage Restoration', 44500, 29000, 16.7, 'Skopje Center', 'assets/img/prop-2.jpg'
    UNION ALL SELECT 'cat_construction', 'Kisela Voda Family Homes', 51000, 39000, 20.2, 'Kisela Voda', 'assets/img/prop-3.jpg'
    UNION ALL SELECT 'cat_resale', 'Karpos Resale Collection II', 38500, 16000, 18.4, 'Karpos', 'assets/img/prop-4.jpg'
    UNION ALL SELECT 'cat_renovation', 'Downtown Boutique Renovation', 26500, 13000, 17.2, 'Skopje Center', 'assets/img/prop-5.jpg'
    UNION ALL SELECT 'cat_furnishing', 'Aerodrom Furnishing Upgrade', 9600, 4000, 15.8, 'Aerodrom', 'assets/img/prop-6.jpg'
    UNION ALL SELECT 'cat_resale', 'Ohrid Holiday Apartments', 42000, 28000, 19.6, 'Ohrid', 'assets/img/prop-7.jpg'
    UNION ALL SELECT 'cat_construction', 'Butel Residential Development', 63000, 27000, 18.9, 'Butel', 'assets/img/prop-8.jpg'
    UNION ALL SELECT 'cat_furnishing', 'Novo Lisice Furnished Flats', 11500, 3000, 16.4, 'Novo Lisice', 'assets/img/prop-9.jpg'
) AS seed
JOIN categories c ON c.name = seed.category
WHERE NOT EXISTS (
    SELECT 1 FROM projects existing WHERE existing.name = seed.name
);
