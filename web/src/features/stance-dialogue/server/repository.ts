import "server-only";

import { createAdminClient, type Database } from "@mirai-gikai/supabase";
import { z } from "zod";
import {
  type OutcomeRecord,
  type SessionRecord,
  StaleTurnError,
  type StanceDialogueRepository,
  StanceDialogueStorageError,
} from "../shared/records";
import { clampCard } from "../shared/resolve-turn";
import { stanceSchema } from "../shared/schemas";
import {
  BRIDGE_CHOICES,
  type DialogueMessage,
  MESSAGE_PHASES,
  MESSAGE_ROLES,
} from "../shared/types";

type Tables = Database["public"]["Tables"];
type SessionRow = Tables["stance_dialogue_sessions"]["Row"];
type MessageRow = Tables["stance_dialogue_messages"]["Row"];
type OutcomeRow = Tables["stance_dialogue_outcomes"]["Row"];

const UNIQUE_VIOLATION = "23505";

function storageError(operation: string, error: { code?: string }) {
  return new StanceDialogueStorageError(operation, error.code ?? null);
}

function toSession(row: SessionRow): SessionRecord {
  return {
    id: row.id,
    stance: stanceSchema.parse(row.initial_stance),
    reasonIds: row.reason_ids,
    completedAt: row.completed_at,
  };
}

function toMessage(row: MessageRow): DialogueMessage {
  return {
    id: row.id,
    role: z.enum(MESSAGE_ROLES).parse(row.role),
    phase: z.enum(MESSAGE_PHASES).parse(row.phase),
    turnIndex: row.turn_index,
    content: row.content,
    sourceIds: row.source_ids,
    quickReplies: row.quick_replies,
  };
}

/** 保存済みのカード。長さの決まりより長くても読みこめるようにし、読んだあとで切りつめる。 */
const storedCardSchema = z.object({
  startingPoint: z.string(),
  understood: z.string(),
  proposal: z.string(),
  openQuestion: z.string(),
});

function toOutcome(row: OutcomeRow): OutcomeRecord {
  return {
    bridgeChoice: z.enum(BRIDGE_CHOICES).parse(row.bridge_choice),
    seedIds: row.seed_ids,
    note: row.note,
    aiCard: clampCard(storedCardSchema.parse(row.ai_card)),
    finalCard: row.final_card
      ? clampCard(storedCardSchema.parse(row.final_card))
      : null,
    generationCount: row.generation_count,
  };
}

export const stanceDialogueRepository: StanceDialogueRepository = {
  async findActiveSession(topicSlug, userId) {
    const { data, error } = await createAdminClient()
      .from("stance_dialogue_sessions")
      .select("*")
      .eq("topic_slug", topicSlug)
      .eq("user_id", userId)
      .is("completed_at", null)
      .is("abandoned_at", null)
      .maybeSingle();
    if (error) throw storageError("session_load", error);
    return data ? toSession(data) : null;
  },

  async findSession(sessionId, userId, topicSlug) {
    const { data, error } = await createAdminClient()
      .from("stance_dialogue_sessions")
      .select("*")
      .eq("id", sessionId)
      .eq("user_id", userId)
      .eq("topic_slug", topicSlug)
      .is("abandoned_at", null)
      .maybeSingle();
    if (error) throw storageError("session_load", error);
    return data ? toSession(data) : null;
  },

  async createSession(params) {
    const { data, error } = await createAdminClient()
      .from("stance_dialogue_sessions")
      .insert({
        topic_slug: params.topicSlug,
        user_id: params.userId,
        initial_stance: params.stance,
        reason_ids: params.reasonIds,
        consent_version: params.consentVersion,
        consented_at: new Date().toISOString(),
      })
      .select("*")
      .single();
    if (error?.code === UNIQUE_VIOLATION) throw new StaleTurnError();
    if (error) throw storageError("session_create", error);
    return toSession(data);
  },

  async abandonSession(sessionId, userId) {
    const { error } = await createAdminClient()
      .from("stance_dialogue_sessions")
      .update({ abandoned_at: new Date().toISOString() })
      .eq("id", sessionId)
      .eq("user_id", userId)
      .is("completed_at", null);
    if (error) throw storageError("session_abandon", error);
  },

  async findMessages(sessionId) {
    const { data, error } = await createAdminClient()
      .from("stance_dialogue_messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("turn_index", { ascending: true });
    if (error) throw storageError("messages_load", error);
    return (data ?? []).map(toMessage);
  },

  async findMessagesByRequest(sessionId, requestId) {
    const { data, error } = await createAdminClient()
      .from("stance_dialogue_messages")
      .select("*")
      .eq("session_id", sessionId)
      .eq("request_id", requestId);
    if (error) throw storageError("messages_load", error);
    return (data ?? []).map(toMessage);
  },

  async insertMessages(sessionId, messages) {
    // 1回の insert にまとめる。利用者の発言だけが残って返事がない、という状態を作らないため。
    const { error } = await createAdminClient()
      .from("stance_dialogue_messages")
      .insert(
        messages.map((message) => ({
          session_id: sessionId,
          turn_index: message.turnIndex,
          role: message.role,
          phase: message.phase,
          content: message.content,
          source_ids: message.sourceIds,
          quick_replies: message.quickReplies,
          request_id: message.requestId,
        }))
      );
    if (error?.code === UNIQUE_VIOLATION) throw new StaleTurnError();
    if (error) throw storageError("messages_save", error);
  },

  async findOutcome(sessionId) {
    const { data, error } = await createAdminClient()
      .from("stance_dialogue_outcomes")
      .select("*")
      .eq("session_id", sessionId)
      .maybeSingle();
    if (error) throw storageError("outcome_load", error);
    return data ? toOutcome(data) : null;
  },

  async saveOutcomeDraft(params) {
    const { error } = await createAdminClient()
      .from("stance_dialogue_outcomes")
      .upsert({
        session_id: params.sessionId,
        bridge_choice: params.bridgeChoice,
        seed_ids: params.seedIds,
        note: params.note,
        ai_card: params.aiCard,
        generation_count: params.generationCount,
      });
    if (error) throw storageError("outcome_save", error);
  },

  async completeSession(params) {
    const supabase = createAdminClient();
    // 本人の進行中の対話かを先に確かめる。カードの表には利用者のIDが無いため。
    const { data: active, error: activeError } = await supabase
      .from("stance_dialogue_sessions")
      .select("id")
      .eq("id", params.sessionId)
      .eq("user_id", params.userId)
      .is("completed_at", null)
      .is("abandoned_at", null)
      .maybeSingle();
    if (activeError) throw storageError("session_load", activeError);
    if (!active) return false;
    // 最終版のカードを書いてから完了にする。カードの保存で失敗しても、やり直せる。
    const { error: outcomeError } = await supabase
      .from("stance_dialogue_outcomes")
      .update({
        final_card: params.finalCard,
        stance_after: params.stanceAfter,
      })
      .eq("session_id", params.sessionId);
    if (outcomeError) throw storageError("outcome_save", outcomeError);
    const { data, error } = await supabase
      .from("stance_dialogue_sessions")
      .update({ completed_at: new Date().toISOString() })
      .eq("id", params.sessionId)
      .eq("user_id", params.userId)
      .is("completed_at", null)
      .is("abandoned_at", null)
      .select("id")
      .maybeSingle();
    if (error) throw storageError("session_complete", error);
    return Boolean(data);
  },
};
