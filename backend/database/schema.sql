CREATE DATABASE IF NOT EXISTS rem_invest CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE rem_invest;

CREATE TABLE IF NOT EXISTS users (
    id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name  VARCHAR(100) NOT NULL,
    email      VARCHAR(255) NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,
    privacy    BOOLEAN NOT NULL DEFAULT FALSE,
    is_active  BOOLEAN NOT NULL DEFAULT TRUE,
    avatar     VARCHAR(500) NULL,
    capital    BIGINT UNSIGNED NOT NULL DEFAULT 0,
    investable_percent TINYINT UNSIGNED NOT NULL DEFAULT 50,
    CONSTRAINT chk_users_investable_percent CHECK (investable_percent <= 100)
);

CREATE TABLE IF NOT EXISTS admins (
    user_id    BIGINT UNSIGNED PRIMARY KEY,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_admin_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id    BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL DEFAULT '0000-00-00 00:00:00',
    revoked_at TIMESTAMP NULL,
    CONSTRAINT fk_user_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_sessions_expiry (expires_at),
    INDEX idx_user_sessions_user (user_id)
);

CREATE TABLE IF NOT EXISTS categories (
    id   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS category_allocations (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    allocated   TINYINT UNSIGNED NOT NULL DEFAULT 0 CHECK (allocated <= 100),
    UNIQUE KEY uq_user_category (user_id, category_id),
    CONSTRAINT fk_alloc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_alloc_category FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS projects (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT UNSIGNED NOT NULL,
    name        VARCHAR(255) NOT NULL,
    price       BIGINT UNSIGNED NOT NULL,
    invested    BIGINT UNSIGNED NOT NULL DEFAULT 0,
    target_return   DECIMAL(7, 4) NULL,
    realized_return DECIMAL(7, 4) NULL,
    location    VARCHAR(255) NOT NULL,
    image       VARCHAR(500) NULL,
    active      BOOLEAN SET NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_project_category FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS properties (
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

CREATE TABLE IF NOT EXISTS investment_plans (
    id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT UNSIGNED NOT NULL,
    capital    BIGINT UNSIGNED NOT NULL DEFAULT 0,
    status     VARCHAR(20) NOT NULL DEFAULT 'draft',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMP NULL,
    CONSTRAINT chk_plan_status CHECK (status IN ('draft', 'confirmed', 'cancelled')),
    CONSTRAINT fk_plan_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS plan_allocations (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    plan_id     BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    allocated   TINYINT UNSIGNED NOT NULL DEFAULT 0,
    UNIQUE KEY uq_plan_category (plan_id, category_id),
    CONSTRAINT chk_plan_allocation CHECK (allocated <= 100),
    CONSTRAINT fk_plan_allocation_plan FOREIGN KEY (plan_id) REFERENCES investment_plans(id) ON DELETE CASCADE,
    CONSTRAINT fk_plan_allocation_category FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS project_investments (
    id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT UNSIGNED NOT NULL,
    project_id BIGINT UNSIGNED NOT NULL,
    amount     BIGINT UNSIGNED NOT NULL,
    status     VARCHAR(20) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_project_investment_amount CHECK (amount > 0),
    CONSTRAINT chk_project_investment_status CHECK (status IN ('active', 'cancelled')),
    CONSTRAINT fk_project_investment_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_project_investment_project FOREIGN KEY (project_id) REFERENCES projects(id),
    INDEX idx_project_investments_user (user_id),
    INDEX idx_project_investments_project (project_id)
);

CREATE TABLE IF NOT EXISTS project_category_splits (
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

CREATE TABLE IF NOT EXISTS project_updates (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id  BIGINT UNSIGNED NOT NULL,
    author_id   BIGINT UNSIGNED NULL,
    title       VARCHAR(255) NOT NULL,
    details     TEXT NULL,
    progress    TINYINT UNSIGNED NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_project_update_progress CHECK (progress IS NULL OR progress <= 100),
    CONSTRAINT fk_project_update_project FOREIGN KEY (project_id) REFERENCES projects(id),
    CONSTRAINT fk_project_update_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_project_updates_project_created (project_id, created_at)
);

CREATE TABLE IF NOT EXISTS category_performance (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT UNSIGNED NOT NULL,
    performance_year SMALLINT UNSIGNED NOT NULL,
    return_pct  DECIMAL(7, 4) NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_category_performance_year (category_id, performance_year),
    CONSTRAINT fk_category_performance_category FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    actor_id    BIGINT UNSIGNED NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id   BIGINT UNSIGNED NULL,
    action      VARCHAR(100) NOT NULL,
    changes     JSON NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_actor_created (actor_id, created_at)
);
