-- transactional: false

UPDATE properties
SET image = CASE title
    WHEN 'Modern Apartment in Centar' THEN 'assets/img/properties/apartment-01.jpg'
    WHEN 'Aerodrom City Apartment' THEN 'assets/img/properties/apartment-02.jpg'
    WHEN 'Riverside Apartment in Debar Maalo' THEN 'assets/img/properties/apartment-03.jpg'
    WHEN 'Furnished Apartment near City Park' THEN 'assets/img/properties/apartment-04.jpg'
    WHEN 'Vodno Hills Apartment' THEN 'assets/img/properties/apartment-05.jpg'
    WHEN 'Aerodrom Two-Bedroom Rental' THEN 'assets/img/properties/apartment-06.jpg'
    WHEN 'Kisela Voda Garden Apartment' THEN 'assets/img/properties/apartment-07.jpg'
    WHEN 'Butel Modern Rental' THEN 'assets/img/properties/apartment-08.jpg'
    WHEN 'Skopje Center Executive Apartment' THEN 'assets/img/properties/apartment-09.jpg'
    WHEN 'Central Skopje City Stay' THEN 'assets/img/properties/apartment-01.jpg'
    WHEN 'Karpos Skyline Apartment' THEN 'assets/img/properties/apartment-02.jpg'
    WHEN 'Aerodrom Family Apartment' THEN 'assets/img/properties/apartment-03.jpg'
    WHEN 'Kisela Voda Modern Studio' THEN 'assets/img/properties/apartment-04.jpg'
    WHEN 'Butel Boutique Apartment' THEN 'assets/img/properties/apartment-05.jpg'
    WHEN 'Skopje Executive Suite' THEN 'assets/img/properties/apartment-06.jpg'
    WHEN 'Debar Maalo Designer Loft' THEN 'assets/img/properties/apartment-07.jpg'
    ELSE image
END
WHERE property_type = 'Apartment'
  AND title IN (
      'Modern Apartment in Centar',
      'Aerodrom City Apartment',
      'Riverside Apartment in Debar Maalo',
      'Furnished Apartment near City Park',
      'Vodno Hills Apartment',
      'Aerodrom Two-Bedroom Rental',
      'Kisela Voda Garden Apartment',
      'Butel Modern Rental',
      'Skopje Center Executive Apartment',
      'Central Skopje City Stay',
      'Karpos Skyline Apartment',
      'Aerodrom Family Apartment',
      'Kisela Voda Modern Studio',
      'Butel Boutique Apartment',
      'Skopje Executive Suite',
      'Debar Maalo Designer Loft'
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
