-- transactional: false

DELETE FROM projects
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
AND image IN (
    'assets/img/prop-1.jpg',
    'assets/img/prop-2.jpg',
    'assets/img/prop-3.jpg',
    'assets/img/prop-4.jpg',
    'assets/img/prop-5.jpg',
    'assets/img/prop-6.jpg',
    'assets/img/prop-7.jpg',
    'assets/img/prop-8.jpg',
    'assets/img/prop-9.jpg'
);

UPDATE projects
SET image = NULL
WHERE (name = 'Diamond Residence 18' AND image = 'assets/img/prop-1.jpg')
   OR (name = 'Grand River Apartments' AND image = 'assets/img/prop-2.jpg')
   OR (name = 'Urban Living Development' AND image = 'assets/img/prop-3.jpg')
   OR (name = 'Karpos Resale Block' AND image = 'assets/img/prop-4.jpg')
   OR (name = 'Aerodrom Furnishing Set' AND image = 'assets/img/prop-5.jpg')
   OR (name = 'Balkan Growth Portfolio' AND image = 'assets/img/prop-6.jpg');
