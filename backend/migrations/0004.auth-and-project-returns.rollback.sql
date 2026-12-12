-- transactional: false

DROP TABLE IF EXISTS user_sessions;

ALTER TABLE projects
    DROP COLUMN realized_return,
    DROP COLUMN target_return;

ALTER TABLE users
    DROP COLUMN is_active;
