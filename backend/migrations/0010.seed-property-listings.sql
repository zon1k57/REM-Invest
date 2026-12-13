-- transactional: false

INSERT INTO properties (
    title,
    description,
    deal_type,
    property_type,
    price,
    location,
    bedrooms,
    bathrooms,
    guest_capacity,
    area_sqm,
    image,
    lease_months,
    is_active
)
SELECT
    seed.title,
    seed.description,
    seed.deal_type,
    seed.property_type,
    seed.price,
    seed.location,
    seed.bedrooms,
    seed.bathrooms,
    seed.guest_capacity,
    seed.area_sqm,
    seed.image,
    seed.lease_months,
    TRUE
FROM (
    SELECT 'Modern Apartment in Centar' AS title, 'A bright contemporary apartment close to the city center, restaurants and public transport.' AS description, 'sale' AS deal_type, 'Apartment' AS property_type, 185000 AS price, 'Centar' AS location, 2 AS bedrooms, 2 AS bathrooms, NULL AS guest_capacity, 84.50 AS area_sqm, 'assets/img/prop-1.jpg' AS image, NULL AS lease_months
    UNION ALL SELECT 'Garden House in Karpos', 'A quiet family house with a private garden, generous living areas and two parking spaces.', 'sale', 'House', 360000, 'Karpoš IV', 4, 3, NULL, 168.00, 'assets/img/prop-2.jpg', NULL
    UNION ALL SELECT 'Panoramic Villa in Vodno', 'A premium villa with expansive views, refined finishes and a landscaped outdoor terrace.', 'sale', 'Villa', 850000, 'Vodno', 5, 4, NULL, 310.00, 'assets/img/prop-3.jpg', NULL
    UNION ALL SELECT 'Aerodrom City Apartment', 'A well-planned apartment in a new residential neighborhood with quick access to the city ring road.', 'sale', 'Apartment', 142000, 'Aerodrom', 2, 1, NULL, 72.25, 'assets/img/prop-4.jpg', NULL
    UNION ALL SELECT 'Commercial Space in Kisela Voda', 'Flexible commercial premises suitable for a showroom, office or specialty retail business.', 'sale', 'Commercial Property', 275000, 'Kisela Voda', 0, 2, NULL, 145.00, 'assets/img/prop-5.jpg', NULL
    UNION ALL SELECT 'Building Plot near Lake Ohrid', 'A serviced building plot in a peaceful residential area with strong holiday rental potential.', 'sale', 'Land', 125000, 'Ohrid', 0, 0, NULL, 600.00, 'assets/img/prop-6.jpg', NULL
    UNION ALL SELECT 'Butel Family Duplex', 'A spacious duplex with modern fittings, practical storage and a south-facing balcony.', 'sale', 'House', 220000, 'Butel', 3, 2, NULL, 126.80, 'assets/img/prop-7.jpg', NULL
    UNION ALL SELECT 'Riverside Apartment in Debar Maalo', 'An elegant apartment near the city park, combining classic character with contemporary upgrades.', 'sale', 'Apartment', 198000, 'Centar', 3, 2, NULL, 96.40, 'assets/img/prop-8.jpg', NULL
    UNION ALL SELECT 'Modern Office in Skopje Center', 'A turnkey office in a professional building with reception access and underground parking.', 'sale', 'Commercial Property', 410000, 'Skopje Center', 0, 3, NULL, 220.00, 'assets/img/prop-9.jpg', NULL

    UNION ALL SELECT 'Furnished Apartment near City Park', 'A furnished apartment with a balcony, modern kitchen and excellent access to central Skopje.', 'long_term', 'Apartment', 850, 'Centar', 2, 1, NULL, 78.50, 'assets/img/prop-1.jpg', 12
    UNION ALL SELECT 'Karpos Family Residence', 'A spacious long-term home in a quiet residential street, close to schools and shops.', 'long_term', 'House', 1450, 'Karpoš IV', 4, 2, NULL, 156.00, 'assets/img/prop-2.jpg', 12
    UNION ALL SELECT 'Vodno Hills Apartment', 'A refined apartment with mountain views, secure parking and easy highway access.', 'long_term', 'Apartment', 1200, 'Vodno', 3, 2, NULL, 112.00, 'assets/img/prop-3.jpg', 12
    UNION ALL SELECT 'Aerodrom Two-Bedroom Rental', 'A bright two-bedroom home with a separate kitchen and nearby public transport links.', 'long_term', 'Apartment', 650, 'Aerodrom', 2, 1, NULL, 68.20, 'assets/img/prop-4.jpg', 6
    UNION ALL SELECT 'Kisela Voda Garden Apartment', 'A ground-floor rental with private outdoor space and on-site parking.', 'long_term', 'Apartment', 700, 'Kisela Voda', 2, 1, NULL, 76.80, 'assets/img/prop-5.jpg', 12
    UNION ALL SELECT 'Ohrid Lakeside House', 'A furnished year-round home with lake views and a comfortable outdoor area.', 'long_term', 'House', 1100, 'Ohrid', 3, 2, NULL, 132.00, 'assets/img/prop-6.jpg', 12
    UNION ALL SELECT 'Butel Modern Rental', 'A low-maintenance apartment with updated utilities and a flexible move-in date.', 'long_term', 'Apartment', 520, 'Butel', 1, 1, NULL, 51.30, 'assets/img/prop-7.jpg', 6
    UNION ALL SELECT 'Skopje Center Executive Apartment', 'A premium centrally located apartment suited to professionals and extended stays.', 'long_term', 'Apartment', 1700, 'Skopje Center', 3, 2, NULL, 118.60, 'assets/img/prop-8.jpg', 12
    UNION ALL SELECT 'Debar Maalo Townhouse', 'A character townhouse with three bedrooms, private courtyard and modern utilities.', 'long_term', 'House', 1350, 'Centar', 3, 2, NULL, 140.00, 'assets/img/prop-9.jpg', 12

    UNION ALL SELECT 'Central Skopje City Stay', 'A fully furnished central apartment ideal for weekend breaks and short work trips.', 'short_term', 'Apartment', 75, 'Centar', 1, 1, 2, 54.00, 'assets/img/prop-1.jpg', NULL
    UNION ALL SELECT 'Karpos Skyline Apartment', 'A comfortable short stay with self check-in, workspace and views across the city.', 'short_term', 'Apartment', 90, 'Karpoš IV', 2, 1, 4, 82.40, 'assets/img/prop-2.jpg', NULL
    UNION ALL SELECT 'Vodno Luxury Retreat', 'A peaceful luxury retreat with a terrace, secure parking and premium furnishings.', 'short_term', 'Villa', 220, 'Vodno', 4, 3, 8, 210.00, 'assets/img/prop-3.jpg', NULL
    UNION ALL SELECT 'Aerodrom Family Apartment', 'A practical family apartment with flexible sleeping arrangements and easy airport access.', 'short_term', 'Apartment', 95, 'Aerodrom', 3, 2, 6, 105.00, 'assets/img/prop-4.jpg', NULL
    UNION ALL SELECT 'Kisela Voda Modern Studio', 'A compact studio for solo travelers and couples, close to cafes and local transport.', 'short_term', 'Apartment', 55, 'Kisela Voda', 1, 1, 2, 38.50, 'assets/img/prop-5.jpg', NULL
    UNION ALL SELECT 'Ohrid Lakeview Holiday Home', 'A furnished holiday home near the lake, with outdoor seating and room for the whole family.', 'short_term', 'House', 180, 'Ohrid', 3, 2, 7, 138.00, 'assets/img/prop-6.jpg', NULL
    UNION ALL SELECT 'Butel Boutique Apartment', 'A stylish short stay apartment with modern decor and quick access to central Skopje.', 'short_term', 'Apartment', 68, 'Butel', 1, 1, 2, 48.20, 'assets/img/prop-7.jpg', NULL
    UNION ALL SELECT 'Skopje Executive Suite', 'A polished short-term suite for business stays, with a dedicated workspace and concierge support.', 'short_term', 'Apartment', 130, 'Skopje Center', 2, 2, 4, 92.60, 'assets/img/prop-8.jpg', NULL
    UNION ALL SELECT 'Debar Maalo Designer Loft', 'An artistic loft with premium amenities, walking distance to restaurants and the old bazaar.', 'short_term', 'Apartment', 110, 'Centar', 2, 1, 4, 88.30, 'assets/img/prop-9.jpg', NULL
) AS seed
WHERE NOT EXISTS (
    SELECT 1
    FROM properties existing
    WHERE existing.title = seed.title
);
