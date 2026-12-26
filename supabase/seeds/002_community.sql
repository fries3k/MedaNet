-- Phase 3, step 2. Run separately after 001_demo_lending.sql.
-- src/data/community.ts uses historical display names, without Auth identities.
-- Keep their original local timestamps, IDs, topics and order. Never match by name.
begin;
set local time zone 'Europe/Sarajevo';

do $community$
begin
  -- A complete rerun leaves reports and any new replies alone. A partial
  -- collision fails on the primary key and rolls back both inserts together.
  if (select count(*) from public.community_posts
      where author_id is null and (id, author_name, title) in (
        ('p1', 'Amina H.', 'Tips for picking up a wheelchair in winter'),
        ('p2', 'Lejla B.', 'How do you manage caregiving and work?'),
        ('p3', 'Nedim S.', 'Walker or crutches after a knee operation?'),
        ('p4', 'Sara D.', 'Donated my mother''s shower chair')
      )) = 4
     and (select count(*) from public.community_comments
          where author_id is null and (id, post_id, author_name) in (
            ('c1', 'p1', 'Emir K.'),
            ('c2', 'p2', 'Haris M.'),
            ('c3', 'p2', 'Amina H.'),
            ('c4', 'p4', 'Lejla B.')
          )) = 4 then
    raise notice 'Community fixtures already present. No changes made.';
    return;
  end if;

  insert into public.community_posts (id, author_name, topic, title, body, created_at, reported)
  values
    ('p1', 'Amina H.', 'Borrowing tips', 'Tips for picking up a wheelchair in winter',
     'We borrowed a wheelchair for my grandmother last week. Bring a blanket for the ride home and check the brakes together with the partner staff before you leave. They were very helpful!',
     '2026-12-02T10:00:00', false),
    ('p2', 'Lejla B.', 'Caregiving', 'How do you manage caregiving and work?',
     'My father is recovering from surgery and I am trying to balance it with my job. How do others organize their week?',
     '2026-12-05T18:30:00', false),
    ('p3', 'Nedim S.', 'Equipment advice', 'Walker or crutches after a knee operation?',
     'My doctor said I can use either for the first weeks. What was easier for you at home with stairs?',
     '2026-12-08T14:20:00', false),
    ('p4', 'Sara D.', 'Donating', 'Donated my mother''s shower chair',
     'We no longer needed it, so I offered it to a partner in Mostar. The process was simple and it is nice to know someone else will use it.',
     '2026-12-10T11:00:00', false);

  insert into public.community_comments (id, post_id, author_name, text, created_at)
  values
    ('c1', 'p1', 'Emir K.',
     'Great tip about the brakes, thank you!', '2026-12-03T09:15:00'),
    ('c2', 'p2', 'Haris M.',
     'A shared family calendar helped us a lot. Everyone knows who is with him on which day.', '2026-12-06T08:40:00'),
    ('c3', 'p2', 'Amina H.',
     'Do not forget to rest too. Ask neighbours for small help, people are often happy to help.', '2026-12-06T12:05:00'),
    ('c4', 'p4', 'Lejla B.',
     'That is so kind, thank you for sharing!', '2026-12-10T16:45:00');
end;
$community$;

commit;
