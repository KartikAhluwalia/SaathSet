begin;
alter table public.profiles drop constraint profiles_language_check;
alter table public.profiles add constraint profiles_language_check
  check (language in ('en-IN','hi-IN','kn-IN','bn-IN','gu-IN','ml-IN',
                      'mr-IN','od-IN','pa-IN','ta-IN','te-IN'));
commit;
