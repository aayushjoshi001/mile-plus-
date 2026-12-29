import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function database(file=':memory:'){
  const db=new DatabaseSync(file);
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='entries'").get())
    db.exec(readFileSync('drizzle/0000_run.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='payment_profile'").get())
    db.exec(readFileSync('drizzle/0001_personal_qr.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM pragma_table_info('entries') WHERE name='event_trace'").get())
    db.exec(readFileSync('drizzle/0002_fonepay_events.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='club_albums'").get())
    db.exec(readFileSync('drizzle/0003_club_albums.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='club_profiles'").get())
    db.exec(readFileSync('drizzle/0004_profiles.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM pragma_table_info('entries') WHERE name='beacon'").get())
    db.exec(readFileSync('drizzle/0005_beacons.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='runner_auth'").get())
    db.exec(readFileSync('drizzle/0006_runner_auth.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='notification_config'").get())
    db.exec(readFileSync('drizzle/0007_reviews.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM pragma_table_info('entries') WHERE name='category_id'").get())
    db.exec(readFileSync('drizzle/0008_categories.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='category_images'").get())
    db.exec(readFileSync('drizzle/0009_portals.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='photo_files'").get())
    db.exec(readFileSync('drizzle/0010_photo_files.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM pragma_table_info('entries') WHERE name='reported_remark'").get())
    db.exec(readFileSync('drizzle/0011_payment_remark.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='idx_entries_newest'").get())
    db.exec(readFileSync('drizzle/0012_entry_list.sql','utf8'));
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='idx_entries_phone'").get())
    db.exec(readFileSync('drizzle/0013_ticket_limit.sql','utf8'));
  return {prepare(sql){
    const stmt=db.prepare(sql);let args=[];
    return {bind(...values){args=values;return this},first(){return stmt.get(...args)||null},all(){return {results:stmt.all(...args)}},run(){return {meta:stmt.run(...args)}}}
  }};
}
