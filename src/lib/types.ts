export type Club = {
  id: string;
  name: string;
  host_id: string;
  join_code: string;
  book_title: string;
  book_author: string | null;
  cover_url: string | null;
  page_count: number | null;
  split_mode: "chapters" | "pages";
  unit_total: number;
  chapter_names: string[];
  start_date: string;
  weeks: number;
  weekday: number;
};

export type Meeting = {
  id: string;
  club_id: string;
  number: number;
  meet_date: string;
  reading: string;
  detail: string | null; // the host's own note (never auto-filled with chapter titles)
  pages: number | null;
  is_done: boolean;
};

export type Member = {
  user_id: string;
  role: "host" | "member";
  profiles: { display_name: string } | null;
};

export type Comment = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
};
