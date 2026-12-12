-- transactional: false

ALTER TABLE users
    ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE AFTER privacy;

ALTER TABLE projects
    ADD COLUMN target_return DECIMAL(7, 4) NULL AFTER invested,
    ADD COLUMN realized_return DECIMAL(7, 4) NULL AFTER target_return;

CREATE TABLE user_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id    BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP NULL,
    CONSTRAINT fk_user_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_sessions_expiry (expires_at),
    INDEX idx_user_sessions_user (user_id)
);

UPDATE projects SET target_return = 32.4 WHERE name = 'Diamond Residence 18';
UPDATE projects SET target_return = 19.2 WHERE name = 'Grand River Apartments';
UPDATE projects SET target_return = 35.7 WHERE name = 'Urban Living Development';
UPDATE projects SET target_return = 18.1 WHERE name = 'Karpos Resale Block';
UPDATE projects SET target_return = 23.4 WHERE name = 'Aerodrom Furnishing Set';
UPDATE projects SET target_return = 12.5 WHERE name = 'Balkan Growth Portfolio';
