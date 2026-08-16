ALTER TABLE "User"
ADD COLUMN "isGuest" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "guestExpiresAt" TIMESTAMP(3);

ALTER TABLE "Workspace"
ADD COLUMN "isGuest" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "guestExpiresAt" TIMESTAMP(3);

CREATE INDEX "User_isGuest_guestExpiresAt_idx" ON "User"("isGuest", "guestExpiresAt");
CREATE INDEX "Workspace_isGuest_guestExpiresAt_idx" ON "Workspace"("isGuest", "guestExpiresAt");
