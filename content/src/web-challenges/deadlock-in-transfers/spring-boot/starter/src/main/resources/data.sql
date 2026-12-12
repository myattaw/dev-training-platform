-- Seed accounts. The total of all balances is 17925.25; transfers move money, they never create or destroy it.
insert into account (id, owner, balance) values
  (1, 'Northwind Payroll', 10000.00),
  (2, 'Contoso Supplies', 2500.00),
  (3, 'Ana Ruiz', 500.00),
  (4, 'Ben Okafor', 500.00),
  (5, 'Chen Wei', 1200.00),
  (6, 'Divya Nair', 800.00),
  (7, 'Erik Larsen', 300.00),
  (8, 'Fatima Zahra', 50.00),
  (9, 'George Miller', 75.25),
  (10, 'Hana Sato', 0.00),
  (11, 'Ivan Petrov', 1000.00),
  (12, 'Julia Costa', 1000.00);
