CREATE DATABASE IF NOT EXISTS rem_invest CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE rem_invest

CREATE TABLE IF NOT EXISTS users (
    id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name  VARCHAR(100) NOT NULL,
    email      VARCHAR(255) NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,
    privacy    BOOLEAN NOT NULL DEFAULT FALSE,
    avatar     VARCHAR(500) NULL,
    capital    BIGINT UNSIGNED NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS categories (
    id   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS category_allocations (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    allocated   BIGINT UNSIGNED NOT NULL DEFAULT 0 CHECK BETWEEN 0 AND 100,
    UNIQUE KEY uq_user_category (user_id, category_id),
    CONSTRAINT fk_alloc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_alloc_category FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS projects (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT UNSIGNED NOT NULL,
    name        VARCHAR(255) NOT NULL,
    price       BIGINT UNSIGNED NOT NULL,
    location    VARCHAR(255) NOT NULL,
    image       VARCHAR(500) NULL,
    treshold    BIGINT UNSIGNED NOT NULL DEFAULT 0,
    CONSTRAINT fk_project_category FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS project_allocations {
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY_KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    project_id BIGINT UNSIGNED NOT NULL,
    allocated BIGINT UNSIGNED DEFAULT 0,
    CONSTRAINT fk_project_alloc_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_project_alloc_project FOREIGN KEY (project_id) REFERENCES projects(id),
}