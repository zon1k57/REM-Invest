USE rem_invest;

INSERT INTO users(first_name, last_name, email, password) VALUES ("John", "Doe", "johndoe@example.com", "$2a$12$UKdzmHK4BeAS3vdhlq0mreWR7OLcOYbccJbAoiviZcvGox6LPaPMi"); -- Password: john123

INSERT INTO categories(name) VALUES ("Renovation");
SET @renovation_id = LAST_INSERT_ID();


INSERT INTO projects(category_id, name, price, invested, location) VALUES (@renovation_id, "Diamond Mall Stan", 345100, 25000, "Капиштец, Скопје");