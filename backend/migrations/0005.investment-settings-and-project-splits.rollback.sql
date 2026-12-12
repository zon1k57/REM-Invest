-- transactional: false

DROP TABLE IF EXISTS project_category_splits;

ALTER TABLE users
    DROP CHECK chk_users_investable_percent,
    DROP COLUMN investable_percent;
