-- CreateTable: chat_faqs
CREATE TABLE "chat_faqs" (
    "id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'General',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chat_faqs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "chat_faqs_question_key" ON "chat_faqs"("question");
CREATE INDEX "chat_faqs_isActive_sortOrder_idx" ON "chat_faqs"("isActive", "sortOrder");

-- CreateTable: chat_sessions
CREATE TABLE "chat_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "chat_sessions_startedAt_idx" ON "chat_sessions"("startedAt");
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable: chat_messages
CREATE TABLE "chat_messages" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "detectedIntent" TEXT,
    "toolUsed" TEXT,
    "answered" BOOLEAN NOT NULL DEFAULT true,
    "responseTimeMs" INTEGER,
    "faqId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "chat_messages_sessionId_createdAt_idx" ON "chat_messages"("sessionId", "createdAt");
CREATE INDEX "chat_messages_createdAt_idx" ON "chat_messages"("createdAt");

ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "chat_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_faqId_fkey"
  FOREIGN KEY ("faqId") REFERENCES "chat_faqs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
