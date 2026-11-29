-- Publications a comment auto-reply is limited to ([{ id, network, text, thumbnail }]); empty means all of them.
ALTER TABLE "CommentAutoReply" ADD COLUMN "postTargets" JSONB;
