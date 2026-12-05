-- Where the buyer is sent straight after paying, instead of the receipt page (empty = the receipt page).
ALTER TABLE "Offer" ADD COLUMN "redirectUrl" TEXT;
