-- Add DBBL Rocket support to payment_submissions
alter table public.payment_submissions
  drop constraint if exists payment_submissions_method_check;

alter table public.payment_submissions
  add constraint payment_submissions_method_check
  check (method in ('bkash', 'rocket', 'nagad', 'paypal'));
