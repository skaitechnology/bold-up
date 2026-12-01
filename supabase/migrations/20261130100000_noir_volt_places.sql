-- Noir / Volt — partners on the map.
-- A partner place (venues.partner_status = 'partner') gets a branded marker and an offer.

alter table public.venues
  -- short offer shown on the marker and the sheet, e.g. "−20 %"
  add column partner_offer text check (partner_offer is null or char_length(partner_offer) <= 60),
  -- one to three letters drawn as the partner's monogram when it has no logo file
  add column brand_initials text check (brand_initials is null or char_length(brand_initials) <= 3),
  add column opening_hours text check (opening_hours is null or char_length(opening_hours) <= 200);
