-- transactional: false

ALTER TABLE users
    ADD COLUMN investable_percent TINYINT UNSIGNED NOT NULL DEFAULT 50;

ALTER TABLE users
    ADD CONSTRAINT chk_users_investable_percent CHECK (investable_percent <= 100);

CREATE TABLE project_category_splits (
    user_id     BIGINT UNSIGNED NOT NULL,
    project_id  BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    allocated   TINYINT UNSIGNED NOT NULL DEFAULT 0 CHECK (allocated <= 100),
    PRIMARY KEY (user_id, project_id, category_id),
    CONSTRAINT fk_project_category_split_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_project_category_split_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_project_category_split_category FOREIGN KEY (category_id) REFERENCES categories(id),
    INDEX idx_project_category_splits_project (project_id)
);
