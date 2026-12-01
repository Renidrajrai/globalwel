-- Add preferences without changing or merging existing application records.
CREATE TABLE "application_position_preference" (
    "application_id" UUID NOT NULL,
    "position_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "application_position_preference_pkey" PRIMARY KEY ("application_id", "position_id"),
    CONSTRAINT "application_position_preference_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "application_position_preference_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "job_position"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "application_position_preference_position_id_idx" ON "application_position_preference"("position_id");
-- Preserve current application-to-position links as their existing preferences;
-- application.position_id remains unchanged and continues to represent final placement.
INSERT INTO "application_position_preference" ("application_id", "position_id")
SELECT "id", "position_id" FROM "application" WHERE "position_id" IS NOT NULL
ON CONFLICT DO NOTHING;
