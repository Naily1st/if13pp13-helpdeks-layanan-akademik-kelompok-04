CREATE TABLE "ticket_sequences" (
	"year" integer PRIMARY KEY NOT NULL,
	"last_number" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "service_requests" ADD COLUMN "ticket_number" varchar(32);
--> statement-breakpoint
WITH numbered AS (
  SELECT "id",
         EXTRACT(YEAR FROM "created_at")::int AS yr,
         ROW_NUMBER() OVER (
           PARTITION BY EXTRACT(YEAR FROM "created_at")::int
           ORDER BY "created_at" ASC, "id" ASC
         ) AS seq
  FROM "service_requests"
  WHERE "ticket_number" IS NULL
)
UPDATE "service_requests" AS sr
SET "ticket_number" = 'UISI-' || numbered.yr::text || '-' || LPAD(numbered.seq::text, 4, '0')
FROM numbered
WHERE sr."id" = numbered."id";
--> statement-breakpoint
INSERT INTO "ticket_sequences" ("year", "last_number")
SELECT EXTRACT(YEAR FROM "created_at")::int AS yr, COUNT(*)::int AS cnt
FROM "service_requests"
GROUP BY EXTRACT(YEAR FROM "created_at")::int
ON CONFLICT ("year") DO UPDATE SET "last_number" = GREATEST("ticket_sequences"."last_number", EXCLUDED."last_number");
--> statement-breakpoint
ALTER TABLE "service_requests" ALTER COLUMN "ticket_number" SET NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "service_requests_ticket_number_unique" ON "service_requests" USING btree ("ticket_number");
