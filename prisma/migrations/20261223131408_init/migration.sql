-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Guild" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Guild_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuildConfig" (
    "guildId" TEXT NOT NULL,
    "moderation" BOOLEAN NOT NULL DEFAULT true,
    "welcome" BOOLEAN NOT NULL DEFAULT false,
    "goodbye" BOOLEAN NOT NULL DEFAULT false,
    "logs" BOOLEAN NOT NULL DEFAULT false,
    "tickets" BOOLEAN NOT NULL DEFAULT false,
    "autorole" BOOLEAN NOT NULL DEFAULT false,
    "levels" BOOLEAN NOT NULL DEFAULT false,
    "economy" BOOLEAN NOT NULL DEFAULT true,
    "utility" BOOLEAN NOT NULL DEFAULT true,
    "suggestions" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "GuildConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "WelcomeConfig" (
    "guildId" TEXT NOT NULL,
    "channelId" TEXT,
    "message" TEXT,

    CONSTRAINT "WelcomeConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "GoodbyeConfig" (
    "guildId" TEXT NOT NULL,
    "channelId" TEXT,
    "message" TEXT,

    CONSTRAINT "GoodbyeConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "LogsConfig" (
    "guildId" TEXT NOT NULL,
    "channelId" TEXT,
    "events" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "LogsConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "TicketsConfig" (
    "guildId" TEXT NOT NULL,
    "categoryId" TEXT,
    "staffRoleId" TEXT,
    "panelChannelId" TEXT,
    "perUserLimit" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "TicketsConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "AutoroleConfig" (
    "guildId" TEXT NOT NULL,
    "roleId" TEXT,

    CONSTRAINT "AutoroleConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "LevelsConfig" (
    "guildId" TEXT NOT NULL,
    "xpPerMessage" INTEGER NOT NULL DEFAULT 15,
    "cooldownSeconds" INTEGER NOT NULL DEFAULT 60,
    "announceChannelId" TEXT,

    CONSTRAINT "LevelsConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "EconomyConfig" (
    "guildId" TEXT NOT NULL,
    "currencyName" TEXT NOT NULL DEFAULT 'moedas',
    "dailyAmount" INTEGER NOT NULL DEFAULT 200,

    CONSTRAINT "EconomyConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "SuggestionsConfig" (
    "guildId" TEXT NOT NULL,
    "channelId" TEXT,

    CONSTRAINT "SuggestionsConfig_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "GuildMember" (
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 0,
    "totalXp" INTEGER NOT NULL DEFAULT 0,
    "messages" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GuildMember_pkey" PRIMARY KEY ("guildId","userId")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "coins" INTEGER NOT NULL DEFAULT 0,
    "bank" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GuildMember_guildId_totalXp_idx" ON "GuildMember"("guildId", "totalXp");

-- AddForeignKey
ALTER TABLE "GuildConfig" ADD CONSTRAINT "GuildConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WelcomeConfig" ADD CONSTRAINT "WelcomeConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodbyeConfig" ADD CONSTRAINT "GoodbyeConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogsConfig" ADD CONSTRAINT "LogsConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketsConfig" ADD CONSTRAINT "TicketsConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutoroleConfig" ADD CONSTRAINT "AutoroleConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LevelsConfig" ADD CONSTRAINT "LevelsConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EconomyConfig" ADD CONSTRAINT "EconomyConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuggestionsConfig" ADD CONSTRAINT "SuggestionsConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuildMember" ADD CONSTRAINT "GuildMember_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

