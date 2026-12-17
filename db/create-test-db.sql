-- Runs once when the Postgres volume is first created: a separate database for `npm test`.
CREATE DATABASE seats_test OWNER seats;
