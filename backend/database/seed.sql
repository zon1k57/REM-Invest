<<<<<<< HEAD
-- Demo accounts use non-login placeholders. Replace them with password hashes before enabling authentication.
INSERT IGNORE INTO categories (name) VALUES
    ('cat_resale'),
    ('cat_renovation'),
    ('cat_construction'),
    ('cat_furnishing'),
    ('cat_equities'),
    ('cat_business');

INSERT IGNORE INTO users (first_name, last_name, email, password, privacy, capital) VALUES
    ('Demo', 'Admin', 'admin@example.test', '!disabled-seed-account!', TRUE, 0),
    ('Filip', 'Filipovski', 'filip@example.test', '!disabled-seed-account!', FALSE, 200000),
    ('Marija', 'Stojanova', 'marija@example.test', '!disabled-seed-account!', FALSE, 150000);

INSERT IGNORE INTO admins (user_id)
SELECT id FROM users WHERE email = 'admin@example.test';

INSERT IGNORE INTO category_allocations (user_id, category_id, allocated)
SELECT u.id, c.id, allocation_seed.allocated
FROM (
    SELECT 'filip@example.test' AS email, 'cat_resale' AS category, 30 AS allocated
    UNION ALL SELECT 'filip@example.test', 'cat_renovation', 25
    UNION ALL SELECT 'filip@example.test', 'cat_construction', 30
    UNION ALL SELECT 'filip@example.test', 'cat_furnishing', 15
    UNION ALL SELECT 'filip@example.test', 'cat_equities', 0
    UNION ALL SELECT 'filip@example.test', 'cat_business', 0
    UNION ALL SELECT 'marija@example.test', 'cat_resale', 20
    UNION ALL SELECT 'marija@example.test', 'cat_renovation', 20
    UNION ALL SELECT 'marija@example.test', 'cat_construction', 30
    UNION ALL SELECT 'marija@example.test', 'cat_furnishing', 30
    UNION ALL SELECT 'marija@example.test', 'cat_equities', 0
    UNION ALL SELECT 'marija@example.test', 'cat_business', 0
) AS allocation_seed
JOIN users AS u ON u.email = allocation_seed.email
JOIN categories AS c ON c.name = allocation_seed.category;

INSERT INTO projects (category_id, name, price, invested, location)
SELECT c.id, project_seed.name, project_seed.price, project_seed.invested, project_seed.location
FROM (
    SELECT 'cat_renovation' AS category, 'Diamond Residence 18' AS name, 24500 AS price, 17640 AS invested, 'Skopje Center' AS location
    UNION ALL SELECT 'cat_construction', 'Grand River Apartments', 28600, 24310, 'Karpos'
    UNION ALL SELECT 'cat_construction', 'Urban Living Development', 57000, 20520, 'Kisela Voda'
    UNION ALL SELECT 'cat_resale', 'Karpos Resale Block', 36600, 21230, 'Karpos'
    UNION ALL SELECT 'cat_furnishing', 'Aerodrom Furnishing Set', 7900, 3790, 'Aerodrom'
    UNION ALL SELECT 'cat_equities', 'Balkan Growth Portfolio', 13500, 8640, 'Balkans'
) AS project_seed
JOIN categories AS c ON c.name = project_seed.category
WHERE NOT EXISTS (
    SELECT 1 FROM projects AS existing WHERE existing.name = project_seed.name
);

INSERT INTO investment_plans (user_id, capital, status, created_at, confirmed_at)
SELECT u.id, plan_seed.capital, plan_seed.status, plan_seed.created_at, plan_seed.confirmed_at
FROM users AS u
JOIN (
    SELECT 'filip@example.test' AS email, 100000 AS capital, 'confirmed' AS status, '2025-01-15 10:00:00' AS created_at, '2025-01-15 10:00:00' AS confirmed_at
    UNION ALL SELECT 'filip@example.test', 150000, 'confirmed', '2025-04-15 10:00:00', '2025-04-15 10:00:00'
    UNION ALL SELECT 'filip@example.test', 200000, 'confirmed', '2025-07-15 10:00:00', '2025-07-15 10:00:00'
    UNION ALL SELECT 'filip@example.test', 200000, 'confirmed', '2025-10-15 10:00:00', '2025-10-15 10:00:00'
    UNION ALL SELECT 'filip@example.test', 180000, 'draft', '2026-02-15 10:00:00', NULL
    UNION ALL SELECT 'filip@example.test', 220000, 'cancelled', '2026-06-15 10:00:00', NULL
    UNION ALL SELECT 'marija@example.test', 80000, 'confirmed', '2025-02-15 10:00:00', '2025-02-15 10:00:00'
    UNION ALL SELECT 'marija@example.test', 120000, 'confirmed', '2025-05-15 10:00:00', '2025-05-15 10:00:00'
    UNION ALL SELECT 'marija@example.test', 150000, 'confirmed', '2025-08-15 10:00:00', '2025-08-15 10:00:00'
    UNION ALL SELECT 'marija@example.test', 150000, 'confirmed', '2025-11-15 10:00:00', '2025-11-15 10:00:00'
    UNION ALL SELECT 'marija@example.test', 140000, 'draft', '2026-03-15 10:00:00', NULL
    UNION ALL SELECT 'marija@example.test', 160000, 'cancelled', '2026-07-15 10:00:00', NULL
) AS plan_seed ON plan_seed.email = u.email
WHERE NOT EXISTS (
    SELECT 1
    FROM investment_plans AS existing
    WHERE existing.user_id = u.id
      AND existing.created_at = plan_seed.created_at
);

INSERT IGNORE INTO plan_allocations (plan_id, category_id, allocated)
SELECT p.id, c.id, 60
FROM investment_plans AS p
JOIN users AS u ON u.id = p.user_id
JOIN categories AS c ON c.name = 'cat_resale'
WHERE u.email IN ('filip@example.test', 'marija@example.test')
  AND p.created_at IN (
      '2025-01-15 10:00:00', '2025-04-15 10:00:00', '2025-07-15 10:00:00',
      '2025-10-15 10:00:00', '2026-02-15 10:00:00', '2026-06-15 10:00:00',
      '2025-02-15 10:00:00', '2025-05-15 10:00:00', '2025-08-15 10:00:00',
      '2025-11-15 10:00:00', '2026-03-15 10:00:00', '2026-07-15 10:00:00'
  );

INSERT IGNORE INTO plan_allocations (plan_id, category_id, allocated)
SELECT p.id, c.id, 40
FROM investment_plans AS p
JOIN users AS u ON u.id = p.user_id
JOIN categories AS c ON c.name = 'cat_renovation'
WHERE u.email IN ('filip@example.test', 'marija@example.test')
  AND p.created_at IN (
      '2025-01-15 10:00:00', '2025-04-15 10:00:00', '2025-07-15 10:00:00',
      '2025-10-15 10:00:00', '2026-02-15 10:00:00', '2026-06-15 10:00:00',
      '2025-02-15 10:00:00', '2025-05-15 10:00:00', '2025-08-15 10:00:00',
      '2025-11-15 10:00:00', '2026-03-15 10:00:00', '2026-07-15 10:00:00'
  );

INSERT INTO project_investments (user_id, project_id, amount, status, created_at)
SELECT u.id, p.id, investment_seed.amount, 'active', '2026-12-12 12:00:00'
FROM (
    SELECT 'filip@example.test' AS email, 'Diamond Residence 18' AS project, 8820 AS amount
    UNION ALL SELECT 'marija@example.test', 'Diamond Residence 18', 8820
    UNION ALL SELECT 'filip@example.test', 'Grand River Apartments', 12155
    UNION ALL SELECT 'marija@example.test', 'Grand River Apartments', 12155
    UNION ALL SELECT 'filip@example.test', 'Urban Living Development', 10260
    UNION ALL SELECT 'marija@example.test', 'Urban Living Development', 10260
    UNION ALL SELECT 'filip@example.test', 'Karpos Resale Block', 10615
    UNION ALL SELECT 'marija@example.test', 'Karpos Resale Block', 10615
    UNION ALL SELECT 'filip@example.test', 'Aerodrom Furnishing Set', 1895
    UNION ALL SELECT 'marija@example.test', 'Aerodrom Furnishing Set', 1895
    UNION ALL SELECT 'filip@example.test', 'Balkan Growth Portfolio', 4320
    UNION ALL SELECT 'marija@example.test', 'Balkan Growth Portfolio', 4320
) AS investment_seed
JOIN users AS u ON u.email = investment_seed.email
JOIN projects AS p ON p.name = investment_seed.project
WHERE NOT EXISTS (
    SELECT 1
    FROM project_investments AS existing
    WHERE existing.user_id = u.id
      AND existing.project_id = p.id
      AND existing.amount = investment_seed.amount
      AND existing.created_at = '2026-12-12 12:00:00'
);

INSERT INTO project_updates (project_id, author_id, title, details, progress, created_at)
SELECT p.id, a.user_id, update_seed.title, update_seed.details, update_seed.progress, '2026-12-12 12:00:00'
FROM (
    SELECT 'Diamond Residence 18' AS project, 'Seed update: Diamond Residence 18' AS title, 'Demo renovation milestone.' AS details, 72 AS progress
    UNION ALL SELECT 'Grand River Apartments', 'Seed update: Grand River Apartments', 'Demo construction milestone.', 85
    UNION ALL SELECT 'Urban Living Development', 'Seed update: Urban Living Development', 'Demo construction milestone.', 36
    UNION ALL SELECT 'Karpos Resale Block', 'Seed update: Karpos Resale Block', 'Demo resale milestone.', 58
    UNION ALL SELECT 'Aerodrom Furnishing Set', 'Seed update: Aerodrom Furnishing Set', 'Demo furnishing milestone.', 48
    UNION ALL SELECT 'Balkan Growth Portfolio', 'Seed update: Balkan Growth Portfolio', 'Demo portfolio milestone.', 64
) AS update_seed
JOIN projects AS p ON p.name = update_seed.project
CROSS JOIN admins AS a
WHERE NOT EXISTS (
    SELECT 1
    FROM project_updates AS existing
    WHERE existing.project_id = p.id
      AND existing.title = update_seed.title
);

INSERT IGNORE INTO category_performance (category_id, performance_year, return_pct)
SELECT c.id, performance_seed.performance_year, performance_seed.return_pct
FROM (
    SELECT 'cat_resale' AS category, 2024 AS performance_year, 16.2 AS return_pct
    UNION ALL SELECT 'cat_resale', 2025, 18.9
    UNION ALL SELECT 'cat_resale', 2026, 20.1
    UNION ALL SELECT 'cat_renovation', 2024, 25.4
    UNION ALL SELECT 'cat_renovation', 2025, 29.3
    UNION ALL SELECT 'cat_renovation', 2026, 31.1
    UNION ALL SELECT 'cat_construction', 2024, 28.0
    UNION ALL SELECT 'cat_construction', 2025, 32.4
    UNION ALL SELECT 'cat_construction', 2026, 34.1
    UNION ALL SELECT 'cat_furnishing', 2024, 22.1
    UNION ALL SELECT 'cat_furnishing', 2025, 25.6
    UNION ALL SELECT 'cat_furnishing', 2026, 26.7
    UNION ALL SELECT 'cat_equities', 2024, 8.9
    UNION ALL SELECT 'cat_equities', 2025, 12.0
    UNION ALL SELECT 'cat_equities', 2026, 12.7
    UNION ALL SELECT 'cat_business', 2024, 19.3
    UNION ALL SELECT 'cat_business', 2025, 23.0
    UNION ALL SELECT 'cat_business', 2026, 24.0
) AS performance_seed
JOIN categories AS c ON c.name = performance_seed.category;

INSERT INTO audit_logs (actor_id, entity_type, entity_id, action, changes, created_at)
SELECT a.user_id, 'project', p.id, 'seeded_demo_update',
       JSON_OBJECT('seeded', TRUE, 'progress', audit_seed.progress),
       '2026-12-12 12:00:00'
FROM (
    SELECT 'Diamond Residence 18' AS project, 72 AS progress
    UNION ALL SELECT 'Grand River Apartments', 85
    UNION ALL SELECT 'Urban Living Development', 36
) AS audit_seed
JOIN projects AS p ON p.name = audit_seed.project
CROSS JOIN admins AS a
WHERE NOT EXISTS (
    SELECT 1
    FROM audit_logs AS existing
    WHERE existing.actor_id = a.user_id
      AND existing.entity_type = 'project'
      AND existing.entity_id = p.id
      AND existing.action = 'seeded_demo_update'
);
=======
USE rem_invest;

INSERT INTO users(first_name, last_name, email, password) VALUES ("John", "Doe", "johndoe@example.com", "$2a$12$UKdzmHK4BeAS3vdhlq0mreWR7OLcOYbccJbAoiviZcvGox6LPaPMi"); -- Password: john123

INSERT INTO categories(name) VALUES ("Renovation");
SET @renovation_id = LAST_INSERT_ID();


INSERT INTO projects(category_id, name, price, invested, location) VALUES (@renovation_id, "Diamond Mall Stan", 345100, 25000, "Капиштец, Скопје");
>>>>>>> 7328c64 (Added data seeder for users, categories and projects)
