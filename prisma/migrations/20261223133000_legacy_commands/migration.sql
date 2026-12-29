-- AlterTable
ALTER TABLE "GuildMember" ADD COLUMN     "afkReason" TEXT,
ADD COLUMN     "afkSince" TIMESTAMP(3),
ADD COLUMN     "profession" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "arenaLosses" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "arenaPoints" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "arenaWins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "bio" TEXT,
ADD COLUMN     "clanId" TEXT,
ADD COLUMN     "invested" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastBoxAt" TIMESTAMP(3),
ADD COLUMN     "lastCrimeAt" TIMESTAMP(3),
ADD COLUMN     "lastFishAt" TIMESTAMP(3),
ADD COLUMN     "lastHuntAt" TIMESTAMP(3),
ADD COLUMN     "lastMineAt" TIMESTAMP(3),
ADD COLUMN     "lastRepAt" TIMESTAMP(3),
ADD COLUMN     "lastRobAt" TIMESTAMP(3),
ADD COLUMN     "petFood" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "prisonUntil" TIMESTAMP(3),
ADD COLUMN     "reputation" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "shares" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Marriage" (
    "userAId" TEXT NOT NULL,
    "userBId" TEXT NOT NULL,
    "since" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Marriage_pkey" PRIMARY KEY ("userAId")
);

-- CreateTable
CREATE TABLE "Pet" (
    "userId" TEXT NOT NULL,
    "species" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "hunger" DOUBLE PRECISION NOT NULL DEFAULT 80,
    "happiness" DOUBLE PRECISION NOT NULL DEFAULT 80,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastFedAt" TIMESTAMP(3),
    "lastPlayedAt" TIMESTAMP(3),
    "adoptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pet_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Clan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "leaderId" TEXT NOT NULL,
    "treasury" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Clan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClanInvite" (
    "userId" TEXT NOT NULL,
    "clanId" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClanInvite_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "MissionProgress" (
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "claimed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "MissionProgress_pkey" PRIMARY KEY ("userId","day","missionId")
);

-- CreateTable
CREATE TABLE "UserItem" (
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "equipped" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "UserItem_pkey" PRIMARY KEY ("userId","itemId")
);

-- CreateTable
CREATE TABLE "AntiraidConfig" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "minAccountAgeDays" INTEGER NOT NULL DEFAULT 0,
    "maxJoinsPerMinute" INTEGER NOT NULL DEFAULT 0,
    "maxMentions" INTEGER NOT NULL DEFAULT 0,
    "timeoutMinutes" INTEGER NOT NULL DEFAULT 10,

    CONSTRAINT "AntiraidConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "CblockConfig" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "channelIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "categoryIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "roleIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "memberIds" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "CblockConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "PdConfig" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "roleId" TEXT,
    "permissionRoleIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "permissionMemberIds" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "PdConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "PdChoice" (
    "guildId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "pdId" TEXT NOT NULL,
    "since" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PdChoice_pkey" PRIMARY KEY ("guildId","ownerId")
);

-- CreateTable
CREATE TABLE "TempBan" (
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "unbanAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,

    CONSTRAINT "TempBan_pkey" PRIMARY KEY ("guildId","userId")
);

-- CreateTable
CREATE TABLE "PanelTemplate" (
    "guildId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "channelId" TEXT,

    CONSTRAINT "PanelTemplate_pkey" PRIMARY KEY ("guildId","kind")
);

-- CreateIndex
CREATE INDEX "Transaction_guildId_fromId_createdAt_idx" ON "Transaction"("guildId", "fromId", "createdAt");

-- CreateIndex
CREATE INDEX "Transaction_guildId_toId_createdAt_idx" ON "Transaction"("guildId", "toId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Marriage_userBId_key" ON "Marriage"("userBId");

-- CreateIndex
CREATE UNIQUE INDEX "Clan_name_key" ON "Clan"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Clan_tag_key" ON "Clan"("tag");

-- CreateIndex
CREATE INDEX "PdChoice_guildId_pdId_idx" ON "PdChoice"("guildId", "pdId");

-- CreateIndex
CREATE INDEX "TempBan_unbanAt_idx" ON "TempBan"("unbanAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pet" ADD CONSTRAINT "Pet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClanInvite" ADD CONSTRAINT "ClanInvite_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissionProgress" ADD CONSTRAINT "MissionProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserItem" ADD CONSTRAINT "UserItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AntiraidConfig" ADD CONSTRAINT "AntiraidConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CblockConfig" ADD CONSTRAINT "CblockConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PdConfig" ADD CONSTRAINT "PdConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PdChoice" ADD CONSTRAINT "PdChoice_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TempBan" ADD CONSTRAINT "TempBan_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PanelTemplate" ADD CONSTRAINT "PanelTemplate_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

