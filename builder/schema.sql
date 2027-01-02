-- The whole experiment: who changed what, when, with which words. Nothing is ever overwritten: a new thing only hides the old one.
CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, handle TEXT NOT NULL, name TEXT NOT NULL, picture TEXT, seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, person TEXT NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS made (
  id TEXT PRIMARY KEY, person TEXT NOT NULL, wish TEXT NOT NULL, place TEXT NOT NULL, label TEXT NOT NULL, mode TEXT NOT NULL,
  lat REAL NOT NULL, lon REAL NOT NULL, reach REAL NOT NULL, rings TEXT NOT NULL,
  state TEXT NOT NULL,          -- building, done, failed
  asked INTEGER NOT NULL, finished INTEGER, cost REAL NOT NULL DEFAULT 0, score REAL, scores TEXT,
  hidden INTEGER,               -- when something newer took its place
  removed INTEGER,              -- when its maker took it back: words and name are gone then
  began INTEGER,                -- when a builder was free for it
  photo INTEGER,                -- the visitor added a picture
  gave_way TEXT,                -- to which newer thing, so that it comes back if that one is stopped or fails
  front INTEGER,                -- the side to see it from first, in degrees clockwise from north
  post TEXT, told INTEGER       -- the maker's post on X that mentions the bot, and when it was answered
);
CREATE INDEX IF NOT EXISTS made_where ON made (lat, lon);
CREATE INDEX IF NOT EXISTS made_person ON made (person, asked);
CREATE TABLE IF NOT EXISTS likes (made TEXT NOT NULL, person TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (made, person));
CREATE TABLE IF NOT EXISTS notes (key TEXT PRIMARY KEY, value TEXT);
-- Keeps the daily limits when somebody has everything about them deleted: a mark that leads to nobody, for one day.
CREATE TABLE IF NOT EXISTS used (mark TEXT NOT NULL, at INTEGER NOT NULL, cost REAL NOT NULL, counts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reports (made TEXT NOT NULL, person TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (made, person));
