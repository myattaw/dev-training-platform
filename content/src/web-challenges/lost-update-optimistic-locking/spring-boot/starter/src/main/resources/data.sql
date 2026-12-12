-- Seed data. Versions are the number of times a record has been changed since it was created.
insert into customer (id, name, email, phone, tier, version) values
  (1, 'Alvarez Logistics', 'ops@alvarez-logistics.example', '+1 312 555 0101', 'gold', 0),
  (2, 'Brightline Dental', 'office@brightline.example', '+1 415 555 0102', 'standard', 0),
  (3, 'Cedar & Pine Furniture', 'hello@cedarpine.example', '+1 503 555 0103', 'platinum', 7),
  (4, 'Delta Freight Partners', 'dispatch@deltafreight.example', '+1 214 555 0104', 'gold', 3),
  (5, 'Evergreen Clinics', 'it@evergreen.example', '+1 206 555 0105', 'standard', 2),
  (6, 'Foxglove Studios', 'studio@foxglove.example', '+1 646 555 0106', 'standard', 0),
  (7, 'Granite Ridge Bank', 'vendor-mgmt@graniteridge.example', '+1 617 555 0107', 'platinum', 0),
  (8, 'Harborview Hotels', 'procurement@harborview.example', '+1 305 555 0108', 'gold', 0),
  (9, 'Ironwood Analytics', 'billing@ironwood.example', '+1 720 555 0109', 'standard', 0),
  (10, 'Juniper Health', 'support@juniperhealth.example', '+1 602 555 0110', 'gold', 0);

insert into workshop (id, title, capacity, seats_left, version) values
  (1, 'Executive Negotiation Masterclass', 4, 1, 4),
  (2, 'Spring Data JPA in Practice', 12, 3, 0),
  (3, 'Kubernetes for Platform Teams', 2, 0, 6),
  (4, 'Incident Response Tabletop', 20, 20, 0),
  (5, 'Designing Idempotent APIs', 8, 2, 1);

insert into booking (workshop_id, attendee) values
  (1, 'Priya Raman'), (1, 'Marcus Lee'), (1, 'Sofia Conti'),
  (2, 'Tom Becker'), (2, 'Aisha Khan'), (2, 'Lena Fischer'), (2, 'Omar Haddad'),
  (2, 'Grace Liu'), (2, 'Diego Santos'), (2, 'Hannah Novak'), (2, 'Kenji Watanabe'), (2, 'Zoe Martin'),
  (3, 'Ravi Patel'), (3, 'Emma Johansson'),
  (5, 'Noah Williams'), (5, 'Chloe Dubois'), (5, 'Liam O''Brien'), (5, 'Mia Rossi'),
  (5, 'Ethan Clarke'), (5, 'Ava Petrov');
