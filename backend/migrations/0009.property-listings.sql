-- transactional: false

CREATE TABLE properties (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    deal_type ENUM('sale', 'long_term', 'short_term') NOT NULL,
    property_type VARCHAR(100) NOT NULL,
    price BIGINT UNSIGNED NOT NULL,
    location VARCHAR(255) NOT NULL,
    bedrooms TINYINT UNSIGNED NOT NULL DEFAULT 0,
    bathrooms TINYINT UNSIGNED NOT NULL DEFAULT 0,
    guest_capacity TINYINT UNSIGNED NULL,
    area_sqm DECIMAL(8, 2) UNSIGNED NOT NULL,
    image VARCHAR(500) NULL,
    lease_months SMALLINT UNSIGNED NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_properties_deal_active_created (deal_type, is_active, created_at),
    INDEX idx_properties_price (price),
    INDEX idx_properties_location (location)
);
