CREATE TABLE "practice_rating" (
	"seq" bigserial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"key" text NOT NULL,
	"mode" text NOT NULL,
	"start_octave" integer NOT NULL,
	"octaves" integer NOT NULL,
	"bpm" integer NOT NULL,
	"flow_id" text,
	"rating" text NOT NULL,
	"rated_at" timestamp NOT NULL,
	"received_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "practice_rating" ADD CONSTRAINT "practice_rating_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "practice_rating_user_id_id_idx" ON "practice_rating" USING btree ("user_id","id");--> statement-breakpoint
CREATE INDEX "practice_rating_user_id_seq_idx" ON "practice_rating" USING btree ("user_id","seq");