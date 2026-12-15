-- Seed data. Amounts are in cents. Roles: customer or admin.
insert into user_accounts (id, username, display_name, email, phone, marketing_opt_in, role, credit_limit_cents, balance_cents, email_verified) values
  (1, 'nora', 'Nora Lindqvist', 'nora@example.com', '+1 312 555 0141', false, 'customer', 50000, 1250, true),
  (2, 'omar', 'Omar Rahman', 'omar@example.com', '+1 415 555 0142', true, 'customer', 50000, 0, false),
  (3, 'pia', 'Pia Novak', 'pia@example.com', null, true, 'customer', 25000, 4800, true),
  (4, 'rhea', 'Rhea Castillo', 'rhea@example.com', '+1 646 555 0144', false, 'customer', 50000, 0, true),
  (5, 'quinn', 'Quinn Adeyemi', 'quinn@example.com', null, false, 'admin', 0, 0, true),
  (6, 'theo', 'Theo Kowalski', 'theo@example.com', '+1 720 555 0146', false, 'customer', 30000, 7700, false),
  (7, 'uma', 'Uma Sato', 'uma@example.com', '+1 206 555 0147', true, 'customer', 40000, 300, true),
  (8, 'vera', 'Vera Okafor', 'vera@example.com', null, false, 'customer', 20000, 15000, true);
