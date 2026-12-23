export type Note = {
  id: number;
  title: string;
  content: string;
  summary: string | null;
  tags: string[];
  pinned: boolean;
  created_at: string;
  updated_at: string;
};

export type NoteDraft = {
  id: number | null;
  title: string;
  content: string;
  summary: string | null;
  tags: string[];
};

export const EMPTY_DRAFT: NoteDraft = {
  id: null,
  title: "",
  content: "",
  summary: null,
  tags: [],
};
