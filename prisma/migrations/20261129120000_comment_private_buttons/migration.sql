-- Link buttons that go with the private message of a comment auto-reply.
ALTER TABLE "CommentAutoReply" ADD COLUMN "privateButtons" JSONB;
