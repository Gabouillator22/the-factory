export type TvPayload = {
  at: string;
  tz: string;
  today: string;
  character: { codename: string; level: number; xp: number; xpToNext: number; points: number } | null;
  day: any | null;
  events:
    | {
        id: string;
        title: string;
        start: string;
        end: string | null;
        source: string;
        allDay: boolean;
        date: string;
      }[]
    | null;
  conditions: any | null;
  campaigns:
    | {
        key: string;
        name: string;
        goal: string | null;
        start: string | null;
        deadline: string | null;
        daysLeft: number | null;
        timeBurned: number | null;
        progress: number | null;
      }[]
    | null;
  places:
    { id: string; name: string; lat: number; lng: number; type: string | null; favorite: boolean }[] | null;
  missions:
    | { id: string; title: string; status: string; points: number; lat: number | null; lng: number | null }[]
    | null;
  work: {
    clientsActive: number;
    mrr: number;
    dmsToday: number;
    dms7: number;
    tasksOpen: number;
    tasksLate: number;
    dmSpark: { day: string; sent: number }[];
  } | null;
  log:
    | {
        at: string;
        type: "xp" | "five" | "morning" | "mission" | "calendar" | "news";
        text: string;
        xp: number | null;
      }[]
    | null;
};
