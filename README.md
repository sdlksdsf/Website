# Tribal Restaurant — Karachi

A single-page website for **Tribal Restaurant**, 12-H Karachi Cantonment, Askari 2,
Karachi (Balochi / tribal cuisine, est. 2023).

## Stack

- Static HTML / CSS / JS — no build step, no frameworks
- Google Fonts: Fraunces + Archivo
- Supabase (Postgres) for the "Request a table" form — table `public.reservations`
  with RLS insert-only for the public
- Google Maps embed for the location section

## Run locally

```bash
python3 -m http.server 8080
```

## Owner dashboard

`owner.html` is the reservations dashboard for the restaurant owner (not linked
from the public site). It reads bookings through the Postgres functions
`reservations_view(p)` / `reservations_set_status(id, status, p)` — both
`SECURITY DEFINER` and PIN-gated. The PIN lives only in the SQL functions
(never in client JavaScript) — it is set during database setup and provided
to the owner separately.

Features: today/upcoming/all filters, confirm / mark done / cancel actions,
click-to-call guest phone, CSV export, 60-second auto-refresh.

## Configuration

`config.js` holds the Supabase URL / publishable key and phone number.

## Photos

`assets/` contains photos from the restaurant's public listing (foodiespakistan.pk)
and Google Maps, plus supporting dish photography. Final delivery to the owner
should swap in their own originals where possible.
