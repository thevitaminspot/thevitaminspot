-- CreateEnum
CREATE TYPE "MailDirection" AS ENUM ('INBOUND', 'OUTBOUND');

-- CreateEnum
CREATE TYPE "MailFolder" AS ENUM ('INBOX', 'SENT', 'DRAFTS', 'ARCHIVE', 'TRASH');

-- CreateTable
CREATE TABLE "Mailbox" (
    "id" TEXT NOT NULL,
    "localPart" TEXT NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mailbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MailboxAssignment" (
    "id" TEXT NOT NULL,
    "localPart" TEXT NOT NULL,
    "userEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MailboxAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MailMessage" (
    "id" TEXT NOT NULL,
    "mailbox" TEXT NOT NULL,
    "direction" "MailDirection" NOT NULL,
    "folder" "MailFolder" NOT NULL DEFAULT 'INBOX',
    "starred" BOOLEAN NOT NULL DEFAULT false,
    "resendId" TEXT,
    "messageId" TEXT,
    "threadKey" TEXT NOT NULL,
    "fromAddress" TEXT NOT NULL,
    "toAddresses" TEXT[],
    "ccAddresses" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bccAddresses" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "subject" TEXT NOT NULL,
    "snippet" TEXT,
    "textBody" TEXT,
    "htmlBody" TEXT,
    "hasAttachments" BOOLEAN NOT NULL DEFAULT false,
    "attachments" JSONB,
    "rawHeaders" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MailMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Mailbox_localPart_key" ON "Mailbox"("localPart");

-- CreateIndex
CREATE INDEX "MailboxAssignment_userEmail_idx" ON "MailboxAssignment"("userEmail");

-- CreateIndex
CREATE UNIQUE INDEX "MailboxAssignment_localPart_userEmail_key" ON "MailboxAssignment"("localPart", "userEmail");

-- CreateIndex
CREATE UNIQUE INDEX "MailMessage_resendId_key" ON "MailMessage"("resendId");

-- CreateIndex
CREATE INDEX "MailMessage_mailbox_folder_updatedAt_idx" ON "MailMessage"("mailbox", "folder", "updatedAt");

-- CreateIndex
CREATE INDEX "MailMessage_mailbox_folder_createdAt_idx" ON "MailMessage"("mailbox", "folder", "createdAt");

-- CreateIndex
CREATE INDEX "MailMessage_mailbox_folder_readAt_idx" ON "MailMessage"("mailbox", "folder", "readAt");

-- CreateIndex
CREATE INDEX "MailMessage_threadKey_createdAt_idx" ON "MailMessage"("threadKey", "createdAt");

-- CreateIndex
CREATE INDEX "MailMessage_messageId_idx" ON "MailMessage"("messageId");

-- CreateIndex
CREATE INDEX "MailMessage_folder_updatedAt_idx" ON "MailMessage"("folder", "updatedAt");

-- AddForeignKey
ALTER TABLE "MailboxAssignment" ADD CONSTRAINT "MailboxAssignment_localPart_fkey" FOREIGN KEY ("localPart") REFERENCES "Mailbox"("localPart") ON DELETE CASCADE ON UPDATE CASCADE;
