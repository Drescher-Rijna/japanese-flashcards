alter table public.flashcard_review_history
  add column if not exists client_id text;

create unique index if not exists flashcard_review_history_client_id_key
  on public.flashcard_review_history (client_id);

insert into public.kana_characters (id, character, romaji, script) values
  ('h-a','あ','a','hiragana'),('h-i','い','i','hiragana'),('h-u','う','u','hiragana'),('h-e','え','e','hiragana'),('h-o','お','o','hiragana'),
  ('h-ka','か','ka','hiragana'),('h-ki','き','ki','hiragana'),('h-ku','く','ku','hiragana'),('h-ke','け','ke','hiragana'),('h-ko','こ','ko','hiragana'),
  ('h-sa','さ','sa','hiragana'),('h-shi','し','shi','hiragana'),('h-su','す','su','hiragana'),('h-se','せ','se','hiragana'),('h-so','そ','so','hiragana'),
  ('h-ta','た','ta','hiragana'),('h-chi','ち','chi','hiragana'),('h-tsu','つ','tsu','hiragana'),('h-te','て','te','hiragana'),('h-to','と','to','hiragana'),
  ('h-na','な','na','hiragana'),('h-ni','に','ni','hiragana'),('h-nu','ぬ','nu','hiragana'),('h-ne','ね','ne','hiragana'),('h-no','の','no','hiragana'),
  ('h-ha','は','ha','hiragana'),('h-hi','ひ','hi','hiragana'),('h-fu','ふ','fu','hiragana'),('h-he','へ','he','hiragana'),('h-ho','ほ','ho','hiragana'),
  ('h-ma','ま','ma','hiragana'),('h-mi','み','mi','hiragana'),('h-mu','む','mu','hiragana'),('h-me','め','me','hiragana'),('h-mo','も','mo','hiragana'),
  ('h-ya','や','ya','hiragana'),('h-yu','ゆ','yu','hiragana'),('h-yo','よ','yo','hiragana'),
  ('h-ra','ら','ra','hiragana'),('h-ri','り','ri','hiragana'),('h-ru','る','ru','hiragana'),('h-re','れ','re','hiragana'),('h-ro','ろ','ro','hiragana'),
  ('h-wa','わ','wa','hiragana'),('h-wo','を','wo','hiragana'),('h-n','ん','n','hiragana'),
  ('k-a','ア','a','katakana'),('k-i','イ','i','katakana'),('k-u','ウ','u','katakana'),('k-e','エ','e','katakana'),('k-o','オ','o','katakana'),
  ('k-ka','カ','ka','katakana'),('k-ki','キ','ki','katakana'),('k-ku','ク','ku','katakana'),('k-ke','ケ','ke','katakana'),('k-ko','コ','ko','katakana'),
  ('k-sa','サ','sa','katakana'),('k-shi','シ','shi','katakana'),('k-su','ス','su','katakana'),('k-se','セ','se','katakana'),('k-so','ソ','so','katakana'),
  ('k-ta','タ','ta','katakana'),('k-chi','チ','chi','katakana'),('k-tsu','ツ','tsu','katakana'),('k-te','テ','te','katakana'),('k-to','ト','to','katakana'),
  ('k-na','ナ','na','katakana'),('k-ni','ニ','ni','katakana'),('k-nu','ヌ','nu','katakana'),('k-ne','ネ','ne','katakana'),('k-no','ノ','no','katakana'),
  ('k-ha','ハ','ha','katakana'),('k-hi','ヒ','hi','katakana'),('k-fu','フ','fu','katakana'),('k-he','ヘ','he','katakana'),('k-ho','ホ','ho','katakana'),
  ('k-ma','マ','ma','katakana'),('k-mi','ミ','mi','katakana'),('k-mu','ム','mu','katakana'),('k-me','メ','me','katakana'),('k-mo','モ','mo','katakana'),
  ('k-ya','ヤ','ya','katakana'),('k-yu','ユ','yu','katakana'),('k-yo','ヨ','yo','katakana'),
  ('k-ra','ラ','ra','katakana'),('k-ri','リ','ri','katakana'),('k-ru','ル','ru','katakana'),('k-re','レ','re','katakana'),('k-ro','ロ','ro','katakana'),
  ('k-wa','ワ','wa','katakana'),('k-wo','ヲ','wo','katakana'),('k-n','ン','n','katakana')
on conflict (id) do nothing;
