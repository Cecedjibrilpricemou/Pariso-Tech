-- Deux nouveaux blocs de l'accueil : « Comment nous travaillons » (process)
-- et « L'équipe » (team). Rien n'est fait sur une base vide : le seed les
-- crée alors à leur place. Sinon, chaque bloc est inséré juste après son
-- voisin (services, puis projects), sans toucher à l'ordre choisi ailleurs.

UPDATE "home_sections"
SET "position" = "position" + 1
WHERE NOT EXISTS (SELECT 1 FROM "home_sections" WHERE "key" = 'process')
  AND "position" > COALESCE(
    (SELECT "position" FROM "home_sections" WHERE "key" = 'services'),
    (SELECT MAX("position") FROM "home_sections")
  );

INSERT INTO "home_sections" ("key", "position", "isVisible", "title", "updatedAt")
SELECT 'process',
       COALESCE(
         (SELECT "position" FROM "home_sections" WHERE "key" = 'services'),
         (SELECT MAX("position") FROM "home_sections")
       ) + 1,
       true,
       '{"fr": "Comment nous travaillons", "en": "How we work"}'::jsonb,
       CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "home_sections")
ON CONFLICT ("key") DO NOTHING;

UPDATE "home_sections"
SET "position" = "position" + 1
WHERE NOT EXISTS (SELECT 1 FROM "home_sections" WHERE "key" = 'team')
  AND "position" > COALESCE(
    (SELECT "position" FROM "home_sections" WHERE "key" = 'projects'),
    (SELECT MAX("position") FROM "home_sections")
  );

INSERT INTO "home_sections" ("key", "position", "isVisible", "title", "subtitle", "updatedAt")
SELECT 'team',
       COALESCE(
         (SELECT "position" FROM "home_sections" WHERE "key" = 'projects'),
         (SELECT MAX("position") FROM "home_sections")
       ) + 1,
       true,
       '{"fr": "Conçu en Guinée, pensé pour l''Afrique", "en": "Built in Guinea, designed for Africa"}'::jsonb,
       '{"fr": "Nous concevons et développons vos outils depuis Conakry, et nous restons à vos côtés après la mise en ligne.", "en": "We design and build your tools from Conakry, and we stay by your side after launch."}'::jsonb,
       CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "home_sections")
ON CONFLICT ("key") DO NOTHING;
