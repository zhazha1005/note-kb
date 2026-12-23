import { supabase } from "@/lib/supabase";
import type { Note, NoteDraft } from "@/lib/types";

const TABLE = "notes";

function toPayload(draft: NoteDraft) {
  return {
    title: draft.title.trim() || "无标题笔记",
    content: draft.content,
    summary: draft.summary,
    tags: draft.tags,
  };
}

export async function fetchNotes(): Promise<Note[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw new Error(`读取笔记失败：${error.message}`);
  return (data ?? []) as Note[];
}

export async function createNote(draft: NoteDraft): Promise<Note> {
  const { data, error } = await supabase
    .from(TABLE)
    .insert(toPayload(draft))
    .select()
    .single();

  if (error) throw new Error(`新建笔记失败：${error.message}`);
  return data as Note;
}

export async function updateNote(id: number, draft: NoteDraft): Promise<Note> {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ ...toPayload(draft), updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(`保存笔记失败：${error.message}`);
  return data as Note;
}

export async function deleteNote(id: number): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw new Error(`删除笔记失败：${error.message}`);
}

export async function togglePin(id: number, pinned: boolean): Promise<Note> {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ pinned })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(`置顶失败：${error.message}`);
  return data as Note;
}
